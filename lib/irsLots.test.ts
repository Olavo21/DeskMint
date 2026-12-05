// Corre com: npm test  (node --test, sem dependências)
/// <reference types="node" />
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lotTaxStatus, cryptoLotsBecomingExempt, daysBetween } from './irsLots.ts'

const BUY = '2024-03-10'
// Datas a partir da compra de 10 mar 2024 (2024 é bissexto: 365 dias depois é 10 mar 2025).
const D364 = '2025-03-09'
const D365 = '2025-03-10'

test('contagem de dias entre datas ISO', () => {
  assert.equal(daysBetween(BUY, D364), 364)
  assert.equal(daysBetween(BUY, D365), 365)
})

test('cripto: 364 dias ainda tributada, 1 dia para a isenção', () => {
  assert.deepEqual(lotTaxStatus('CRYPTO', BUY, D364), { kind: 'crypto_pending', daysToExempt: 1 })
})

test('cripto: 365 dias isenta', () => {
  assert.deepEqual(lotTaxStatus('CRYPTO', BUY, D365), { kind: 'crypto_exempt' })
})

test('cripto: no dia da compra faltam 365 dias', () => {
  assert.deepEqual(lotTaxStatus('CRYPTO', BUY, BUY), { kind: 'crypto_pending', daysToExempt: 365 })
})

for (const type of ['STOCK', 'ETF'] as const) {
  test(`${type}: nunca fica isenta, nem aos 365 dias nem aos 10 anos`, () => {
    for (const today of [D365, '2026-03-10', '2034-03-10']) {
      const s = lotTaxStatus(type, BUY, today)
      assert.notEqual(s.kind, 'crypto_exempt')
      assert.ok(s.kind.startsWith('securities_'), `${type} ${today} → ${s.kind}`)
    }
  })

  test(`${type}: 364 dias → possível englobamento`, () => {
    assert.deepEqual(lotTaxStatus(type, BUY, D364), { kind: 'securities_short', daysToStandard: 1 })
  })

  test(`${type}: 365 dias → 28 % sem exclusão, próximo escalão 10 %`, () => {
    const s = lotTaxStatus(type, BUY, D365)
    assert.equal(s.kind, 'securities_standard')
    if (s.kind === 'securities_standard') {
      assert.equal(s.nextPct, 0.10)
      assert.equal(s.daysToNext, daysBetween(D365, '2026-03-10'))
    }
  })
}

test('ações: véspera dos 2 anos ainda sem exclusão; nos 2 anos 10 %', () => {
  assert.equal(lotTaxStatus('STOCK', BUY, '2026-03-09').kind, 'securities_standard')
  const s = lotTaxStatus('STOCK', BUY, '2026-03-10')
  assert.deepEqual(s, { kind: 'securities_partial', pct: 0.10, nextPct: 0.20, daysToNext: daysBetween('2026-03-10', '2029-03-10') })
})

test('ações: véspera dos 5 anos 10 %; nos 5 anos 20 %', () => {
  const before = lotTaxStatus('STOCK', BUY, '2029-03-09')
  assert.equal(before.kind === 'securities_partial' && before.pct, 0.10)
  const at = lotTaxStatus('STOCK', BUY, '2029-03-10')
  assert.deepEqual(at, { kind: 'securities_partial', pct: 0.20, nextPct: 0.30, daysToNext: daysBetween('2029-03-10', '2032-03-10') })
})

test('ETF: véspera dos 8 anos 20 %; nos 8 anos 30 % e não há mais escalões', () => {
  const before = lotTaxStatus('ETF', BUY, '2032-03-09')
  assert.equal(before.kind === 'securities_partial' && before.pct, 0.20)
  assert.deepEqual(lotTaxStatus('ETF', BUY, '2032-03-10'), { kind: 'securities_partial', pct: 0.30, nextPct: null, daysToNext: null })
})

test('compra a 29 fev: o aniversário dos 2 anos é 1 mar', () => {
  assert.equal(lotTaxStatus('STOCK', '2024-02-29', '2026-02-28').kind, 'securities_standard')
  const s = lotTaxStatus('STOCK', '2024-02-29', '2026-03-01')
  assert.equal(s.kind === 'securities_partial' && s.pct, 0.10)
})

test('obrigações e outros: sem selo, nunca isentos', () => {
  for (const type of ['BOND', 'OTHER', null, undefined]) {
    assert.deepEqual(lotTaxStatus(type, BUY, '2034-03-10'), { kind: 'none' })
    assert.deepEqual(lotTaxStatus(type, BUY, D364), { kind: 'none' })
  }
})

test('alerta: só lotes de cripto ainda tributados que ficam isentos dentro do prazo', () => {
  const lots = [
    { id: 'a', purchase_date: '2024-03-10' }, // isento desde 10 mar 2025
    { id: 'b', purchase_date: '2024-12-20' }, // isento a 20 dez 2025
    { id: 'c', purchase_date: '2025-06-01' }, // ainda longe
  ]
  const r = cryptoLotsBecomingExempt(lots, '2025-12-05', 30)
  assert.deepEqual(r.map((l) => [l.id, l.daysToExempt]), [['b', 15]])
})
