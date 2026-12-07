// Formatação de números para mostrar: percentagens na língua da app e o "−0"
// que aparece quando um valor arredonda para zero. Módulo puro (sem React nem
// stores) para ser testado com `node --test`; `utils/format.ts` reexporta-o.

// Locale completo para o Intl a partir da língua da app ('pt' | 'en' | 'es').
// 'pt' sozinho dá formatos do Brasil em alguns motores; a app é de Portugal.
export const appLocale = (language: string): string =>
  language === 'en' ? 'en-GB' : language === 'es' ? 'es-ES' : 'pt-PT'

/**
 * true quando `value` mostrado com `decimals` casas fica a zero (ex.: −0,3 com 0
 * casas). O Intl escreve esses casos como "-0 €" / "-0,0%": quem formata passa a
 * mostrar 0. A fronteira exata (0,5 com 0 casas) não conta, porque o Intl
 * arredonda-a para longe do zero.
 */
export const roundsToZero = (value: number, decimals: number): boolean =>
  Math.abs(value) < 0.5 * 10 ** -decimals

/** O valor a passar ao Intl: 0 em vez de −0 ou de um negativo que arredonda a zero. */
export const displayValue = (value: number, decimals: number): number =>
  roundsToZero(value, decimals) ? 0 : value

/**
 * Percentagem a partir de uma fração (0.342 → "34,2%" em pt, "34.2%" em en),
 * formatada pelo Intl na língua da app. Usar em vez de
 * `(x * 100).toFixed(1) + '%'`, que mostra sempre ponto.
 */
// `minDecimals` (opcional, ≤ decimals) tira os zeros à direita: com 0 e 2, 12 dá
// "12%" e 12,5 dá "12,5%". Para tetos e limites que a pessoa escreveu.
export const formatPercent = (fraction: number, language: string, decimals = 1, minDecimals = decimals): string =>
  new Intl.NumberFormat(appLocale(language), {
    style: 'percent',
    minimumFractionDigits: Math.min(minDecimals, decimals),
    maximumFractionDigits: decimals,
  }).format(displayValue(fraction, decimals + 2))

/** Como `formatPercent`, com "+" à frente dos valores positivos (variações e resultados). */
export const formatSignedPercent = (fraction: number, language: string, decimals = 1): string => {
  const shown = displayValue(fraction, decimals + 2)
  return `${shown > 0 ? '+' : ''}${formatPercent(shown, language, decimals)}`
}

/** Percentagem já em pontos (12.9 = 12,9%), para valores guardados assim (TAEG, tetos, pesos). */
export const formatPercentPoints = (points: number, language: string, decimals = 1, minDecimals = decimals): string =>
  formatPercent(points / 100, language, decimals, minDecimals)

// Percentagem já em pontos percentuais (3 = 3%), formatada para a língua dada e
// sem o símbolo. Só para mostrar: 0.28 * 100 dá 28.000000000000004 em vírgula
// flutuante, e interpolado diretamente num texto aparecia assim no ecrã.
export const formatPct = (valuePct: number, language: string, minDecimals = 0, maxDecimals = 2): string =>
  displayValue(valuePct, maxDecimals).toLocaleString(language, { minimumFractionDigits: minDecimals, maximumFractionDigits: maxDecimals })

/**
 * Valor a subtrair, com o sinal "−" escrito à mão (ex.: Créditos no Início,
 * custo e imposto no simulador). Com um valor que arredonda a zero mostra só o
 * zero, sem sinal: "0 €" e não "−0 €".
 */
export const withMinus = (value: number, format: (v: number) => string, decimals = 0, spaced = false): string =>
  roundsToZero(value, decimals) ? format(0) : `−${spaced ? ' ' : ''}${format(Math.abs(value))}`

/**
 * Valor com sinal (resultados, variações): "+12 €", "−12 €", e "0 €" sem sinal
 * quando arredonda a zero (antes aparecia "+0 €").
 */
export const withSign = (value: number, format: (v: number) => string, decimals = 0): string =>
  roundsToZero(value, decimals) ? format(0) : `${value > 0 ? '+' : '−'}${format(Math.abs(value))}`

const PRICE_SYMBOLS: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', JPY: '¥', CHF: 'CHF', GBp: 'GBp' }

/**
 * Preço de mercado na língua da app, com 2 casas: "128,20 $" em pt e es,
 * "$128.20" em en. Símbolo curto por moeda (sem o "US$" do Intl em pt-PT);
 * moedas sem símbolo conhecido levam o código ("12,50 SEK"). Não usa o
 * `currencyDisplay: 'narrowSymbol'` do Intl, que o Hermes pode não suportar.
 */
export const formatPrice = (value: number, currency: string, language: string): string => {
  const n = new Intl.NumberFormat(appLocale(language), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .format(displayValue(value, 2))
  const sym = PRICE_SYMBOLS[currency] ?? currency
  const prefix = language === 'en' && sym.length === 1
  return prefix ? `${sym}${n}` : `${n} ${sym}`
}
