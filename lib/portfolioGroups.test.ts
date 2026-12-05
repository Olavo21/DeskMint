// Corre com: npm test
/// <reference types="node" />
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupOf, costBasis, buildPortfolioGroups, donutSlices, positionResult, summarizeResults, type GroupableAsset } from './portfolioGroups.ts'

const asset = (o: Partial<GroupableAsset> & { id: string }): GroupableAsset => ({
  ticker: o.id.toUpperCase(), asset_type: 'ETF', is_extra: false,
  current_value: 100, capital_invested: 100, units: 1, ...o,
})

test('grupos segundo as regras de 5 dez', () => {
  assert.equal(groupOf({ asset_type: 'ETF', is_extra: false }), 'core')
  assert.equal(groupOf({ asset_type: 'ETF', is_extra: true }), 'thematic')
  assert.equal(groupOf({ asset_type: 'BOND', is_extra: true }), 'core')
  assert.equal(groupOf({ asset_type: 'STOCK', is_extra: false }), 'individual')
  assert.equal(groupOf({ asset_type: 'STOCK', is_extra: true }), 'individual')
  assert.equal(groupOf({ asset_type: 'CRYPTO', is_extra: false }), 'crypto')
  assert.equal(groupOf({ asset_type: 'OTHER', is_extra: false }), 'other')
})

test('custo pelos lotes quando cobrem as unidades todas', () => {
  const a = asset({ id: 'a', units: 5, capital_invested: 999 })
  const lots = [{ asset_id: 'a', quantity: 2, unit_price: 100 }, { asset_id: 'a', quantity: 3, unit_price: 110 }]
  assert.deepEqual(costBasis(a, lots), { cost: 530, source: 'lots' })
})

test('lotes que cobrem só parte da posição → custo desconhecido, nunca 0%', () => {
  const a = asset({ id: 'a', units: 10, capital_invested: 999 })
  assert.deepEqual(costBasis(a, [{ asset_id: 'a', quantity: 5, unit_price: 100 }]), { cost: null, source: 'partial' })
  const s = buildPortfolioGroups([asset({ id: 'a', units: 10, current_value: 999, capital_invested: 999 })], [{ asset_id: 'a', quantity: 5, unit_price: 100 }])
  const it = s.groups[0].items[0]
  assert.equal(it.result, null)
  assert.equal(it.resultPct, null)
  assert.equal(s.groups[0].result, null)
  assert.equal(s.result, null)
  assert.equal(s.partial, true)
})

test('grupo com uma posição sem custo: resultado só das conhecidas e marcado parcial', () => {
  const s = buildPortfolioGroups([
    asset({ id: 'nvda', asset_type: 'STOCK', current_value: 300, capital_invested: 200 }),
    asset({ id: 'aapl', asset_type: 'STOCK', units: 10, current_value: 180, capital_invested: 180 }),
    asset({ id: 'vwce', current_value: 100, capital_invested: 100 }),
  ], [{ asset_id: 'aapl', quantity: 5, unit_price: 150 }])
  const ind = s.groups.find((g) => g.key === 'individual')!
  assert.equal(ind.partial, true)
  assert.equal(ind.result, 100)
  assert.equal(ind.resultPct, 0.5)
  assert.equal(s.groups.find((g) => g.key === 'core')!.partial, false)
  assert.equal(s.partial, true)
  assert.equal(s.result, 100)
  assert.equal(s.cost, 300)
})

test('sem lotes → capital investido; lotes de outro ativo não contam', () => {
  const a = asset({ id: 'a', units: 1, capital_invested: 80 })
  assert.deepEqual(costBasis(a, [{ asset_id: 'b', quantity: 1, unit_price: 5 }]), { cost: 80, source: 'capital' })
})

test('frações de cripto dentro da tolerância contam como completas', () => {
  const a = asset({ id: 'btc', asset_type: 'CRYPTO', units: 0.0123 })
  const r = costBasis(a, [{ asset_id: 'btc', quantity: 0.01229999, unit_price: 50000 }])
  assert.equal(r.source, 'lots')
})

test('resumo: pesos, resultados por grupo e ordem dos grupos', () => {
  const s = buildPortfolioGroups([
    asset({ id: 'vwce', current_value: 600, capital_invested: 500 }),
    asset({ id: 'semi', is_extra: true, current_value: 200, capital_invested: 250 }),
    asset({ id: 'nvda', asset_type: 'STOCK', current_value: 150, capital_invested: 200 }),
    asset({ id: 'btc', asset_type: 'CRYPTO', current_value: 50, capital_invested: 100 }),
  ], [])
  assert.deepEqual(s.groups.map((g) => g.key), ['core', 'thematic', 'individual', 'crypto'])
  assert.equal(s.total, 1000)
  assert.equal(s.result, -50)
  assert.equal(s.resultPct, -50 / 1050)
  const core = s.groups[0]
  assert.equal(core.weight, 0.6)
  assert.equal(core.result, 100)
  assert.equal(core.resultPct, 0.2)
})

test('"Outros" só aparece quando há algum', () => {
  const sem = buildPortfolioGroups([asset({ id: 'a' })], [])
  assert.ok(!sem.groups.some((g) => g.key === 'other'))
  const com = buildPortfolioGroups([asset({ id: 'a' }), asset({ id: 'x', asset_type: 'OTHER' })], [])
  assert.ok(com.groups.some((g) => g.key === 'other'))
})

test('tons dentro do grupo por valor, do maior para o menor', () => {
  const s = buildPortfolioGroups([
    asset({ id: 'small', current_value: 10 }),
    asset({ id: 'big', current_value: 90 }),
  ], [])
  assert.deepEqual(s.groups[0].items.map((i) => [i.id, i.shade]), [['big', 0], ['small', 1]])
})

test('donut: posições pequenas do mesmo grupo juntas numa fatia', () => {
  const s = buildPortfolioGroups([
    asset({ id: 'nvda', asset_type: 'STOCK', current_value: 960 }),
    asset({ id: 'onds', asset_type: 'STOCK', current_value: 10 }),
    asset({ id: 'spce', asset_type: 'STOCK', current_value: 10 }),
    asset({ id: 'btc', asset_type: 'CRYPTO', current_value: 20 }),
  ], [])
  const slices = donutSlices(s, 0.02)
  assert.deepEqual(slices.map((x) => [x.key, x.value]), [['nvda', 960], ['individual-small', 20], ['btc', 20]])
  // Uma só posição pequena fica com o seu nome.
  assert.equal(slices[2].label, 'BTC')
})

test('sem custo: percentagem do resultado é null', () => {
  const s = buildPortfolioGroups([asset({ id: 'gift', current_value: 50, capital_invested: 0 })], [])
  assert.equal(s.groups[0].items[0].resultPct, null)
  assert.equal(s.resultPct, null)
})

// ── A regra única (positionResult / summarizeResults) ──────────────────────

test('positionResult: lotes completos → custo dos lotes', () => {
  const a = asset({ id: 'x', units: 2, current_value: 300, capital_invested: 999 })
  const r = positionResult(a, [{ asset_id: 'x', quantity: 2, unit_price: 100 }])
  assert.equal(r.costSource, 'lots')
  assert.equal(r.cost, 200)
  assert.equal(r.result, 100)
  assert.equal(r.resultPct, 0.5)
})

test('positionResult: lotes parciais → tudo null, nunca 0', () => {
  const a = asset({ id: 'x', units: 10, current_value: 300, capital_invested: 300 })
  const r = positionResult(a, [{ asset_id: 'x', quantity: 4, unit_price: 50 }])
  assert.equal(r.costSource, 'partial')
  assert.equal(r.cost, null)
  assert.equal(r.result, null)
  assert.equal(r.resultPct, null)
})

test('positionResult: sem lotes → capital investido', () => {
  const a = asset({ id: 'x', units: 1, current_value: 90, capital_invested: 100 })
  const r = positionResult(a, [])
  assert.equal(r.costSource, 'capital')
  assert.equal(r.result, -10)
  assert.equal(r.resultPct, -0.1)
})

test('positionResult: capital 0 → resultado em € mas percentagem null', () => {
  const r = positionResult(asset({ id: 'x', units: 1, current_value: 50, capital_invested: 0 }), [])
  assert.equal(r.result, 50)
  assert.equal(r.resultPct, null)
})

test('summarizeResults: soma só as conhecidas e marca parcial', () => {
  const s = summarizeResults([
    { value: 110, cost: 100 },
    { value: 500, cost: null },
    { value: 45, cost: 50 },
  ])
  assert.equal(s.cost, 150)
  assert.equal(s.knownValue, 155)
  assert.equal(s.result, 5)
  assert.ok(Math.abs((s.resultPct ?? 0) - 5 / 150) < 1e-12)
  assert.equal(s.partial, true)
})

test('summarizeResults: nenhuma conhecida → null (não 0) e parcial', () => {
  const s = summarizeResults([{ value: 500, cost: null }])
  assert.equal(s.result, null)
  assert.equal(s.resultPct, null)
  assert.equal(s.partial, true)
})

test('summarizeResults: carteira vazia → null, não parcial', () => {
  const s = summarizeResults([])
  assert.equal(s.result, null)
  assert.equal(s.partial, false)
})
