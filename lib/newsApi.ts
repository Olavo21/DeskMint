import { callMarketData } from './marketData'

// Notícias via edge function market-data (proxy da Finnhub, 1.7.0): a app não
// tem a chave nem chama a Finnhub. Vários símbolos vão num só pedido, e o
// servidor junta, deduplica e ordena. Erros (incluindo o limite de pedidos)
// sobem como MarketDataError, para o ecrã os mostrar.

export type NewsItem = {
  id: number
  category: string
  datetime: number
  headline: string
  image: string
  related: string
  source: string
  summary: string
  url: string
}

// ─── S&P 500 por sector ──────────────────────────────────────────────────────
export const SP500_SECTORS = {
  tech:     ['AAPL', 'MSFT', 'GOOGL', 'META', 'ORCL', 'CRM', 'ADBE', 'NFLX'],
  semi:     ['NVDA', 'AMD', 'INTC', 'QCOM', 'AVGO', 'AMAT', 'MU', 'TSM', 'ASML'],
  finance:  ['JPM', 'V', 'MA', 'BAC', 'GS', 'MS', 'AXP', 'WFC'],
  health:   ['UNH', 'LLY', 'JNJ', 'MRK', 'ABBV', 'PFE', 'AMGN', 'BMY'],
  energy:   ['XOM', 'CVX', 'COP', 'SLB', 'EOG', 'PSX'],
  consumer: ['AMZN', 'TSLA', 'HD', 'COST', 'NKE', 'MCD', 'SBUX', 'TGT'],
  industry: ['CAT', 'BA', 'GE', 'HON', 'UPS', 'RTX', 'LMT', 'DE'],
}

// ─── Mapeamento ETF → tickers subjacentes para notícias ─────────────────────
// Chaves sem sufixo de bolsa (.DE/.US) para coincidir com o que a DB guarda
export const ETF_PROXIES: Record<string, string[]> = {
  // Global
  VWCE:  ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL'],
  VWRL:  ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL'],
  IWDA:  ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL'],
  SWDA:  ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL'],
  // NASDAQ / S&P 500
  SXRV:  ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'META'],
  CSPX:  ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL'],
  IUSA:  ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL'],
  IUQQ:  ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'META'],
  QQQ:   ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'META'],
  SPY:   ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL'],
  VTI:   ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL'],
  // Semicondutores
  LSMC:  ['NVDA', 'TSM', 'AVGO', 'ASML', 'AMD'],
  // Aerospace & Defense
  DFEN:  ['LMT', 'RTX', 'BA', 'NOC', 'GD'],
  // Quantum
  QUTM:  ['IBM', 'GOOGL', 'MSFT', 'IONQ', 'RGTI'],
}

export async function getMarketNews(category: 'general' | 'forex' | 'merger'): Promise<NewsItem[]> {
  return (await callMarketData<NewsItem[]>({ op: 'market-news', category })) ?? []
}

export async function getCompanyNews(symbol: string, daysBack = 7): Promise<NewsItem[]> {
  return (await callMarketData<NewsItem[]>({ op: 'company-news', tickers: [symbol], daysBack })) ?? []
}

// Notícias de vários símbolos num só pedido (máx. 10): sem repetidos, mais
// recentes primeiro, no máximo 25 — juntas no servidor.
export async function getMultiNews(symbols: string[], daysBack = 7): Promise<NewsItem[]> {
  if (symbols.length === 0) return []
  return (await callMarketData<NewsItem[]>({ op: 'company-news', tickers: symbols.slice(0, 10), daysBack })) ?? []
}

// Notícias do S&P 500 por sector
export const getSectorNews = {
  tech:     () => getMultiNews(SP500_SECTORS.tech),
  semi:     () => getMultiNews(SP500_SECTORS.semi),
  finance:  () => getMultiNews(SP500_SECTORS.finance),
  health:   () => getMultiNews(SP500_SECTORS.health),
  energy:   () => getMultiNews(SP500_SECTORS.energy),
  consumer: () => getMultiNews(SP500_SECTORS.consumer),
  industry: () => getMultiNews(SP500_SECTORS.industry),
}

// Notícias para os tickers do portfolio do utilizador
export async function getPortfolioNews(tickers: string[]): Promise<NewsItem[]> {
  if (tickers.length === 0) return []
  // ETFs → substituir pelos proxies; acções → usar directamente. O mapa não
  // tem sufixos, por isso procura-se também pelo ticker sem ".DE"/".US".
  const resolved = tickers.flatMap((t) => ETF_PROXIES[t] ?? ETF_PROXIES[t.split('.')[0].toUpperCase()] ?? [t])
  const unique = [...new Set(resolved)].slice(0, 8) // máx 8 símbolos
  return getMultiNews(unique, 14)
}
