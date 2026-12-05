// Regras de IRS por lote (mais-valias), em função do tipo de ativo e da data
// de compra. Módulo puro (sem imports) para poder ser testado com `node --test`.
//
// Regras (confirmadas pelo Olavo a 5 dez 2026; texto a rever por um contabilista,
// ver notes/04-Revisao/frases-fiscais-para-contabilista.md):
// - CRYPTO: detido 365 dias ou mais → mais-valia fora de imposto. Antes disso, 28%.
// - STOCK / ETF: NUNCA há isenção aos 365 dias.
//   · < 365 dias: pode haver englobamento obrigatório (só se o rendimento
//     coletável estiver no último escalão de IRS).
//   · ≥ 2 anos: exclusão parcial do ganho — 2 a 5 anos 10 %, 5 a 8 anos 20 %,
//     mais de 8 anos 30 %.
// - BOND / OTHER: sem selo (nem isenção nem exclusão parcial).
//
// Os anos contam-se pelo aniversário da data de compra (não por 365 × N dias),
// para os anos bissextos não deslocarem a data-limite. Os dias contam-se como
// diferença entre duas datas ISO "AAAA-MM-DD", ambas lidas como UTC (ver
// notes/04-Bugs/datas-utc-vs-local).

export type IrsAssetType = 'ETF' | 'STOCK' | 'CRYPTO' | 'BOND' | 'OTHER'

export const CRYPTO_EXEMPT_DAYS = 365
export const SHORT_HOLDING_DAYS = 365

// Do escalão mais alto para o mais baixo: o primeiro cujo mínimo foi atingido vale.
export const PARTIAL_EXCLUSION_TIERS = [
  { minYears: 8, pct: 0.30 },
  { minYears: 5, pct: 0.20 },
  { minYears: 2, pct: 0.10 },
] as const

export type LotTaxStatus =
  /** Cripto com menos de 365 dias: tributada, fica isenta em `daysToExempt` dias. */
  | { kind: 'crypto_pending'; daysToExempt: number }
  /** Cripto com 365 dias ou mais. */
  | { kind: 'crypto_exempt' }
  /** Ação/ETF com menos de 365 dias: possível englobamento obrigatório. */
  | { kind: 'securities_short'; daysToStandard: number }
  /** Ação/ETF entre 365 dias e 2 anos: 28 %, sem exclusão. */
  | { kind: 'securities_standard'; nextPct: number; daysToNext: number }
  /** Ação/ETF com 2 anos ou mais: exclusão parcial de `pct` do ganho. */
  | { kind: 'securities_partial'; pct: number; nextPct: number | null; daysToNext: number | null }
  /** Obrigações e outros: sem regra específica na app. */
  | { kind: 'none' }

const DAY_MS = 86_400_000

function parseIso(iso: string): number {
  return Date.parse(iso.slice(0, 10)) // "AAAA-MM-DD" → UTC à meia-noite
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.floor((parseIso(toIso) - parseIso(fromIso)) / DAY_MS)
}

/** Data (UTC ms) em que se completam `years` anos desde a compra. 29 fev → 1 mar. */
function anniversary(purchaseIso: string, years: number): number {
  const [y, m, d] = purchaseIso.slice(0, 10).split('-').map(Number)
  return Date.UTC(y + years, m - 1, d)
}

function daysUntil(todayIso: string, targetMs: number): number {
  return Math.max(0, Math.ceil((targetMs - parseIso(todayIso)) / DAY_MS))
}

export function lotTaxStatus(assetType: string | null | undefined, purchaseIso: string, todayIso: string): LotTaxStatus {
  const days = daysBetween(purchaseIso, todayIso)

  if (assetType === 'CRYPTO') {
    return days >= CRYPTO_EXEMPT_DAYS
      ? { kind: 'crypto_exempt' }
      : { kind: 'crypto_pending', daysToExempt: CRYPTO_EXEMPT_DAYS - days }
  }

  if (assetType === 'STOCK' || assetType === 'ETF') {
    if (days < SHORT_HOLDING_DAYS) {
      return { kind: 'securities_short', daysToStandard: SHORT_HOLDING_DAYS - days }
    }
    const today = parseIso(todayIso)
    const tiersAsc = [...PARTIAL_EXCLUSION_TIERS].reverse() // 2, 5, 8 anos
    const reached = PARTIAL_EXCLUSION_TIERS.find((t) => today >= anniversary(purchaseIso, t.minYears))
    const next = tiersAsc.find((t) => today < anniversary(purchaseIso, t.minYears))
    if (!reached) {
      // Entre 365 dias e 2 anos: `next` é sempre o escalão dos 2 anos.
      const first = tiersAsc[0]
      return { kind: 'securities_standard', nextPct: first.pct, daysToNext: daysUntil(todayIso, anniversary(purchaseIso, first.minYears)) }
    }
    return {
      kind: 'securities_partial',
      pct: reached.pct,
      nextPct: next ? next.pct : null,
      daysToNext: next ? daysUntil(todayIso, anniversary(purchaseIso, next.minYears)) : null,
    }
  }

  return { kind: 'none' }
}

/** Lotes de cripto que passam a isentos dentro de `withinDays` dias (para alertas). */
export function cryptoLotsBecomingExempt<T extends { purchase_date: string }>(
  lots: T[], todayIso: string, withinDays: number,
): Array<T & { daysToExempt: number }> {
  return lots
    .map((l) => ({ ...l, daysToExempt: CRYPTO_EXEMPT_DAYS - daysBetween(l.purchase_date, todayIso) }))
    .filter((l) => l.daysToExempt > 0 && l.daysToExempt <= withinDays)
}
