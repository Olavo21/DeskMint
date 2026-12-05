import { useMemo } from 'react'
import { usePortfolio } from './usePortfolio'
import { useAllPortfolioLots } from './usePortfolioLots'
import { positionResult, summarizeResults, type PositionResult, type ResultSummary } from '../lib/portfolioGroups'

// Resultado de cada posição e da carteira, com a regra única de
// lib/portfolioGroups.ts (lotes completos → custo dos lotes; lotes parciais →
// desconhecido; sem lotes → capital investido). Enquanto os lotes carregam,
// `isLoading` fica true: mostrar o resultado pelo capital nesse intervalo
// faria o número mudar à frente da pessoa.
export function usePortfolioResults() {
  const portfolio = usePortfolio()
  const lots = useAllPortfolioLots()

  const computed = useMemo(() => {
    const assets = portfolio.data?.assets ?? []
    const l = lots.data ?? []
    const byId = new Map<string, PositionResult>()
    for (const a of assets) byId.set(a.id, positionResult(a, l))
    const summary: ResultSummary = summarizeResults(
      assets.map((a) => ({ value: a.current_value, cost: byId.get(a.id)!.cost })),
    )
    return { byId, summary }
  }, [portfolio.data, lots.data])

  return {
    ...computed,
    portfolio,
    isLoading: portfolio.isLoading || lots.isLoading,
  }
}

export type { PositionResult, ResultSummary }
