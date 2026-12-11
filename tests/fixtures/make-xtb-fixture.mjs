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

const cash = [
  ['Account number', '12345678'], [], [], [],
  ['Type', 'ID', 'Time', 'Comment', 'Symbol', 'Amount'],
  ['Deposit', '1', serial('2024-03-01T09:00:00Z'), 'deposit', '', 500],
  ['Deposit', '2', serial('2024-09-01T09:00:00Z'), 'deposit', '', 300],
  ['Dividend', '3', serial('2025-01-15T09:00:00Z'), 'div', 'EXCO.US', 1.25],
]

const wb = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(open), 'Open Positions')
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cash), 'Cash Operations')
const out = join(here, 'xtb-anonimo.xlsx')
XLSX.writeFile(wb, out)
console.log('escrito', out)
