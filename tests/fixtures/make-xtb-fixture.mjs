// Gera tests/fixtures/xtb-anonimo.xlsx: um export da XTB com a mesma estrutura do
// real (folhas, linhas e colunas), mas com conta, IDs, tickers e valores inventados.
// O ficheiro real fica em private/ e nunca entra no git.
// Correr: node tests/fixtures/make-xtb-fixture.mjs
import * as XLSX from 'xlsx'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const serial = (iso) => Date.parse(iso) / 86_400_000 + 25569 // data do Excel (UTC)

// Colunas das Open Positions: 0 vazio, 1 Position (nome / Position ID), 2 Symbol,
// 3 Category, 4 Type, 5 Volume, 6 Value (EUR), 7 Market price, 8 Open price,
// 9 Open time, 10 Purchase value, 11 Commission, 12 Gross P/L %, 13 Net P/L,
// 14 Gross P/L (EUR).
const header = ['', 'Position', 'Symbol', 'Category', 'Type', 'Volume', 'Value', 'Market price',
  'Open price', 'Open time', 'Purchase value', 'Commission', 'Gross P/L %', 'Net P/L', 'Gross P/L']

// ETF em EUR: custo = Open price. Value 140 €/un.
const etf = [
  { id: '900000001', qty: 1,   open: 100, t: '2024-03-01T10:30:00Z' },
  { id: '900000002', qty: 1.5, open: 110, t: '2024-09-16T08:05:00Z' },
  { id: '900000003', qty: 1,   open: 120, t: '2025-02-03T15:45:00Z' },
]
// Ação em USD: Open price em USD, custo em EUR pelo câmbio de cada compra
// (45 €/un e 52 €/un). Value 80 €/un.
const usd = [
  { id: '900000011', qty: 2, open: 50, eurCost: 45, t: '2024-05-10T14:00:00Z' },
  { id: '900000012', qty: 3, open: 60, eurCost: 52, t: '2025-06-20T13:30:00Z' },
]

const buyRow = (b, ticker, valuePerUnit, eurCost) => {
  const value = b.qty * valuePerUnit
  const gross = value - b.qty * eurCost
  return ['', b.id, ticker, '', 'BUY', b.qty, value, valuePerUnit, b.open, serial(b.t),
    b.qty * eurCost, 0, '', gross, gross]
}
const summary = (name, ticker, cat, buys, valuePerUnit, costOf) => {
  const units = buys.reduce((s, b) => s + b.qty, 0)
  const value = units * valuePerUnit
  const cost = buys.reduce((s, b) => s + b.qty * costOf(b), 0)
  const net = value - cost
  return ['', name, ticker, cat, '', units, value, valuePerUnit, cost / units, '', cost, 0,
    (net / cost) * 100, net, net]
}

const open = [
  ['Account number', '12345678'],
  ['Currency', 'EUR'],
  [], [], [], [], [], [], [], [],
  header,
  summary('Fundo Mundial Exemplo', 'EXMP.DE', 'ETF', etf, 140, b => b.open),
  ...etf.map(b => buyRow(b, 'EXMP.DE', 140, b.open)),
  summary('Exemplo Corp', 'EXCO.US', 'STOCK', usd, 80, b => b.eurCost),
  ...usd.map(b => buyRow(b, 'EXCO.US', 80, b.eurCost)),
]

// Cash Operations, colunas do export real: 0 Type, 1 Instrument, 2 Ticker,
// 3 Category, 4 Time, 5 Amount, 6 ID, 7 Comment, 8 Product, 9 Position ID.
// As compras ("Stock purchase") trazem o montante debitado em EUR e o volume no
// comentário. Casos: ordem inteira, ordem executada em duas partes, compra sem
// linha (usa Value − Gross Profit) e uma compra .US debitada com 0,5% a mais do
// que o lucro bruto daria (para provar que o debitado tem prioridade).
const cashRow = (type, ticker, t, amount, comment, posId) =>
  [type, '', ticker, '', serial(t), amount, '', comment, '', posId]
const cash = [
  ['Account number', '12345678'], [], [], [],
  ['Type', 'Instrument', 'Ticker', 'Category', 'Time', 'Amount', 'ID', 'Comment', 'Product', 'Position ID'],
  cashRow('Deposit', '', '2024-03-01T09:00:00Z', 500, 'deposit', ''),
  cashRow('Deposit', '', '2024-09-01T09:00:00Z', 300, 'deposit', ''),
  cashRow('Stock purchase', 'EXMP.DE', etf[0].t, -100, 'OPEN BUY 1 @ 100.00', '900000001'),
  cashRow('Stock purchase', 'EXMP.DE', etf[1].t, -110, 'OPEN BUY EXMP.DE 1/1.5 @ 110.00', '900000002'),
  cashRow('Stock purchase', 'EXMP.DE', etf[1].t, -55, 'OPEN BUY EXMP.DE 0.5/1.5 @ 110.00', '900000002'),
  // 900000003 sem linha de compra
  cashRow('Stock purchase', 'EXCO.US', usd[0].t, -90.45, 'OPEN BUY EXCO.US 2 @ 50.00', '900000011'),
  cashRow('Stock purchase', 'EXCO.US', usd[1].t, -156, 'OPEN BUY 3 @ 60.00', '900000012'),
  cashRow('Dividend', 'EXCO.US', '2025-01-15T09:00:00Z', 1.25, 'div', '900000011'),
]

const wb = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(open), 'Open Positions')
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cash), 'Cash Operations')
const out = join(here, 'xtb-anonimo.xlsx')
XLSX.writeFile(wb, out)
console.log('escrito', out)
