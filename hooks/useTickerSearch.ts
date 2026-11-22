import { useState, useEffect, useCallback } from 'react'
import { callMarketData, isRateLimited } from '../lib/marketData'

export type TickerResult = {
  symbol: string
  displaySymbol: string
  description: string
  type: string      // 'Common Stock' | 'ETP' | 'ETF' | etc.
}

function typeToAssetType(t: string): 'ETF' | 'STOCK' | 'CRYPTO' | 'OTHER' {
  const u = t.toUpperCase()
  if (u.includes('ETF') || u.includes('ETP') || u.includes('FUND')) return 'ETF'
  if (u.includes('CRYPTO'))                                           return 'CRYPTO'
  if (u.includes('COMMON') || u.includes('STOCK') || u.includes('EQUITY')) return 'STOCK'
  return 'OTHER'
}

// Pesquisa de tickers via market-data (cache partilhada de 24 h no servidor).
export function useTickerSearch() {
  const [query, setQuery]         = useState('')
  const [results, setResults]     = useState<TickerResult[]>([])
  const [loading, setLoading]     = useState(false)
  const [rateLimited, setRateLimited] = useState(false)

  const search = useCallback(async (q: string) => {
    const term = q.trim().slice(0, 40)
    if (term.length < 1) { setResults([]); setRateLimited(false); return }
    setLoading(true)
    try {
      const data = await callMarketData<TickerResult[]>({ op: 'search', q: term })
      setResults(data ?? [])
      setRateLimited(false)
    } catch (err) {
      setResults([])
      setRateLimited(isRateLimited(err))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    const t = setTimeout(() => search(query), 400) // debounce 400ms
    return () => clearTimeout(t)
  }, [query, search])

  return { query, setQuery, results, loading, rateLimited, typeToAssetType }
}
