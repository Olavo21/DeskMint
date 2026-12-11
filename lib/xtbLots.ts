// Sincronização dos lotes com um export da XTB (Open Positions, linhas BUY).
// Regras (decididas a 7–11 dez 2026, notes/02-Features/etf-composicao-e-lotes.md):
// - cada compra vira um lote com source 'xtb' e external_id '<conta>:<Position ID>';
// - reimportar o mesmo ficheiro não duplica (upsert por user_id, source, external_id);
// - uma compra que desaparece do export (venda ou transferência) passa a lote
//   fechado (closed_at), nunca é apagada: fica para o IRS;
// - uma compra fechada que volta a aparecer é reaberta;
// - lotes manuais nunca são tocados;
// - só se fecham lotes da mesma conta, para duas contas XTB não se fecharem
//   uma à outra;
// - se a soma das compras não bater com as unidades, o resumo diz que não bate
//   (a Carteira mostra "Faltam lotes" e usa o capital investido).
import type { XtbBuy } from './xtbParser.ts'

export type ExistingLot = {
  id: string
  ticker: string
  source: 'manual' | 'xtb' | 't212'
  external_id: string | null
  quantity: number
  opened_quantity: number | null
  closed_at: string | null
}

export type LotUpsert = {
  ticker: string
  asset_id: string | null
  quantity: number
  unit_price: number
  purchase_date: string
  broker: 'XTB'
  source: 'xtb'
  external_id: string
  opened_quantity: number
  closed_at: null
}

export type TickerLotSummary = {
  ticker: string
  buys: number          // compras no ficheiro
  sumQty: number        // soma das quantidades dessas compras
  units: number | null  // unidades da posição no ficheiro (null se não houver linha de resumo)
  matches: boolean      // sumQty bate com units
  manualLots: number    // lotes manuais abertos do mesmo ticker (somam-se aos importados)
}

export type LotSyncPlan = {
  upserts: LotUpsert[]
  closeIds: string[]
  reopened: number
  inserted: number
  updated: number
  summary: TickerLotSummary[]
}

const EPS = 1e-6

export function externalId(account: string, positionId: string): string {
  return `${account}:${positionId}`
}

export function quantitiesMatch(a: number, b: number): boolean {
  return Math.abs(a - b) <= EPS * Math.max(1, Math.abs(a), Math.abs(b))
}

export function planLotSync(input: {
  account: string
  buys: XtbBuy[]
  holdings: { ticker: string; units: number }[]
  existing: ExistingLot[]
  assetIdByTicker: Record<string, string>
}): LotSyncPlan {
  const { account, buys, holdings, existing, assetIdByTicker } = input
  if (!account.trim()) throw new Error('Conta XTB em falta: sem ela os lotes não têm identificador.')

  const prefix = `${account}:`
  const xtbByExt = new Map<string, ExistingLot>()
  for (const l of existing) {
    if (l.source === 'xtb' && l.external_id) xtbByExt.set(l.external_id, l)
  }

  const upserts: LotUpsert[] = []
  const seen = new Set<string>()
  let reopened = 0, inserted = 0, updated = 0

  for (const b of buys) {
    const ext = externalId(account, b.positionId)
    if (seen.has(ext)) continue // a mesma posição duas vezes no ficheiro: conta uma
    seen.add(ext)
    const prev = xtbByExt.get(ext)
    if (!prev) inserted++
    else {
      updated++
      if (prev.closed_at) reopened++
    }
    const prevOpened = prev ? (prev.opened_quantity ?? prev.quantity) : 0
    upserts.push({
      ticker: b.ticker,
      asset_id: assetIdByTicker[b.ticker] ?? null,
      quantity: b.quantity,
      unit_price: b.unitPriceEur,
      purchase_date: b.purchaseDate,
      broker: 'XTB',
      source: 'xtb',
      external_id: ext,
      opened_quantity: Math.max(prevOpened, b.quantity),
      closed_at: null,
    })
  }

  const closeIds = existing
    .filter(l => l.source === 'xtb' && !l.closed_at && l.external_id?.startsWith(prefix) && !seen.has(l.external_id))
    .map(l => l.id)

  // Resumo por ticker: compras do ficheiro contra as unidades da posição.
  const tickers = new Set<string>([...holdings.map(h => h.ticker), ...upserts.map(u => u.ticker)])
  const summary: TickerLotSummary[] = [...tickers].sort().map(ticker => {
    const mine = upserts.filter(u => u.ticker === ticker)
    const sumQty = mine.reduce((s, u) => s + u.quantity, 0)
    const h = holdings.find(x => x.ticker === ticker)
    const units = h ? h.units : null
    const manualLots = existing.filter(l => l.source === 'manual' && !l.closed_at && l.ticker === ticker).length
    return {
      ticker,
      buys: mine.length,
      sumQty,
      units,
      matches: units != null && quantitiesMatch(sumQty, units),
      manualLots,
    }
  })

  return { upserts, closeIds, reopened, inserted, updated, summary }
}
