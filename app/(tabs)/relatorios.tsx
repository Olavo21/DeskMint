import Header from '../../components/ui/Header'
import { useState } from 'react'
import { ScrollView, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useMonthlyReport, useAllTimeReport } from '../../hooks/useReports'
import { usePortfolioResults } from '../../hooks/usePortfolioResults'
import type { DmCommissionType } from '../../types/database'
import { colors } from '../../lib/theme'
import { formatCurrency } from '../../lib/currencies'
import { withSign } from '../../utils/format'

type Tab = 'mensal' | 'sempre'

function fmt(n: number) { return formatCurrency(n, 'EUR', 2) }

function TypeBadge({ type }: { type: DmCommissionType | null }) {
  const color = type?.color ?? colors.muted
  return (
    <View className="flex-row items-center gap-1 rounded-full px-2.5 py-0.5" style={{ backgroundColor: color + '22', borderWidth: 1, borderColor: color + '66' }}>
      {type?.icon ? <Text style={{ fontSize: 11 }}>{type.icon}</Text> : null}
      <Text style={{ color, fontSize: 11, fontWeight: '600' }}>{type?.name ?? 'Sem tipo'}</Text>
    </View>
  )
}

// ─── KPI CARD ────────────────────────────────────────────────────────────────
function KpiCard({ label, value, color, icon }: {
  label: string
  value: string
  color: string
  icon: keyof typeof Ionicons.glyphMap
}) {
  return (
    <View className="flex-1 bg-surface border border-line rounded-2xl p-3 items-center">
      <View className="w-8 h-8 rounded-full items-center justify-center mb-1.5" style={{ backgroundColor: color + '20' }}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text className="text-muted text-xs text-center mb-0.5">{label}</Text>
      <Text className="font-bold text-sm text-center" style={{ color }}>{value}</Text>
    </View>
  )
}

// ─── NAVEGADOR DE MÊS ────────────────────────────────────────────────────────
function MonthNav({ month, year, onPrev, onNext }: {
  month: number; year: number; onPrev: () => void; onNext: () => void
}) {
  const now = new Date()
  const isCurrentMonth = month === now.getMonth() + 1 && year === now.getFullYear()
  const label = new Date(year, month - 1).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })

  return (
    <View className="flex-row items-center justify-between bg-surface border border-line rounded-2xl px-4 py-2.5 mb-4">
      <TouchableOpacity onPress={onPrev} hitSlop={8}>
        <Ionicons name="chevron-back" size={20} color={colors.accent} />
      </TouchableOpacity>
      <Text className="text-ink font-semibold capitalize">{label}</Text>
      <TouchableOpacity onPress={onNext} disabled={isCurrentMonth} hitSlop={8}>
        <Ionicons name="chevron-forward" size={20} color={isCurrentMonth ? colors.subtle : colors.accent} />
      </TouchableOpacity>
    </View>
  )
}

// ─── TAB: MENSAL ─────────────────────────────────────────────────────────────
function MensalTab() {
  const { t } = useTranslation()
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear]   = useState(now.getFullYear())

  function prevMonth() {
    if (month === 1) { setMonth(12); setYear((y) => y - 1) }
    else setMonth((m) => m - 1)
  }
  function nextMonth() {
    const isCurrentMonth = month === now.getMonth() + 1 && year === now.getFullYear()
    if (isCurrentMonth) return
    if (month === 12) { setMonth(1); setYear((y) => y + 1) }
    else setMonth((m) => m + 1)
  }

  const { data, isLoading } = useMonthlyReport(month, year)
  // Resultado da carteira com a regra única (lib/portfolioGroups.ts): "—" quando
  // nenhuma posição tem custo conhecido, "parcial" quando falta alguma.
  const results = usePortfolioResults()

  if (isLoading) return (
    <>
      <MonthNav month={month} year={year} onPrev={prevMonth} onNext={nextMonth} />
      <ActivityIndicator color={colors.accent} className="mt-16" />
    </>
  )

  const totalIncome = (data?.income?.total_net ?? 0) + (data?.totalCommPaid ?? 0)
  const portfolioPL = results.summary.result
  const plPositive  = (portfolioPL ?? 0) >= 0
  const plText = portfolioPL === null
    ? '—'
    : `${withSign(portfolioPL, fmt, 2)}${results.summary.partial ? ` · ${t('investments.partialShort')}` : ''}`

  // Dias do serviço ao pagamento, em dias de calendário. service_date e não earned_at:
  // earned_at é a data de registo e chegou a ser posterior ao pagamento (−2 dias).
  const avgDays = (() => {
    const paid = (data?.commissions ?? []).filter((c) => c.status === 'PAID' && c.paid_at)
    if (paid.length === 0) return null
    const dayOf = (v: string) => {
      const d = new Date(v.length === 10 ? v + 'T00:00:00' : v) // 'AAAA-MM-DD' como data local
      return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    }
    const sum = paid.reduce((s, c) => s + (dayOf(c.paid_at!) - dayOf(c.service_date ?? c.earned_at)) / 86_400_000, 0)
    return Math.round(sum / paid.length)
  })()

  return (
    <View>
      <MonthNav month={month} year={year} onPrev={prevMonth} onNext={nextMonth} />

      {/* HERO — rendimento total do mês */}
      <View
        className="rounded-2xl p-5 mb-4"
        style={{ backgroundColor: colors.accentSoft, borderWidth: 1.5, borderColor: colors.line }}
      >
        <Text className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: colors.accent }}>
          Este mês já faturaste
        </Text>
        <Text className="font-bold mb-1" style={{ fontSize: 36, color: colors.ink, lineHeight: 42 }}>
          {fmt(totalIncome)}
        </Text>
        <View className="flex-row gap-3">
          {data?.income && (
            <Text className="text-xs" style={{ color: colors.muted }}>
              Salário {fmt(data.income.total_net)}
            </Text>
          )}
          {(data?.totalCommPaid ?? 0) > 0 && (
            <Text className="text-xs" style={{ color: colors.muted }}>
              + Comissões {fmt(data!.totalCommPaid)}
            </Text>
          )}
        </View>
      </View>

      {/* KPIs rápidos — 2×2 */}
      <View className="flex-row gap-2 mb-2">
        <KpiCard
          label="Pagas neste mês"
          value={fmt(data?.totalCommPaid ?? 0)}
          color={colors.accent}
          icon="cash-outline"
        />
        <KpiCard
          label="A receber deste mês"
          value={fmt((data?.totalCommToPay ?? 0) + (data?.totalCommPending ?? 0))}
          color={colors.warning}
          icon="time-outline"
        />
      </View>
      <View className="flex-row gap-2 mb-4">
        <KpiCard
          label="Portfolio P/L"
          value={plText}
          color={portfolioPL === null ? colors.muted : plPositive ? colors.accent : colors.dangerText}
          icon="trending-up-outline"
        />
        <KpiCard
          label="Média dias a receber"
          value={avgDays !== null ? `${avgDays} ${avgDays === 1 ? 'dia' : 'dias'}` : '—'}
          color={colors.wants}
          icon="hourglass-outline"
        />
      </View>

      {/* Comissões por tipo */}
      {(data?.commissionsByType?.length ?? 0) > 0 && (
        <View className="bg-surface border border-line rounded-2xl p-4 mb-4">
          <Text className="text-muted text-xs uppercase tracking-widest mb-3">Comissões por Serviço</Text>
          {data!.commissionsByType.map((g, i) => (
            <View key={i} className="flex-row justify-between items-center py-2 border-t border-line">
              <View className="flex-1 mr-3">
                <TypeBadge type={g.type} />
              </View>
              {/* Os três estados aparecem sempre que têm valor: uma comissão que
                  entra no count tem de aparecer no dinheiro. */}
              <View className="flex-row gap-3 items-center">
                {g.pending > 0 && (
                  <Text className="text-xs font-medium" style={{ color: colors.warning }}>{fmt(g.pending)}</Text>
                )}
                {g.toPay > 0 && (
                  <Text className="text-xs font-medium" style={{ color: colors.wants }}>{fmt(g.toPay)}</Text>
                )}
                <Text className="text-sm font-semibold" style={{ color: colors.accent }}>{fmt(g.paid)}</Text>
              </View>
            </View>
          ))}
          <View className="flex-row gap-3 justify-end mt-2 pt-2 border-t border-line">
            <Text className="text-[10px]" style={{ color: colors.warning }}>Por validar</Text>
            <Text className="text-[10px]" style={{ color: colors.wants }}>Validadas</Text>
            <Text className="text-[10px]" style={{ color: colors.accent }}>Pagas</Text>
          </View>
        </View>
      )}

      {/* Portfolio resumo */}
      <View className="bg-surface border border-line rounded-2xl p-4 mb-4">
        <Text className="text-muted text-xs uppercase tracking-widest mb-3">Portfolio</Text>
        <View className="flex-row justify-between items-center">
          <Text className="text-ink text-sm">Valor atual</Text>
          <Text className="text-ink font-semibold">{fmt(results.portfolio.data?.totalValue ?? 0)}</Text>
        </View>
        <View className="flex-row justify-between items-center mt-2">
          <Text className="text-ink text-sm">P/L total</Text>
          <Text className="font-semibold" style={{ color: portfolioPL === null ? colors.muted : plPositive ? colors.accent : colors.dangerText }}>
            {plText}
          </Text>
        </View>
      </View>

      {/* Top despesas */}
      {(data?.topExpenses?.length ?? 0) > 0 && (
        <View className="bg-surface border border-line rounded-2xl p-4 mb-4">
          <Text className="text-muted text-xs uppercase tracking-widest mb-3">Top Despesas</Text>
          {(data?.topExpenses ?? []).map((e: any, i: number) => (
            <View key={e.id ?? i} className="flex-row justify-between items-center py-2 border-t border-line">
              <View className="flex-1 mr-3">
                <Text className="text-ink text-sm" numberOfLines={1}>{e.description}</Text>
                {e.dm_expense_categories?.name && (
                  <Text className="text-muted text-xs">{e.dm_expense_categories.name}</Text>
                )}
              </View>
              <Text className="text-ink font-semibold">{fmt(e.amount)}</Text>
            </View>
          ))}
        </View>
      )}

      {!data && (
        <View className="items-center py-12">
          <Text className="text-muted text-sm">Sem dados para este mês</Text>
        </View>
      )}

      <View className="h-8" />
    </View>
  )
}

// ─── TAB: DESDE SEMPRE ──────────────────────────────────────────────────────
function DesdeSempreTab() {
  const { data, isLoading, isError } = useAllTimeReport()

  if (isLoading) return <ActivityIndicator color={colors.accent} className="mt-20" />
  // Em erro não mostrar 0,00 € — seria uma conclusão errada, não um número em falta.
  if (isError || !data) {
    return (
      <View className="items-center mt-20">
        <Text className="text-muted text-sm">Não foi possível carregar o total.</Text>
      </View>
    )
  }

  return (
    <View
      className="rounded-2xl p-5 mt-2"
      style={{ backgroundColor: colors.accentSoft, borderWidth: 1.5, borderColor: colors.line }}
    >
      <Text className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: colors.accent }}>
        Comissões faturadas desde sempre
      </Text>
      <Text className="font-bold" style={{ fontSize: 36, color: colors.ink, lineHeight: 42 }}>
        {fmt(data.total)}
      </Text>
    </View>
  )
}

// ─── ECRÃ PRINCIPAL ──────────────────────────────────────────────────────────
export default function RelatoriosScreen() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('mensal')

  const tabs: { key: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'mensal', label: 'Mês',          icon: 'bar-chart-outline' },
    { key: 'sempre', label: 'Desde sempre', icon: 'infinite-outline' },
  ]

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <Header title={t('navigation.reports')} showBack />
      <View className="px-4 pt-2 pb-2">
        <View className="flex-row bg-surface border border-line rounded-xl p-1 mb-1">
          {tabs.map((t) => (
            <TouchableOpacity
              key={t.key}
              className={`flex-1 flex-row items-center justify-center gap-1.5 py-2 rounded-lg ${tab === t.key ? 'bg-accent' : ''}`}
              onPress={() => setTab(t.key)}
            >
              <Ionicons name={t.icon} size={14} color={tab === t.key ? colors.onBrand : colors.inkSoft} />
              <Text className={`text-xs font-medium ${tab === t.key ? 'text-on-brand' : 'text-muted'}`}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView className="flex-1 px-4 pt-2" showsVerticalScrollIndicator={false}>
        {tab === 'mensal' && <MensalTab />}
        {tab === 'sempre' && <DesdeSempreTab />}
      </ScrollView>
    </SafeAreaView>
  )
}
