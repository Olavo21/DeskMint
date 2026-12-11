import * as XLSX from 'xlsx'

export type XtbHolding = {
  name: string
  ticker: string
  asset_type: 'ETF' | 'STOCK'
  units: number
  current_value: number
  avg_price: number
  capital_invested: number
  net_profit: number
  net_profit_pct: number
}

// Uma compra ainda aberta (linha "BUY" das Open Positions). Vira um lote
// (lib/xtbLots.ts). Colunas confirmadas com um export real a 11 dez 2026:
// 1 Position ID (texto), 2 Ticker, 4 'BUY', 5 Volume, 6 Value (EUR, preço atual),
// 8 Open price (moeda do instrumento: USD nas ações .US), 9 Open time (UTC, número
// de série do Excel), 14 Gross Profit (EUR, com o câmbio de cada compra).
export type XtbBuy = {
  positionId: string
  ticker: string
  quantity: number
  // Custo unitário em EUR, por esta ordem (ver costSource):
  // 1. 'debited': o que a XTB debitou (linhas "Stock purchase" das Cash Operations
  //    com o mesmo Position ID, conversão cambial incluída) ÷ volume comprado (o
  //    número antes do "@" no comentário). Certo também depois de uma venda parcial.
  // 2. 'gross': (Value − Gross Profit) / Volume, com o câmbio de cada compra.
  // 3. 'open': o Open price (nas ações .US vem em USD: só em último caso).
  // Num export real de 11 dez 2026, 1 e 2 deram o mesmo nas 100 compras.
  unitPriceEur: number
  costSource: 'debited' | 'gross' | 'open'
  openPrice: number
  purchaseDate: string // AAAA-MM-DD (UTC)
}

export type XtbParseResult = {
  // Número da conta XTB (célula B1); entra no external_id dos lotes, para
  // importações de contas diferentes não se fecharem umas às outras.
  account: string | null
  holdings: XtbHolding[]
  buys: XtbBuy[]
  total_deposits: number
  total_dividends: number
  deposit_count: number
  dividend_count: number
}

// Signature of an Open Positions summary row: col[3] is STOCK|ETF, col[4] is empty.
// Closed Positions has col[3]=BUY/SELL, Cash Operations has no STOCK/ETF — so this
// signature uniquely identifies the Open Positions sheet regardless of its name or order.
function isOpenPositionsSheet(rows: any[][]): boolean {
  return rows.some(r => (r[3] === 'STOCK' || r[3] === 'ETF') && (r[4] === '' || r[4] == null))
}

// Data do Excel (número de série, Date ou texto) → 'AAAA-MM-DD' em UTC.
export function xtbDate(v: unknown): string | null {
  let d: Date | null = null
  if (typeof v === 'number' && Number.isFinite(v)) d = new Date(Math.round((v - 25569) * 86_400_000))
  else if (v instanceof Date) d = v
  else if (typeof v === 'string' && v.trim()) {
    const m = v.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})/) // 03.06.2024 10:00:00
    d = m ? new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00Z`) : new Date(v.trim().replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? '' : 'Z'))
  }
  return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null
}

// "OPEN BUY [TICKER] 0.5/1.5 @ 110.00": volume desta linha (0.5) de uma ordem
// executada em partes; "OPEN BUY [TICKER] 2 @ 50" numa ordem inteira.
const PURCHASE_COMMENT = /OPEN BUY (?:[A-Z0-9.\-]*[A-Z][A-Z0-9.\-]* )?([\d.]+)(?:\/[\d.]+)? @ [\d.]+/

// Montante debitado (EUR, positivo) e volume comprado por Position ID.
function debitedByPosition(cashRows: any[][]): Map<string, { amount: number; volume: number }> {
  const acc = new Map<string, { amount: number; volume: number; ok: boolean }>()
  for (const row of cashRows) {
    if (row[0] !== 'Stock purchase' || row[9] == null || String(row[9]).trim() === '') continue
    const key = String(row[9]).trim()
    const a = acc.get(key) ?? { amount: 0, volume: 0, ok: true }
    const amount = num(row[5])
    const m = String(row[7] ?? '').match(PURCHASE_COMMENT)
    if (!Number.isFinite(amount) || !m) a.ok = false
    else { a.amount += -amount; a.volume += Number(m[1]) }
    acc.set(key, a)
  }
  const out = new Map<string, { amount: number; volume: number }>()
  for (const [k, a] of acc) if (a.ok && a.amount > 0 && a.volume > 0) out.set(k, { amount: a.amount, volume: a.volume })
  return out
}

function num(v: unknown): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return Number.isFinite(n) ? n : NaN
}

export function parseXtbWorkbook(wb: XLSX.WorkBook): XtbParseResult {

  const holdings: XtbHolding[] = []
  const buys: XtbBuy[] = []
  let account: string | null = null
  let total_deposits  = 0
  let total_dividends = 0
  let deposit_count   = 0
  let dividend_count  = 0

  // ── Open Positions ─────────────────────────────────────────────────────────
  // Scan all sheets to find the one with Open Positions structure.
  // This works regardless of sheet name (language) or order (mobile vs desktop export).
  let openRows: any[][] = []
  for (const name of wb.SheetNames) {
    const sheet = wb.Sheets[name]
    if (!sheet) continue
    const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 })
    if (isOpenPositionsSheet(rows)) { openRows = rows; break }
  }

  const head = openRows[0]
  if (head && head[0] === 'Account number' && head[1] != null && String(head[1]).trim()) account = String(head[1]).trim()

  for (const row of openRows) {
    const category = row[3]
    const type     = row[4]
    if ((category === 'STOCK' || category === 'ETF') && (type === '' || type == null)) {
      const units         = parseFloat(row[5]) || 0
      const current_value = parseFloat(row[6]) || 0
      const avg_price     = parseFloat(row[8]) || 0
      const net_profit    = parseFloat(row[13]) || 0
      const net_profit_pct = parseFloat(row[12]) || 0
      if (units > 0 && current_value > 0) {
        holdings.push({
          name:             String(row[1]),
          ticker:           String(row[2]),
          asset_type:       category as 'ETF' | 'STOCK',
          units,
          current_value,
          avg_price,
          capital_invested: current_value - net_profit,
          net_profit,
          net_profit_pct,
        })
      }
    }
  }

  // ── Cash Operations ────────────────────────────────────────────────────────
  // Try by name variants (EN/PT), fall back to 2nd sheet.
  const cashSheet = wb.Sheets['Cash Operations']
    ?? wb.Sheets['Operações em Numerário']
    ?? wb.Sheets[wb.SheetNames[1]]
  const cashRows: any[][] = cashSheet ? XLSX.utils.sheet_to_json<any[]>(cashSheet, { header: 1 }).slice(5) : []
  const debited = debitedByPosition(cashRows)

  // ── Compras abertas (linhas BUY) ───────────────────────────────────────────
  for (const row of openRows) {
    if (row[4] !== 'BUY' || row[2] == null || row[1] == null) continue
    const quantity  = num(row[5])
    const value     = num(row[6])
    const openPrice = num(row[8])
    const gross     = num(row[14])
    const purchaseDate = xtbDate(row[9])
    if (!(quantity > 0) || !purchaseDate) continue
    const positionId = String(row[1]).trim()
    const d = debited.get(positionId)
    const fromValue = Number.isFinite(value) && Number.isFinite(gross) ? (value - gross) / quantity : NaN
    let unitPriceEur: number
    let costSource: XtbBuy['costSource']
    if (d) { unitPriceEur = d.amount / d.volume; costSource = 'debited' }
    else if (fromValue > 0) { unitPriceEur = fromValue; costSource = 'gross' }
    else { unitPriceEur = openPrice; costSource = 'open' }
    if (!(unitPriceEur >= 0)) continue
    buys.push({
      positionId,
      ticker:     String(row[2]).trim(),
      quantity,
      unitPriceEur: Math.round(unitPriceEur * 1e6) / 1e6,
      costSource,
      openPrice,
      purchaseDate,
    })
  }

  // ── Depósitos e dividendos ─────────────────────────────────────────────────
  {
    for (const row of cashRows) {
      const opType = row[0]
      const amount = parseFloat(row[5]) || 0
      if (opType === 'Deposit') {
        total_deposits += amount
        deposit_count++
      } else if (opType === 'Dividend') {
        total_dividends += amount
        dividend_count++
      }
    }
  }

  return { account, holdings, buys, total_deposits, total_dividends, deposit_count, dividend_count }
}

export function parseXtbBase64(base64: string): XtbParseResult {
  return parseXtbWorkbook(XLSX.read(base64, { type: 'base64' }))
}

export function parseXtbArrayBuffer(buffer: ArrayBuffer): XtbParseResult {
  return parseXtbWorkbook(XLSX.read(buffer, { type: 'array' }))
}
