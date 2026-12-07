import { useTranslation } from 'react-i18next'
import { formatCurrency, formatCurrency0, type SupportedCurrency } from '../lib/currencies'
import { usePreferencesStore } from '../stores/preferencesStore'
import i18n from '../lib/i18n'
import { formatPercent, formatSignedPercent, formatPercentPoints, formatPrice } from '../lib/numberFormat'

// Non-reactive helpers — read currency from Zustand store state directly
export const fmt = (v: number): string =>
  formatCurrency0(v, usePreferencesStore.getState().currency as SupportedCurrency)

export const fmt2 = (v: number): string =>
  formatCurrency(v, usePreferencesStore.getState().currency as SupportedCurrency)

// Percentagem a partir de uma fração, na língua atual da app (não reage à mudança
// de língua; nos componentes preferir `usePct`). Antes era `toFixed(1) + '%'`,
// que mostrava sempre ponto ("34.2%").
export const pct = (v: number, decimals = 1): string => formatPercent(v, i18n.language, decimals)

// Preço de mercado na língua atual da app ("128,20 $").
export const priceFmt = (v: number, currency: string): string => formatPrice(v, currency, i18n.language)

// Com "+" nos positivos (variações, resultados).
export const signedPct = (v: number, decimals = 1): string => formatSignedPercent(v, i18n.language, decimals)

// Valor guardado em pontos (TAEG 12.9, tetos 25, pesos 86.96).
export const pctPoints = (points: number, decimals = 1, minDecimals = decimals): string =>
  formatPercentPoints(points, i18n.language, decimals, minDecimals)

export {
  appLocale, formatPercent, formatSignedPercent, formatPercentPoints, formatPct, roundsToZero, withMinus, withSign, formatPrice,
} from '../lib/numberFormat'

// Reactive hooks — re-render when currency changes
export const useFmt = (): ((v: number) => string) => {
  const currency = usePreferencesStore((s) => s.currency) as SupportedCurrency
  return (v: number) => formatCurrency0(v, currency)
}

export const useFmt2 = (): ((v: number) => string) => {
  const currency = usePreferencesStore((s) => s.currency) as SupportedCurrency
  return (v: number) => formatCurrency(v, currency)
}

// Hook: formatPercent com a língua atual da app (reage à mudança de língua).
export const usePct = (): ((fraction: number, decimals?: number) => string) => {
  const { i18n } = useTranslation()
  return (fraction: number, decimals = 1) => formatPercent(fraction, i18n.language, decimals)
}

// Hook: formatSignedPercent ("+" nos positivos) com a língua atual da app.
export const useSignedPct = (): ((fraction: number, decimals?: number) => string) => {
  const { i18n } = useTranslation()
  return (fraction: number, decimals = 1) => formatSignedPercent(fraction, i18n.language, decimals)
}

// Hook: percentagem guardada em pontos (12.9 = 12,9%) com a língua atual da app.
export const usePctPoints = (): ((points: number, decimals?: number) => string) => {
  const { i18n } = useTranslation()
  return (points: number, decimals = 1) => formatPercentPoints(points, i18n.language, decimals)
}
