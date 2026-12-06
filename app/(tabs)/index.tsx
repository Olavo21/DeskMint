import { useState, useCallback, useEffect } from 'react'
import { ScrollView, View, Text, ActivityIndicator, TouchableOpacity, TextInput, Alert, Modal, KeyboardAvoidingView, Platform } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, router } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { useFmt, usePct, withMinus } from '../../utils/format'
import { colors } from '../../lib/theme'
import { useSavingBuckets } from '../../hooks/useSavingBuckets'
import { supabase } from '../../lib/supabase'
import { useDashboard } from '../../hooks/useDashboard'
import { useFixedBudget } from '../../hooks/useFixedBudget'
import { useNotificationEngine, useCryptoExemptionAlerts } from '../../hooks/useNotificationEngine'
import { useAssets } from '../../hooks/useAssets'
import { useCredits } from '../../hooks/useCredits'
import { useEmergencyFund } from '../../hooks/useEmergencyFund'
import { useSubscription } from '../../hooks/useSubscription'
import { useBudgetTargets } from '../../hooks/useBudgetTargets'
import { useAuthStore } from '../../stores/authStore'
import HomeHeader from '../../components/home/HomeHeader'
import QuickAddFab from '../../components/budget/QuickAddFab'
import QuickstartChecklist from '../../components/quickstart/QuickstartChecklist'
import type { DmAsset, DmCredit, DmProfile } from '../../types/database'
import { computeProjection, RATE_BY_INVESTOR_TYPE, YEARS_BY_HORIZON, GOAL_PHRASE, INFLATION_RATE } from '../../lib/projection'
import { useTranslation } from 'react-i18next'

const REAL_TODAY = new Date()
const REAL_MONTH = REAL_TODAY.getMonth() + 1
const REAL_YEAR  = REAL_TODAY.getFullYear()

type AssetWithLiveDebt = DmAsset & { effectiveDebt: number; linkedCredit?: DmCredit }

const CARD = {
  backgroundColor: colors.surface,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: colors.line,
  flex: 1,
  padding: 16,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.05,
  shadowRadius: 3,
  elevation: 2,
} as const

function MiniCard({ label, value, sub, icon, color, onPress }: {
  label: string; value: string; sub?: string; icon: string; color: string; onPress: () => void
}) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={CARD}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
        <View style={{ width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: color + '1a' }}>
          <Ionicons name={icon as any} size={14} color={color} />
        </View>
        <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' }} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {sub && <Text style={{ color: colors.subtle, fontSize: 10, marginTop: 5 }}>{sub}</Text>}
    </TouchableOpacity>
  )
}

function DashboardError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <View className="items-center justify-center mt-20 px-6">
      <Ionicons name="cloud-offline-outline" size={48} color={colors.subtle} />
      <Text className="text-ink text-base font-semibold mt-4 text-center">
        {t('dashboard.noConnection')}
      </Text>
      <Text className="text-muted text-sm mt-1 text-center">
        {t('dashboard.checkConnection')}
      </Text>
      <TouchableOpacity
        onPress={onRetry}
        className="bg-accent rounded-xl px-5 py-3 mt-5 flex-row items-center gap-2"
      >
        <Ionicons name="refresh" size={16} color={colors.onBrand} />
        <Text className="text-on-brand font-semibold text-sm">{t('common.retry')}</Text>
      </TouchableOpacity>
    </View>
  )
}

function KpiCard({ label, value, sub, valueColor }: { label: string; value: string; sub?: string; valueColor?: string }) {
  return (
    <View className="bg-surface rounded-2xl p-4 flex-1">
      <Text className="text-muted text-xs mb-1">{label}</Text>
      <Text className="text-xl font-bold" style={{ color: valueColor ?? colors.ink }}>{value}</Text>
      {sub ? <Text className="text-muted text-xs mt-1">{sub}</Text> : null}
    </View>
  )
}

function EmergencyCard({ atual, despesaMensal }: { atual: number; despesaMensal: number }) {
  const fmt         = useFmt()
  const { t }       = useTranslation()
  const safeDespesa = despesaMensal > 50 ? despesaMensal : 1000
  const alvo        = safeDespesa * 6
  const progress    = alvo > 0 ? Math.min(atual / alvo, 1) : 0
  const faltam      = Math.max(0, alvo - atual)
  const isOk        = progress >= 1
  const barColor    = isOk ? colors.accent : colors.wants

  return (
    <View style={{ ...CARD, overflow: 'hidden' }}>
      {/* Cabeçalho idêntico ao MiniCard */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
        <View style={{ width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }}>
          <Ionicons name="shield-checkmark-outline" size={14} color={colors.accent} />
        </View>
        <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' }}>
          {t('dashboard.emergencyCard')}
        </Text>
      </View>

      {/* Valor — mesma tipografia que MiniCard */}
      <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 }} numberOfLines={1} adjustsFontSizeToFit>
        {fmt(atual)}
      </Text>

      {/* Linhas secundárias discretas */}
      <Text style={{ color: colors.subtle, fontSize: 10, marginTop: 4 }}>
        {isOk ? t('dashboard.goalReached') : t('dashboard.remaining', { amount: fmt(faltam) })}
      </Text>
      <Text style={{ color: colors.subtle, fontSize: 10, marginTop: 1 }}>
        {t('dashboard.targetLabel', { amount: fmt(alvo) })}
      </Text>

      {/* Barra em fluxo normal — sem position absolute */}
      <View style={{ width: '100%', height: 4, backgroundColor: colors.surfaceMuted, borderRadius: 2, marginTop: 10, flexDirection: 'row', overflow: 'hidden' }}>
        {progress > 0 && <View style={{ flex: progress,     backgroundColor: barColor, borderRadius: 2 }} />}
        {progress < 1 && <View style={{ flex: 1 - progress                                             }} />}
      </View>
    </View>
  )
}

type RuleKind = 'needs' | 'wants' | 'savings'

// Cartão branco do Início (tema 1.9.0).
const HOME_CARD = {
  backgroundColor: colors.surface,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: colors.line,
  padding: 20,
  marginBottom: 14,
} as const

function RuleRow({ kind, label, pct, ideal, amt, fmt, spent }: {
  kind: RuleKind
  label: string
  pct: number
  ideal: number
  amt: number
  fmt: (n: number) => string
  // Só no Lazer: a parte já gasta e a parte por atribuir. A cor julga apenas o
  // gasto — antes, 341 € por atribuir pintavam a barra de vermelho como se
  // fossem gasto em lazer acima da meta.
  spent?: { pct: number; amt: number; unallocatedAmt: number }
}) {
  const { t } = useTranslation()
  const pctFmt = usePct()
  const judgedPct = spent ? spent.pct : pct
  // Chave estável e não o rótulo: comparar com 'Poupança' pintava a Poupança
  // acima da meta a vermelho com a app em inglês ou espanhol.
  const over = kind !== 'savings' && judgedPct > ideal
  const filled = Math.min(Math.max(spent ? spent.pct : pct, 0), 1)
  const unallocated = spent ? Math.min(Math.max(pct - spent.pct, 0), 1 - filled) : 0
  // O texto mostra o que a barra desenha. Num mês deficitário a sobra é negativa e
  // `pct`/`amt` (desejos + sobra) ficavam abaixo do que foi gasto, enquanto a
  // barra mostrava o gasto inteiro.
  const shownPct = spent ? spent.pct + Math.max(pct - spent.pct, 0) : pct
  const barColor = over ? colors.danger
    : kind === 'needs' ? colors.expense
    : kind === 'savings' ? colors.accent
    : colors.subtle
  const target = pctFmt(ideal, 0)
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ fontSize: 14, color: colors.ink }}>{label}</Text>
        <Text style={{ fontSize: 14 }}>
          <Text style={{ fontWeight: '600', color: over ? colors.danger : colors.ink }}>{pctFmt(shownPct)}</Text>
          <Text style={{ color: colors.muted }}>{' · '}{t('dashboard.ruleTarget', { pct: target })}</Text>
        </Text>
      </View>
      <View style={{ height: 12, justifyContent: 'center' }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden', flexDirection: 'row' }}>
          <View style={{ height: '100%', width: `${filled * 100}%`, backgroundColor: barColor }} />
          {unallocated > 0 && (
            <View style={{ height: '100%', width: `${unallocated * 100}%`, backgroundColor: colors.neutralBar }} />
          )}
        </View>
        {/* Marcador da meta, na mesma escala da barra (100% = rendimento). */}
        <View
          accessibilityLabel={t('dashboard.ruleTarget', { pct: target })}
          style={{ position: 'absolute', left: `${Math.min(ideal, 1) * 100}%`, top: 0, bottom: 0,
                   width: 2, marginLeft: -1, borderRadius: 1, backgroundColor: colors.marker }}
        />
      </View>
      {spent && (
        <Text style={{ fontSize: 12, color: colors.muted }}>
          {t('dashboard.wantsBreakdown', { spent: fmt(spent.amt), unallocated: fmt(spent.unallocatedAmt) })}
        </Text>
      )}
    </View>
  )
}

type AssetRowProps = {
  asset: AssetWithLiveDebt
  editMode: boolean
  isEditing: boolean
  credits: DmCredit[]
  canLinkCreditToAsset: boolean
  onStartEdit: (id: string) => void
  onSaveEdit: (id: string, name: string, value: number, debt: number) => void
  onCancelEdit: () => void
  onLinkCredit: (assetId: string, creditId: string | null) => void
  fmt: (n: number) => string
}

function AssetRow({
  asset, editMode, isEditing, credits, canLinkCreditToAsset,
  onStartEdit, onSaveEdit, onCancelEdit, onLinkCredit, fmt,
}: AssetRowProps) {
  const { t } = useTranslation()
  const [localName, setLocalName] = useState(asset.name)
  const [localValue, setLocalValue] = useState(String(asset.value))
  const [localDebt, setLocalDebt] = useState(String(asset.debt))
  const isLinked = !!asset.linkedCredit

  // Só repõe o texto local quando entra em modo de edição — nunca enquanto
  // o utilizador escreve, para um refetch em segundo plano não apagar o que está a escrever.
  useEffect(() => {
    if (isEditing) {
      setLocalName(asset.name)
      setLocalValue(String(asset.value))
      setLocalDebt(String(asset.debt))
    }
  }, [isEditing])

  if (isEditing) {
    return (
      <View className="py-3 border-b border-line">
        <TextInput
          className="bg-surface-muted rounded-lg px-3 py-2 text-sm mb-2 border border-line"
          style={{ color: colors.ink }}
          value={localName}
          onChangeText={setLocalName}
          placeholder="Nome"
          placeholderTextColor={colors.subtle}
          autoFocus
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
        />
        <View className="flex-row gap-2 mb-2">
          <TextInput
            className="bg-surface-muted rounded-lg px-3 py-2 text-sm flex-1 border border-line"
            style={{ color: colors.ink, minWidth: 0 }}
            value={localValue}
            onChangeText={setLocalValue}
            keyboardType="decimal-pad"
            placeholder="Valor de mercado"
            placeholderTextColor={colors.subtle}
            autoCorrect={false}
            autoComplete="off"
            importantForAutofill="no"
          />
          {isLinked ? (
            <View className="flex-1 bg-surface-muted rounded-lg px-3 py-2 border border-line justify-center">
              <Text className="text-muted text-xs" numberOfLines={1}>{t('dashboard.debtAutomatic')}</Text>
            </View>
          ) : (
            <TextInput
              className="bg-surface-muted rounded-lg px-3 py-2 text-sm flex-1 border border-line"
              style={{ color: colors.ink, minWidth: 0 }}
              value={localDebt}
              onChangeText={setLocalDebt}
              keyboardType="decimal-pad"
              placeholder="Dívida"
              placeholderTextColor={colors.subtle}
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
            />
          )}
          <TouchableOpacity
            className="bg-accent rounded-lg px-4 items-center justify-center"
            onPress={() => {
              const val = parseFloat(localValue.replace(',', '.'))
              const debt = parseFloat(localDebt.replace(',', '.'))
              if (!isNaN(val) && val >= 0) {
                onSaveEdit(asset.id, localName.trim() || asset.name, val, isNaN(debt) ? 0 : debt)
              }
            }}
          >
            <Ionicons name="checkmark" size={18} color={colors.onBrand} />
          </TouchableOpacity>
          <TouchableOpacity
            className="bg-surface-muted rounded-lg px-3 items-center justify-center"
            onPress={onCancelEdit}
          >
            <Ionicons name="close" size={18} color={colors.muted} />
          </TouchableOpacity>
        </View>

        {isLinked ? (
          <View className="flex-row items-center gap-1.5 bg-accent-soft/40 rounded-lg px-2.5 py-1.5 self-start">
            <Ionicons name="link" size={12} color={colors.accent} />
            <Text className="text-accent text-xs">{t('dashboard.linkedTo', { name: asset.linkedCredit!.name })}</Text>
            <TouchableOpacity onPress={() => onLinkCredit(asset.id, null)} hitSlop={8} className="ml-1">
              <Ionicons name="close-circle" size={14} color={colors.accent} />
            </TouchableOpacity>
          </View>
        ) : credits.length > 0 ? (
          <View className="flex-row flex-wrap gap-1.5">
            {credits.map((c) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => {
                  if (!canLinkCreditToAsset) {
                    Alert.alert(
                      t('dashboard.proFeature'),
                      t('dashboard.proFeatureDesc')
                    )
                    return
                  }
                  onLinkCredit(asset.id, c.id)
                }}
                className="flex-row items-center gap-1 border border-dashed border-line rounded-lg px-2 py-1"
                style={{ opacity: canLinkCreditToAsset ? 1 : 0.5 }}
              >
                <Ionicons name={canLinkCreditToAsset ? 'link-outline' : 'lock-closed-outline'} size={12} color={colors.subtle} />
                <Text className="text-muted text-xs">{t('dashboard.linkTo', { name: c.name })}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </View>
    )
  }

  return (
    <View className="flex-row justify-between items-center py-3 border-b border-line">
      <View className="flex-1 mr-2">
        <Text className="text-ink-soft text-sm">{asset.name}</Text>
        {isLinked && (
          <View className="flex-row items-center gap-1 mt-0.5">
            <Ionicons name="link" size={10} color={colors.muted} />
            <Text className="text-subtle text-xs">{asset.linkedCredit!.name}</Text>
          </View>
        )}
      </View>
      <View className="flex-row items-center gap-3">
        <Text className="text-ink text-sm font-semibold">{fmt(asset.value - asset.effectiveDebt)}</Text>
        {editMode && (
          <TouchableOpacity
            onPress={() => onStartEdit(asset.id)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="pencil-outline" size={17} color={colors.subtle} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  )
}

const INVESTOR_TYPE_KEYS: Record<string, string> = {
  CONSERVATIVE: 'investorTypes.conservative',
  MODERATE:     'investorTypes.moderate',
  AGGRESSIVE:   'investorTypes.aggressive',
  SPECULATIVE:  'investorTypes.speculative',
}
const GOAL_EMOJI: Record<string, string> = {
  RETIREMENT: '🏖️', WEALTH: '💎', INCOME: '💰',
  EDUCATION:  '🎓', EMERGENCY: '🛡️', OTHER: '✨',
}

function ProjectionCard({ startingCapital, profile }: { startingCapital: number; profile: DmProfile | null }) {
  const fmt    = useFmt()
  const pctFmt = usePct()
  const { t }  = useTranslation()
  const rate  = profile?.investor_type ? RATE_BY_INVESTOR_TYPE[profile.investor_type] ?? null : null
  const years = profile?.time_horizon  ? YEARS_BY_HORIZON[profile.time_horizon]       ?? null : null
  const pmt   = profile?.monthly_invest ?? null

  // ── Estado vazio ──────────────────────────────────────────────────────────
  if (rate === null || years === null || pmt === null) {
    return (
      <View style={{ ...HOME_CARD, gap: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{t('dashboard.projection')}</Text>
        <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>
          {t('dashboard.projectionEmpty')}
        </Text>
        <TouchableOpacity
          onPress={() => router.push('/definicoes')}
          activeOpacity={0.8}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
                   backgroundColor: colors.accentSoft, borderRadius: 10,
                   paddingHorizontal: 12, paddingVertical: 8 }}
        >
          <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600' }}>{t('dashboard.completeProfile')}</Text>
          <Ionicons name="arrow-forward" size={13} color={colors.accent} />
        </TouchableOpacity>
      </View>
    )
  }

  // ── Cálculo ───────────────────────────────────────────────────────────────
  const result = computeProjection({ startingCapital, monthlyInvest: pmt, annualRate: rate, years })
  // O nome do perfil explica de onde vem a taxa: cada perfil tem a sua.
  const investorLabel = t(INVESTOR_TYPE_KEYS[profile!.investor_type!] ?? 'investorTypes.moderate')

  return (
    <View style={{ ...HOME_CARD, gap: 12 }}>
      <View style={{ gap: 2 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>
          {t('dashboard.projectionTitle', { years })}
        </Text>
        <Text style={{ fontSize: 12, color: colors.muted }}>
          {t('dashboard.projectionMeta', { profile: investorLabel, rate: pctFmt(rate, 0) })}
        </Text>
      </View>
      {/* Número principal em euros de hoje: é o que fica na cabeça, e o nominal a
          30 anos faz parecer muito o que a inflação come pelo caminho. */}
      <Text style={{ color: colors.ink, fontSize: 32, fontWeight: '700', letterSpacing: -0.6 }} numberOfLines={1} adjustsFontSizeToFit>
        {fmt(result.realFinalValue)}
      </Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, backgroundColor: colors.canvas, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 2 }}>
          <Text style={{ fontSize: 12, color: colors.muted }}>{t('dashboard.totalInvested')}</Text>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink }}>{fmt(result.realTotalInvested)}</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: colors.canvas, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 2 }}>
          <Text style={{ fontSize: 12, color: colors.muted }}>{t('dashboard.interestEarned')}</Text>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.accent }}>{fmt(result.realInterestGained)}</Text>
        </View>
      </View>
      <Text style={{ fontSize: 12, color: colors.muted, lineHeight: 17 }}>
        {t('dashboard.nominalValue', { value: fmt(result.finalValue), rate: pctFmt(INFLATION_RATE, 0) })}{' '}
        {t('dashboard.estimateNote')}
      </Text>
    </View>
  )
}

export default function DashboardScreen() {
  const profile = useAuthStore((s) => s.profile)
  const session = useAuthStore((s) => s.session)
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch } = useDashboard(REAL_MONTH, REAL_YEAR)
  const { data: fixedBudget, upsertIncome } = useFixedBudget()

  const { update: updateAsset, linkCredit } = useAssets()
  const { data: credits = [] } = useCredits()
  const { upsert: upsertEmergencyFund } = useEmergencyFund()
  const { canLinkCreditToAsset } = useSubscription()
  const targets = useBudgetTargets()
  const { data: buckets } = useSavingBuckets()

  useCryptoExemptionAlerts(session)
  useNotificationEngine({
    availableBalance: data?.availableBalance,
    budgetRule:       data?.budgetRule ?? null,
    lazerPct:         data?.lazerPct ?? 0,
    targets,
    session,
  })

  // Upsert passivo — guarda o net worth do mês corrente sempre que os dados carregam
  useEffect(() => {
    if (!data?.netWorth || !session) return
    const now = new Date()
    supabase
      .from('dm_net_worth_snapshots')
      .upsert(
        {
          user_id:   session.user.id,
          year:      now.getFullYear(),
          month:     now.getMonth() + 1,
          net_worth: data.netWorth,
        },
        { onConflict: 'user_id,year,month' },
      )
      // O supabase-js não rejeita em erros da BD: devolve { error }. Sem esta
      // verificação, uma falha a gravar o mês deixava um buraco na série em silêncio.
      .then(({ error }) => {
        if (error) { console.error('snapshot do património falhou', error); return }
        qc.invalidateQueries({ queryKey: ['net_worth_history'] })
      })
  }, [data?.netWorth])

  const [assetsEditMode, setAssetsEditMode] = useState(false)
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null)
  const [detailsExpanded, setDetailsExpanded] = useState(false)
  const [bensAtivosVisible, setBensAtivosVisible] = useState(false)
  const [editingEmergencyFund, setEditingEmergencyFund] = useState(false)
  const [emergencyFundInput, setEmergencyFundInput] = useState('')
  const [editingIncome, setEditingIncome] = useState(false)
  const [incomeInput, setIncomeInput] = useState('')

  async function handleSaveAsset(id: string, name: string, value: number, debt: number) {
    await updateAsset.mutateAsync({ id, name, value, debt })
    setEditingAssetId(null)
  }

  function handleLinkCredit(assetId: string, creditId: string | null) {
    linkCredit.mutate({ id: assetId, creditId })
  }

  function startEditEmergencyFund() {
    setEmergencyFundInput(String(data?.emergencyFund ?? 0))
    setEditingEmergencyFund(true)
  }

  async function saveEmergencyFund() {
    const val = parseFloat(emergencyFundInput.replace(',', '.'))
    if (!isNaN(val) && val >= 0) await upsertEmergencyFund.mutateAsync(val)
    setEditingEmergencyFund(false)
  }

  function startEditIncome() {
    setIncomeInput(String(fixedBudget?.income ?? 0))
    setEditingIncome(true)
  }

  async function saveIncome() {
    const val = parseFloat(incomeInput.replace(',', '.'))
    if (!isNaN(val) && val >= 0) await upsertIncome.mutateAsync(val)
    setEditingIncome(false)
  }

  useFocusEffect(
    useCallback(() => {
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    }, [qc])
  )

  const fmt    = useFmt()
  const pctFmt = usePct()
  const { t }  = useTranslation()
  const lazerAmt = data?.lazerAmt ?? 0
  const lazerPct = data?.lazerPct ?? 0
  const grossAssetsValue = (data?.assets ?? []).reduce((s, a) => s + a.value, 0)

  // Objetivo mais próximo de concluir (maior progresso entre os que não estão
  // concluídos). Sem objetivos por concluir, o cartão não aparece.
  const goal = (buckets ?? [])
    .filter((b) => !b.is_completed && b.target_amount > 0 && b.current_amount < b.target_amount)
    .sort((a, b) => b.current_amount / b.target_amount - a.current_amount / a.target_amount)[0]

  // "Este mês": como se divide o rendimento (despesas, poupança, livre).
  const income    = fixedBudget?.income ?? 0
  const expenses  = fixedBudget?.expenses ?? 0
  const savings   = fixedBudget?.savings ?? 0
  const available = fixedBudget?.available ?? 0
  const share = (v: number) => (income > 0 ? Math.min(Math.max(v / income, 0), 1) : 0)

  // Regra: fora das metas se as necessidades ou o lazer gasto passam a meta, ou
  // se a poupança fica abaixo dela.
  const rule = data?.budgetRule
  const offTargets = !!rule && (
    rule.needs_pct > targets.needs || rule.wants_pct > targets.wants || rule.savings_pct < targets.savings
  )

  const netTiles: { key: string; label: string; value: string; negative?: boolean; onPress: () => void }[] = [
    { key: 'portfolio', label: t('dashboard.tilePortfolio'), value: fmt(data?.portfolioValue ?? 0), onPress: () => router.push('/(tabs)/investimentos') },
    { key: 'assets', label: t('dashboard.tileAssets'), value: fmt(grossAssetsValue), onPress: () => setBensAtivosVisible(true) },
    {
      key: 'emergency', label: t('dashboard.emergencyFund'), value: fmt(data?.emergencyFund ?? 0),
      // Com um produto de poupança marcado como fundo, o valor editável deixa de
      // contar: editá-lo aqui não mudaria nada, por isso leva à Poupança.
      onPress: data?.emergencyFromProduct ? () => router.push('/(tabs)/investimentos') : startEditEmergencyFund,
    },
    { key: 'credits', label: t('dashboard.tileCredits'), value: withMinus(data?.totalCreditDebt ?? 0, fmt), negative: true, onPress: () => router.push('/(tabs)/creditos') },
  ]
  // Poupança: só com produtos registados (os marcados como fundo estão no mosaico do fundo).
  if ((data?.savingsTotal ?? 0) > 0) {
    netTiles.splice(3, 0, { key: 'savings', label: t('savingsProducts.segmentSavings'), value: fmt(data?.savingsTotal ?? 0), onPress: () => router.push('/(tabs)/investimentos') })
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        // Espaço no fim para o botão "+" não tapar o último cartão.
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 140 }}
      >
        <View style={{ marginBottom: 14 }}>
          <HomeHeader />
        </View>

        <QuickstartChecklist />

        {isLoading ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 80 }} />
        ) : isError ? (
          <DashboardError onRetry={() => refetch()} />
        ) : (
          <>
            {/* ── Património líquido: o número principal. Os mosaicos somam o total. ── */}
            <View style={{ backgroundColor: colors.brand, borderRadius: 24, paddingVertical: 22, paddingHorizontal: 20, gap: 18, marginBottom: 14 }}>
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 13, color: colors.onBrandSoft, fontWeight: '500' }}>{t('dashboard.netWorth')}</Text>
                <Text style={{ fontSize: 40, fontWeight: '700', color: colors.onBrand, letterSpacing: -1 }} numberOfLines={1} adjustsFontSizeToFit>
                  {fmt(data?.netWorth ?? 0)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {netTiles.map((tile) => (
                  <TouchableOpacity
                    key={tile.key}
                    onPress={tile.onPress}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: colors.brandTile, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, gap: 2 }}
                  >
                    <Text style={{ fontSize: 12, color: colors.onBrandMuted }} numberOfLines={1}>{tile.label}</Text>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: tile.negative ? colors.onBrandNegative : colors.onBrand }} numberOfLines={1} adjustsFontSizeToFit>
                      {tile.value}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Edição do fundo de emergência (aberta pelo mosaico). */}
            {editingEmergencyFund && (
              <View style={{ ...HOME_CARD, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 }}>
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.accent} />
                <TextInput
                  style={{ flex: 1, minWidth: 0, color: colors.ink, fontSize: 15, backgroundColor: colors.surfaceMuted, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}
                  value={emergencyFundInput}
                  onChangeText={setEmergencyFundInput}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={colors.subtle}
                  accessibilityLabel={t('dashboard.emergencyFund')}
                  autoFocus
                  autoCorrect={false}
                  autoComplete="off"
                  importantForAutofill="no"
                  onSubmitEditing={saveEmergencyFund}
                />
                <TouchableOpacity onPress={saveEmergencyFund} accessibilityLabel={t('common.save')} style={{ backgroundColor: colors.accent, borderRadius: 10, padding: 9 }}>
                  <Ionicons name="checkmark" size={16} color={colors.onBrand} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setEditingEmergencyFund(false)} accessibilityLabel={t('common.cancel')} style={{ backgroundColor: colors.surfaceMuted, borderRadius: 10, padding: 9 }}>
                  <Ionicons name="close" size={16} color={colors.muted} />
                </TouchableOpacity>
              </View>
            )}

            {/* ── Este mês: rendimento, quanto fica livre e como se divide. Mesmos
                números do Orçamento (useFixedBudget). ── */}
            <View style={{ ...HOME_CARD, gap: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{t('dashboard.thisMonth')}</Text>
                {editingIncome ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                    <TextInput
                      style={{ color: colors.ink, fontSize: 14, borderBottomWidth: 1, borderColor: colors.accent, minWidth: 90, paddingVertical: 2 }}
                      value={incomeInput}
                      onChangeText={setIncomeInput}
                      keyboardType="decimal-pad"
                      accessibilityLabel={t('budget.netIncome')}
                      autoFocus
                      autoCorrect={false}
                      autoComplete="off"
                      importantForAutofill="no"
                      onSubmitEditing={saveIncome}
                    />
                    <TouchableOpacity onPress={saveIncome} hitSlop={8} accessibilityLabel={t('common.save')}>
                      <Ionicons name="checkmark" size={18} color={colors.accent} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity onPress={startEditIncome} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}>
                    <Text style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
                      {t('dashboard.incomeShort', { amount: fmt(income) })}
                    </Text>
                    <Ionicons name="pencil-outline" size={13} color={colors.accent} />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity onPress={() => router.push('/(tabs)/orcamento')} activeOpacity={0.8} style={{ gap: 2 }}>
                <Text style={{ fontSize: 32, fontWeight: '700', letterSpacing: -0.6, color: available < 0 ? colors.danger : colors.ink }} numberOfLines={1} adjustsFontSizeToFit>
                  {fmt(available)}
                </Text>
                <Text style={{ fontSize: 13, color: colors.inkSoft }}>{t('dashboard.freeToSpend')}</Text>
              </TouchableOpacity>

              {income > 0 && (
                <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2, backgroundColor: colors.track }}>
                  {share(expenses) > 0 && <View style={{ width: `${share(expenses) * 100}%`, backgroundColor: colors.expense }} />}
                  {share(savings) > 0 && <View style={{ width: `${share(savings) * 100}%`, backgroundColor: colors.accent }} />}
                  {share(available) > 0 && <View style={{ flex: 1, backgroundColor: colors.neutralBar }} />}
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[
                  { key: 'exp', label: t('dashboard.expensesLabel'), value: expenses, dot: colors.expense },
                  { key: 'sav', label: t('dashboard.savingsLabel'), value: savings, dot: colors.accent },
                  { key: 'free', label: t('dashboard.free'), value: available, dot: colors.neutralBar },
                ].map((it) => (
                  <View key={it.key} style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: it.dot }} />
                      <Text style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>{it.label}</Text>
                    </View>
                    <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink }} numberOfLines={1} adjustsFontSizeToFit>{fmt(it.value)}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* ── Regra Necessidades/Lazer/Poupança ── */}
            {rule && (
              <View style={{ ...HOME_CARD, gap: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>
                    {t('dashboard.ruleLabel', { n: Math.round(targets.needs * 100), w: Math.round(targets.wants * 100), s: Math.round(targets.savings * 100) })}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '500', color: offTargets ? colors.danger : colors.accent }}>
                    {offTargets ? t('dashboard.offTargets') : t('dashboard.withinTargets')}
                  </Text>
                </View>
                <RuleRow kind="needs" label={t('dashboard.needsLabel')} pct={rule.needs_pct} ideal={targets.needs} amt={rule.needs_amt} fmt={fmt} />
                <RuleRow
                  kind="wants" label={t('dashboard.leisureLabel')} pct={lazerPct} ideal={targets.wants} amt={lazerAmt} fmt={fmt}
                  spent={{ pct: rule.wants_pct, amt: rule.wants_amt, unallocatedAmt: Math.max(data!.freeCash, 0) }}
                />
                <RuleRow kind="savings" label={t('dashboard.savingsLabel')} pct={rule.savings_pct} ideal={targets.savings} amt={rule.savings_amt} fmt={fmt} />
              </View>
            )}

            {/* ── Objetivo mais próximo de concluir ── */}
            {goal && (
              <TouchableOpacity onPress={() => router.push('/(tabs)/orcamento')} activeOpacity={0.8} style={{ ...HOME_CARD, gap: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink, flexShrink: 1 }} numberOfLines={1}>
                    {t('dashboard.goalTitle', { name: goal.name })}
                  </Text>
                  <Text style={{ fontSize: 13, color: colors.muted }}>{pctFmt(goal.current_amount / goal.target_amount, 0)}</Text>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden' }}>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.accent, width: `${Math.min(goal.current_amount / goal.target_amount, 1) * 100}%` }} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ fontSize: 14 }}>
                    <Text style={{ fontWeight: '600', color: colors.ink }}>{fmt(goal.current_amount)}</Text>
                    <Text style={{ color: colors.muted }}>{' '}{t('dashboard.goalOf', { target: fmt(goal.target_amount) })}</Text>
                  </Text>
                  <Text style={{ fontSize: 14, color: colors.muted }}>
                    {t('dashboard.goalRemaining', { amount: fmt(goal.target_amount - goal.current_amount) })}
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Projeção de Longo Prazo. Só o que está de facto investido: carro e
                casa a render durante 30 anos inflacionavam o número grande. */}
            <ProjectionCard startingCapital={(data?.portfolioValue ?? 0) + (data?.emergencyFund ?? 0)} profile={profile} />
          </>
        )}
      </ScrollView>

      {/* ── Modal Bens Ativos ─────────────────────────────────────── */}
      <Modal
        visible={bensAtivosVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => { setBensAtivosVisible(false); setAssetsEditMode(false); setEditingAssetId(null) }}
      >
        <SafeAreaView className="flex-1 bg-canvas">
          <View className="flex-row items-center justify-between px-4 py-4 border-b border-line">
            <View>
              <Text className="text-ink text-base font-bold">Bens Ativos</Text>
              <Text className="text-muted text-xs mt-0.5">Carro, Casa, …</Text>
            </View>
            <View className="flex-row items-center gap-3">
              <TouchableOpacity
                onPress={() => { setAssetsEditMode(!assetsEditMode); setEditingAssetId(null) }}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Ionicons
                  name={assetsEditMode ? 'checkmark-done-outline' : 'create-outline'}
                  size={20}
                  color={assetsEditMode ? colors.accent : colors.subtle}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => { setBensAtivosVisible(false); setAssetsEditMode(false); setEditingAssetId(null) }}
                className="w-8 h-8 rounded-full bg-surface-muted items-center justify-center"
              >
                <Ionicons name="close" size={18} color={colors.muted} />
              </TouchableOpacity>
            </View>
          </View>

          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <ScrollView className="flex-1 px-4" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View className="mt-4 mb-2 flex-row items-center gap-2 bg-surface border border-line rounded-xl px-3 py-2.5">
                <Ionicons name="information-circle-outline" size={15} color={colors.muted} />
                <Text className="text-muted text-xs flex-1">
                  Os bens permanecem no Património Líquido mesmo após o crédito associado ser liquidado.
                </Text>
              </View>

              {(data?.assets ?? []).length === 0 ? (
                <View className="items-center py-20">
                  <Ionicons name="home-outline" size={44} color={colors.subtle} />
                  <Text className="text-muted text-sm mt-3 font-medium">Sem bens registados</Text>
                  <Text className="text-subtle text-xs mt-1">Adiciona bens em Definições</Text>
                </View>
              ) : (
                (data?.assets ?? []).map((asset) => (
                  <AssetRow
                    key={asset.id}
                    asset={asset}
                    editMode={assetsEditMode}
                    isEditing={editingAssetId === asset.id}
                    credits={credits}
                    canLinkCreditToAsset={canLinkCreditToAsset}
                    onStartEdit={setEditingAssetId}
                    onSaveEdit={handleSaveAsset}
                    onCancelEdit={() => setEditingAssetId(null)}
                    onLinkCredit={handleLinkCredit}
                    fmt={fmt}
                  />
                ))
              )}
              <View className="h-10" />
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      <QuickAddFab />
    </SafeAreaView>
  )
}
