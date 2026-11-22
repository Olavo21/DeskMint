import { useQuery } from '@tanstack/react-query'
import { callMarketData, isRateLimited } from '../lib/marketData'

export type TickerQuote = {
  ticker: string
  price: number
  changePct: number
}

export type TickerBarAsset = {
  ticker: string
  assetType: string
}

// A função aceita até 30 ativos por pedido.
const BATCH_SIZE = 30

// Cotações para o TickerBar, via market-data: um pedido em lote por minuto
// (antes era um pedido à Finnhub por ativo). A tradução de símbolos (sufixos,
// cripto como BINANCE:XXXUSDT) é feita no servidor. Ativos sem cobertura
// (ex.: ETFs .DE) simplesmente não vêm na resposta.
export function useTickerBarQuotes(assets: TickerBarAsset[]) {
  const key = [...assets].map((a) => `${a.ticker}:${a.assetType}`).sort().join(',')

  return useQuery({
    queryKey: ['ticker-bar-quotes', key],
    enabled: assets.length > 0,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
    // Num limite de pedidos, não insistir: o próximo intervalo tenta outra vez.
    retry: (count, err) => !isRateLimited(err) && count < 1,
    queryFn: async () => {
      const batches: TickerBarAsset[][] = []
      for (let i = 0; i < assets.length; i += BATCH_SIZE) batches.push(assets.slice(i, i + BATCH_SIZE))
      const results = await Promise.all(
        batches.map((batch) =>
          callMarketData<TickerQuote[]>({
            op: 'quotes',
            assets: batch.map((a) => ({ ticker: a.ticker, assetType: a.assetType })),
          }),
        ),
      )
      return results.flat()
    },
  })
}
