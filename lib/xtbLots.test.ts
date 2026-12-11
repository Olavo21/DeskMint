import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseXtbArrayBuffer, xtbDate } from './xtbParser.ts'
import { planLotSync, type ExistingLot } from './xtbLots.ts'

// Fixture anónimo (tests/fixtures/make-xtb-fixture.mjs): conta 12345678,
// EXMP.DE (ETF, 3 compras, 3,5 un.) e EXCO.US (ação em USD, 2 compras, 5 un.).
function loadFixture() {
  const buf = readFileSync(new URL('../tests/fixtures/xtb-anonimo.xlsx', import.meta.url))
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  return parseXtbArrayBuffer(ab as ArrayBuffer)
}

const ASSETS = { 'EXMP.DE': 'asset-etf', 'EXCO.US': 'asset-usd' }

function plan(existing: ExistingLot[] = [], r = loadFixture()) {
  return planLotSync({ account: r.account!, buys: r.buys, holdings: r.holdings, existing, assetIdByTicker: ASSETS })
}

// Estado na BD depois de aplicar um plano (o que o upsert + update fazem).
function apply(existing: ExistingLot[], p: ReturnType<typeof plan>, now = '2026-12-11T21:00:00Z'): ExistingLot[] {
  const rows = existing.map(l => ({ ...l }))
  let n = rows.length
  for (const u of p.upserts) {
    const prev = rows.find(l => l.source === 'xtb' && l.external_id === u.external_id)
    if (prev) Object.assign(prev, { quantity: u.quantity, opened_quantity: u.opened_quantity, closed_at: null })
    else rows.push({ id: `lot-${++n}`, ticker: u.ticker, source: 'xtb', external_id: u.external_id,
      quantity: u.quantity, opened_quantity: u.opened_quantity, closed_at: null })
  }
  for (const id of p.closeIds) rows.find(l => l.id === id)!.closed_at = now
  return rows
}

test('parser: conta, compras e custo em EUR (também nas ações em USD)', () => {
  const r = loadFixture()
  assert.equal(r.account, '12345678')
  assert.equal(r.holdings.length, 2)
  assert.equal(r.buys.length, 5)
  const byId = Object.fromEntries(r.buys.map(b => [b.positionId, b]))
  assert.deepEqual(byId['900000001'], {
    positionId: '900000001', ticker: 'EXMP.DE', quantity: 1, unitPriceEur: 100, costSource: 'debited',
    openPrice: 100, purchaseDate: '2024-03-01',
  })
  assert.equal(byId['900000012'].purchaseDate, '2025-06-20')
  assert.equal(r.deposit_count, 2)
  assert.equal(r.dividend_count, 1)
})

test('custo: o debitado em EUR tem prioridade, câmbio do dia só sem ele', () => {
  const byId = Object.fromEntries(loadFixture().buys.map(b => [b.positionId, b]))
  // .US: Open price 50 USD; o lucro bruto daria 45 €/un, mas a XTB debitou
  // 90,45 € por 2 un. (conversão incluída): o custo é 45,225 €/un.
  assert.equal(byId['900000011'].openPrice, 50)
  assert.equal(byId['900000011'].costSource, 'debited')
  assert.equal(byId['900000011'].unitPriceEur, 45.225)
  assert.equal(byId['900000012'].unitPriceEur, 52)
  // Ordem executada em duas partes (1 + 0,5 un.): 165 € / 1,5 = 110 €/un.
  assert.equal(byId['900000002'].costSource, 'debited')
  assert.equal(byId['900000002'].unitPriceEur, 110)
  // Sem linha "Stock purchase": (Value − Gross Profit) / Volume.
  assert.equal(byId['900000003'].costSource, 'gross')
  assert.equal(byId['900000003'].unitPriceEur, 120)
})

test('xtbDate: número de série, texto da XTB e ISO', () => {
  assert.equal(xtbDate(45352.4375), '2024-03-01')
  assert.equal(xtbDate('03.06.2024 10:00:00'), '2024-06-03')
  assert.equal(xtbDate('2024-06-03 23:30:00'), '2024-06-03')
  assert.equal(xtbDate(''), null)
  assert.equal(xtbDate(undefined), null)
})

test('importação nova: um lote por compra, com external_id da conta', () => {
  const p = plan()
  assert.equal(p.upserts.length, 5)
  assert.equal(p.inserted, 5)
  assert.equal(p.closeIds.length, 0)
  const u = p.upserts.find(x => x.external_id === '12345678:900000002')!
  assert.equal(u.source, 'xtb')
  assert.equal(u.broker, 'XTB')
  assert.equal(u.asset_id, 'asset-etf')
  assert.equal(u.quantity, 1.5)
  assert.equal(u.opened_quantity, 1.5)
  assert.equal(u.unit_price, 110)
  assert.equal(u.closed_at, null)
  const s = Object.fromEntries(p.summary.map(x => [x.ticker, x]))
  assert.deepEqual([s['EXMP.DE'].buys, s['EXMP.DE'].matches], [3, true])
  assert.deepEqual([s['EXCO.US'].buys, s['EXCO.US'].matches], [2, true])
})

test('reimportar o mesmo ficheiro não duplica', () => {
  const first = apply([], plan())
  const p2 = plan(first)
  assert.equal(p2.inserted, 0)
  assert.equal(p2.updated, 5)
  assert.equal(p2.closeIds.length, 0)
  const second = apply(first, p2)
  assert.equal(second.length, 5)
  assert.equal(new Set(second.map(l => l.external_id)).size, 5)
})

test('lote manual existente nunca é tocado, mas aparece no resumo', () => {
  const manual: ExistingLot = { id: 'm1', ticker: 'EXMP.DE', source: 'manual', external_id: null,
    quantity: 2, opened_quantity: null, closed_at: null }
  const p = plan([manual])
  assert.ok(!p.closeIds.includes('m1'))
  assert.ok(p.upserts.every(u => u.external_id !== null))
  const after = apply([manual], p)
  assert.deepEqual(after.find(l => l.id === 'm1'), manual)
  assert.equal(p.summary.find(s => s.ticker === 'EXMP.DE')!.manualLots, 1)
})

test('soma das compras diferente das unidades: não bate', () => {
  const r = loadFixture()
  const holdings = r.holdings.map(h => h.ticker === 'EXCO.US' ? { ...h, units: 6 } : h)
  const p = planLotSync({ account: r.account!, buys: r.buys, holdings, existing: [], assetIdByTicker: ASSETS })
  const s = Object.fromEntries(p.summary.map(x => [x.ticker, x]))
  assert.equal(s['EXCO.US'].sumQty, 5)
  assert.equal(s['EXCO.US'].matches, false)
  assert.equal(s['EXMP.DE'].matches, true)
})

test('compra desaparece do export: lote fechado, não apagado', () => {
  const first = apply([], plan())
  const r = loadFixture()
  const sold = { ...r, buys: r.buys.filter(b => b.positionId !== '900000011') }
  const p = plan(first, sold)
  const gone = first.find(l => l.external_id === '12345678:900000011')!
  assert.deepEqual(p.closeIds, [gone.id])
  const after = apply(first, p)
  assert.equal(after.length, 5) // nada apagado
  const closed = after.find(l => l.id === gone.id)!
  assert.equal(closed.closed_at, '2026-12-11T21:00:00Z')
  assert.equal(closed.quantity, 2)
})

test('compra fechada que volta a aparecer é reaberta', () => {
  const r = loadFixture()
  const first = apply([], plan())
  const closed = apply(first, plan(first, { ...r, buys: r.buys.filter(b => b.positionId !== '900000011') }))
  const p = plan(closed)
  assert.equal(p.reopened, 1)
  const after = apply(closed, p)
  assert.ok(after.every(l => l.closed_at === null))
})

test('venda parcial: quantidade desce, opened_quantity fica com a maior', () => {
  const r = loadFixture()
  const first = apply([], plan())
  const partial = { ...r, buys: r.buys.map(b => b.positionId === '900000012' ? { ...b, quantity: 1 } : b) }
  const u = plan(first, partial).upserts.find(x => x.external_id === '12345678:900000012')!
  assert.equal(u.quantity, 1)
  assert.equal(u.opened_quantity, 3)
})

test('só fecha lotes da mesma conta XTB', () => {
  const other: ExistingLot = { id: 'o1', ticker: 'EXMP.DE', source: 'xtb', external_id: '99999999:1',
    quantity: 1, opened_quantity: 1, closed_at: null }
  assert.deepEqual(plan([other]).closeIds, [])
})

test('sem conta não há plano', () => {
  const r = loadFixture()
  assert.throws(() => planLotSync({ account: '', buys: r.buys, holdings: r.holdings, existing: [], assetIdByTicker: {} }))
})
