import { chartPalette } from './theme'

// Uma cor por ativo (Análise, Gerir ativos…). A paleta está em theme/tokens.js.
export const PORTFOLIO_COLORS = chartPalette

export function getColor(index: number): string {
  return PORTFOLIO_COLORS[index % PORTFOLIO_COLORS.length]
}
