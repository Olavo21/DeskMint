import { useEffect } from 'react'
import { supabase } from '../lib/supabase'
import type { Session } from '@supabase/supabase-js'
import type { DmBudgetRule } from '../types/database'
import { cryptoLotsBecomingExempt } from '../lib/irsLots'
import { pct } from '../utils/format'
import { formatCurrency } from '../lib/currencies'

type Targets = { needs: number; wants: number; savings: number }

async function upsertIfNew(
  userId:           string,
  title:            string,
  message:          string,
  type:             'warning' | 'info' | 'success',
  dedupeWindowDays: number,
) {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - dedupeWindowDays)

  const { count } = await supabase
    .from('dm_notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('title', title)
    .gte('created_at', cutoff.toISOString())

  if ((count ?? 0) > 0) return

  await supabase.from('dm_notifications').insert({ user_id: userId, title, message, type })
}

export function useNotificationEngine({
  availableBalance,
  budgetRule,
  lazerPct,
  targets,
  session,
}: {
  availableBalance: number | undefined
  budgetRule:       DmBudgetRule | null | undefined
  lazerPct:         number
  targets:          Targets
  session:          Session | null
}) {
  const needsPct = budgetRule?.needs_pct ?? 0
  const userId   = session?.user.id

  useEffect(() => {
    if (!userId || availableBalance === undefined || !budgetRule) return

    // ── Regra 1: Liquidez crítica — cooldown 7 dias ───────────────────────
    if (availableBalance < 50) {
      const bal = formatCurrency(availableBalance, 'EUR', 2)
      upsertIfNew(
        userId,
        'Liquidez Crítica',
        `O teu saldo disponível é de ${bal}. Reforça a liquidez antes de qualquer despesa não essencial.`,
        'warning',
        7,
      )
    }

    // ── Regra 2: Derrapagem Necessidades — cooldown 30 dias ───────────────
    if (needsPct > targets.needs) {
      const real   = pct(needsPct, 1)
      const limite = pct(targets.needs, 0)
      upsertIfNew(
        userId,
        'Derrapagem — Necessidades',
        `Os teus gastos em Necessidades atingiram ${real} do rendimento (limite: ${limite}). Revê as despesas fixas este mês.`,
        'warning',
        30,
      )
    }

    // ── Regra 3: Derrapagem Lazer — cooldown 30 dias ──────────────────────
    if (lazerPct > targets.wants) {
      const real   = pct(lazerPct, 1)
      const limite = pct(targets.wants, 0)
      upsertIfNew(
        userId,
        'Derrapagem — Lazer',
        `Os teus gastos em Lazer atingiram ${real} do rendimento (limite: ${limite}). Considera ajustar os gastos discricionários.`,
        'warning',
        30,
      )
    }
  }, [userId, availableBalance, needsPct, lazerPct, targets.needs, targets.wants])
}

// ── Cripto prestes a ficar isenta (só cripto: ações/ETF não têm isenção) ──
// Um aviso por ativo de cripto, no máximo de 30 em 30 dias, quando um lote
// fica isento de IRS dentro de CRYPTO_ALERT_WINDOW_DAYS. Vender antes disso
// paga imposto sobre o ganho.
const CRYPTO_ALERT_WINDOW_DAYS = 30

function isoToday(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const fmtPt = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

export function useCryptoExemptionAlerts(session: Session | null) {
  const userId = session?.user.id

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    ;(async () => {
      const { data: assets } = await supabase
        .from('dm_portfolio_assets')
        .select('id, ticker')
        .eq('user_id', userId)
        .eq('asset_type', 'CRYPTO')
      if (cancelled || !assets?.length) return

      const { data: lots } = await supabase
        .from('dm_portfolio_lots')
        .select('asset_id, ticker, purchase_date')
        .eq('user_id', userId)
        .is('closed_at', null)
        .in('asset_id', assets.map((a) => a.id))
      if (cancelled || !lots?.length) return

      const today = isoToday()
      const soon  = cryptoLotsBecomingExempt(lots, today, CRYPTO_ALERT_WINDOW_DAYS)
      // O lote mais próximo de cada ativo.
      const byTicker = new Map<string, (typeof soon)[number]>()
      for (const l of soon) {
        const prev = byTicker.get(l.ticker)
        if (!prev || l.daysToExempt < prev.daysToExempt) byTicker.set(l.ticker, l)
      }
      for (const l of byTicker.values()) {
        const when = new Date(Date.parse(today) + l.daysToExempt * 86_400_000).toISOString()
        const dias = l.daysToExempt === 1 ? '1 dia' : `${l.daysToExempt} dias`
        await upsertIfNew(
          userId,
          `Cripto isenta em breve — ${l.ticker}`,
          `Um lote de ${l.ticker} comprado a ${fmtPt(l.purchase_date)} fica isento de IRS daqui a ${dias} (${fmtPt(when)}). Se venderes antes, a mais-valia é tributada.`,
          'info',
          CRYPTO_ALERT_WINDOW_DAYS,
        )
      }
    })()
    return () => { cancelled = true }
  }, [userId])
}
