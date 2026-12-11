// Rotação das cópias da base de dados (scripts/export-dm-tables.mjs).
// Regra (decidida a 11 dez 2026): diárias durante 30 dias; depois, uma por mês
// (a mais recente desse mês) durante 12 meses; o resto apaga-se. Também por
// RGPD: quem apaga a conta deixa de estar nas cópias ao fim de ~12 meses.

const DAY_MS = 86_400_000
export const DAILY_DAYS = 30
export const MONTHLY_MONTHS = 12

// Nome de pasta/ficheiro → data. Aceita '2026-08-22T20-51-59-452Z' (o formato
// das pastas) com ou sem prefixo/extensão. Devolve null se não reconhecer.
export function backupDate(name: string): Date | null {
  const m = name.match(/(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z/)
  if (!m) return null
  const d = new Date(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`)
  return Number.isNaN(d.getTime()) ? null : d
}

function monthsBetween(a: Date, b: Date): number {
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth())
}

// Divide os nomes em { keep, remove }. Nomes sem data reconhecível ficam sempre
// em keep (nunca se apaga o que não se percebe).
export function planRotation(names: string[], now: Date): { keep: string[]; remove: string[] } {
  const keep: string[] = []
  const remove: string[] = []
  const monthly = new Map<string, { name: string; date: Date }>()

  for (const name of names) {
    const date = backupDate(name)
    if (!date) { keep.push(name); continue }
    const age = now.getTime() - date.getTime()
    if (age < DAILY_DAYS * DAY_MS) { keep.push(name); continue }
    if (monthsBetween(date, now) > MONTHLY_MONTHS) { remove.push(name); continue }
    const key = date.toISOString().slice(0, 7)
    const prev = monthly.get(key)
    if (!prev) monthly.set(key, { name, date })
    else if (date > prev.date) { remove.push(prev.name); monthly.set(key, { name, date }) }
    else remove.push(name)
  }
  for (const { name } of monthly.values()) keep.push(name)
  return { keep: keep.sort(), remove: remove.sort() }
}
