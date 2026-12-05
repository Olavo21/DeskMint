// Grupos da Carteira (Investir) e resultados a partir dos custos dos lotes.
// Módulo puro (sem imports) para ser testado com `node --test`; as cores
// (theme/tokens.js → groupShades) aplicam-se no ecrã com `groupKey` e `shade`.
//
// Grupos (decididos a 5 dez 2026, ver AGENTS.md), sem coluna nova:
//   ETF com is_extra = false → Núcleo      ETF com is_extra = true → Temáticos
//   STOCK → Individuais                     CRYPTO → Cripto
//   BOND → Núcleo                           OTHER → Outros (só aparece se houver)

export type PortfolioGroupKey = 'core' | 'thematic' | 'individual' | 'crypto' | 'other'

export const GROUP_ORDER: PortfolioGroupKey[] = ['core', 'thematic', 'individual', 'crypto', 'other']

export type GroupableAsset = {
  id: string
  ticker: string
  name?: string | null
  asset_type: string
  is_extra: boolean
  current_value: number
  capital_invested: number
  units: number
}

export type GroupableLot = { asset_id: string; quantity: number; unit_price: number }

export function groupOf(asset: Pick<GroupableAsset, 'asset_type' | 'is_extra'>): PortfolioGroupKey {
  switch (asset.asset_type) {
    case 'ETF':    return asset.is_extra ? 'thematic' : 'core'
    case 'BOND':   return 'core'
    case 'STOCK':  return 'individual'
    case 'CRYPTO': return 'crypto'
    default:       return 'other'
  }
}

// Tolerância para as unidades dos lotes "baterem certo" com as da posição
// (frações de cripto e de ações fracionadas).
const UNITS_TOLERANCE = 1e-6
const UNITS_TOLERANCE_REL = 0.001

/**
 * Custo da posição. Usa os lotes (quantidade × preço de compra) quando a soma
 * das quantidades dos lotes coincide com as unidades da posição: aí os lotes
 * descrevem a posição inteira. Caso contrário (sem lotes, ou lotes que só
 * cobrem parte), usa o capital investido registado no ativo.
 */
export function costBasis(asset: GroupableAsset, lots: GroupableLot[]): { cost: number; source: 'lots' | 'capital' } {
  const own = lots.filter((l) => l.asset_id === asset.id)
  if (own.length > 0 && asset.units > 0) {
    const qty = own.reduce((s, l) => s + Number(l.quantity), 0)
    const diff = Math.abs(qty - asset.units)
    if (diff <= UNITS_TOLERANCE || diff / asset.units <= UNITS_TOLERANCE_REL) {
      return { cost: own.reduce((s, l) => s + Number(l.quantity) * Number(l.unit_price), 0), source: 'lots' }
    }
  }
  return { cost: asset.capital_invested, source: 'capital' }
}

export type PositionRow = {
  id: string
  ticker: string
  name: string
  value: number
  cost: number
  costSource: 'lots' | 'capital'
  result: number            // value − cost
  resultPct: number | null  // result / cost (null sem custo)
  weight: number            // fração da carteira
  shade: number             // índice do tom dentro do grupo (0 = cor do grupo)
}

export type GroupRow = {
  key: PortfolioGroupKey
  value: number
  cost: number
  result: number
  resultPct: number | null
  weight: number
  items: PositionRow[]
}

export type PortfolioSummary = {
  total: number
  cost: number
  result: number
  resultPct: number | null
  groups: GroupRow[]
}

const pct = (result: number, cost: number) => (cost > 0 ? result / cost : null)

export function buildPortfolioGroups(assets: GroupableAsset[], lots: GroupableLot[], shadesPerGroup = 4): PortfolioSummary {
  const total = assets.reduce((s, a) => s + a.current_value, 0)
  const byGroup = new Map<PortfolioGroupKey, PositionRow[]>()

  for (const a of assets) {
    const { cost, source } = costBasis(a, lots)
    const result = a.current_value - cost
    const row: PositionRow = {
      id: a.id,
      ticker: a.ticker,
      name: a.name?.trim() || a.ticker,
      value: a.current_value,
      cost,
      costSource: source,
      result,
      resultPct: pct(result, cost),
      weight: total > 0 ? a.current_value / total : 0,
      shade: 0,
    }
    const k = groupOf(a)
    byGroup.set(k, [...(byGroup.get(k) ?? []), row])
  }

  const groups: GroupRow[] = []
  for (const key of GROUP_ORDER) {
    const items = (byGroup.get(key) ?? []).sort((x, y) => y.value - x.value)
    if (items.length === 0) continue // "Outros" (e qualquer grupo) só aparece se houver posições
    items.forEach((it, i) => { it.shade = Math.min(i, shadesPerGroup - 1) })
    const value = items.reduce((s, i) => s + i.value, 0)
    const cost  = items.reduce((s, i) => s + i.cost, 0)
    groups.push({ key, value, cost, result: value - cost, resultPct: pct(value - cost, cost), weight: total > 0 ? value / total : 0, items })
  }

  const cost = groups.reduce((s, g) => s + g.cost, 0)
  return { total, cost, result: total - cost, resultPct: pct(total - cost, cost), groups }
}

export type DonutSlice = { key: string; group: PortfolioGroupKey; shade: number; value: number; label: string; result: number }

/**
 * Fatias do donut: uma por posição, com as posições pequenas (abaixo de
 * `minWeight` da carteira) de cada grupo juntas numa só fatia do grupo, para o
 * donut não ficar cheio de riscos finos. A lista por baixo mostra-as todas.
 */
export function donutSlices(summary: PortfolioSummary, minWeight = 0.02): DonutSlice[] {
  const out: DonutSlice[] = []
  for (const g of summary.groups) {
    const small = g.items.filter((i) => i.weight < minWeight)
    const big   = g.items.filter((i) => i.weight >= minWeight)
    for (const i of big) out.push({ key: i.id, group: g.key, shade: i.shade, value: i.value, label: i.ticker, result: i.result })
    if (small.length === 1) {
      const i = small[0]
      out.push({ key: i.id, group: g.key, shade: i.shade, value: i.value, label: i.ticker, result: i.result })
    } else if (small.length > 1) {
      out.push({
        key: `${g.key}-small`,
        group: g.key,
        shade: small[0].shade,
        value: small.reduce((s, i) => s + i.value, 0),
        label: `+${small.length}`,
        result: small.reduce((s, i) => s + i.result, 0),
      })
    }
  }
  return out.filter((s) => s.value > 0)
}
