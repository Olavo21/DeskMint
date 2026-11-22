import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './supabase'

// Cliente da edge function market-data (proxy da Finnhub, 1.7.0). A app nunca
// fala diretamente com a Finnhub nem tem a chave: tudo passa por aqui, com o
// JWT do utilizador. A normalização de símbolos (sufixos, cripto) é feita no
// servidor. Spec: notes/02-Features/finnhub-proxy.md.

export type MarketDataFailure = 'limite_pedidos' | 'erro'

export class MarketDataError extends Error {
  constructor(public readonly kind: MarketDataFailure) {
    super(kind === 'limite_pedidos' ? RATE_LIMIT_MESSAGE : 'Erro ao obter dados de mercado')
  }
}

export const RATE_LIMIT_MESSAGE = 'Limite de pedidos atingido, tenta daqui a pouco.'

export function isRateLimited(err: unknown): boolean {
  return err instanceof MarketDataError && err.kind === 'limite_pedidos'
}

type MarketDataRequest =
  | { op: 'quotes'; assets: { ticker: string; assetType: string }[] }
  | { op: 'search'; q: string }
  | { op: 'market-news'; category: 'general' | 'forex' | 'merger' }
  | { op: 'company-news'; tickers: string[]; daysBack?: number }

// Devolve os dados quando o estado é "ok" ou "sem_cobertura" (lista vazia).
// "limite_pedidos" e "erro" viram MarketDataError, para o ecrã os distinguir.
export async function callMarketData<T>(body: MarketDataRequest): Promise<T> {
  const { data, error } = await supabase.functions.invoke('market-data', { body })
  if (error) {
    let kind: MarketDataFailure = 'erro'
    if (error instanceof FunctionsHttpError) {
      try {
        const payload = await error.context.json()
        if (payload?.status === 'limite_pedidos') kind = 'limite_pedidos'
      } catch {
        // corpo ilegível: fica 'erro'
      }
    }
    throw new MarketDataError(kind)
  }
  if (data?.status === 'limite_pedidos' || data?.status === 'erro') {
    throw new MarketDataError(data.status)
  }
  return data?.data as T
}
