import { useTranslation } from 'react-i18next'
import { formatCurrency, formatCurrency0, type SupportedCurrency } from '../lib/currencies'
import { usePreferencesStore } from '../stores/preferencesStore'

// Non-reactive helpers — read currency from Zustand store state directly
export const fmt = (v: number): string =>
  formatCurrency0(v, usePreferencesStore.getState().currency as SupportedCurrency)

export const fmt2 = (v: number): string =>
  formatCurrency(v, usePreferencesStore.getState().currency as SupportedCurrency)

export const pct = (v: number): string =>
  `${(v * 100).toFixed(1)}%`

// Percentagem já em pontos percentuais (3 = 3%), formatada para a língua dada e
// sem o símbolo. Só para mostrar: 0.28 * 100 dá 28.000000000000004 em vírgula
// flutuante, e interpolado diretamente num texto aparecia assim no ecrã.
export const formatPct = (valuePct: number, language: string, minDecimals = 0, maxDecimals = 2): string =>
  valuePct.toLocaleString(language, { minimumFractionDigits: minDecimals, maximumFractionDigits: maxDecimals })

// Locale completo para o Intl a partir da língua da app ('pt' | 'en' | 'es').
// 'pt' sozinho dá formatos do Brasil em alguns motores; a app é de Portugal.
export const appLocale = (language: string): string =>
  language === 'en' ? 'en-GB' : language === 'es' ? 'es-ES' : 'pt-PT'

// Percentagem a partir de uma fração (0.342 → "34,2 %" em pt, "34.2%" em en),
// formatada pelo Intl na língua da app. Usar em todos os ecrãs em vez de
// `(x * 100).toFixed(1) + '%'`, que mostra sempre ponto.
export const formatPercent = (fraction: number, language: string, decimals = 1): string =>
  new Intl.NumberFormat(appLocale(language), {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(fraction)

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
