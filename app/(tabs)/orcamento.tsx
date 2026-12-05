import Header from '../../components/ui/Header'
import { useState, useEffect, useRef, useCallback } from 'react'
import {
  ScrollView, View, Text, ActivityIndicator,
  TouchableOpacity, TextInput, RefreshControl,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useQueryClient } from '@tanstack/react-query'
import { useExpenses } from '../../hooks/useExpenses'
import type { SourcedExpense } from '../../hooks/useExpenses'
import { useSavingBuckets, type SavingBucket } from '../../hooks/useSavingBuckets'
import NovaDespesaModal from '../../components/budget/NovaDespesaModal'
import NovoBucketModal from '../../components/savings/NovoBucketModal'
import AddAmountModal from '../../components/savings/AddAmountModal'
import BucketCard from '../../components/savings/BucketCard'
import { getExpenseIcon } from '../../lib/expenseIcon'
import { confirmDestructive } from '../../lib/confirmDialog'
import { useFmt, usePct } from '../../utils/format'
import { colors } from '../../lib/theme'
import { useTranslation } from 'react-i18next'

const REAL_TODAY = new Date()
const REAL_MONTH = REAL_TODAY.getMonth() + 1
const REAL_YEAR  = REAL_TODAY.getFullYear()

type ExpenseItem = {
  id: string
  description: string | null
  amount: number
  dm_expense_categories?: { name: string; icon?: string | null; type?: string | null } | null
  linkedCreditName?: string | null
}

// Cartão branco do Orçamento (tema 1.9.0), igual ao do Início.
const CARD = {
  backgroundColor: colors.surface,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: colors.line,
  paddingHorizontal: 16,
  paddingVertical: 14,
  marginBottom: 14,
} as const

type ExpenseRowProps = {
  e: ExpenseItem
  isOpen: boolean
  isLast: boolean
  deletingId: string | null
  onOpen: (id: string) => void
  onSaveEdit: (id: string, description: string, amount: number) => void
  onClose: () => void
  onDelete: (id: string) => void
}

// Tocar na linha abre a edição; o "Apagar" está lá dentro, com confirmação.
// Nada de caixotes do lixo nas linhas: o ecrã parecia um alerta e era fácil
// apagar sem querer.
function ExpenseRow({ e, isOpen, isLast, deletingId, onOpen, onSaveEdit, onClose, onDelete }: ExpenseRowProps) {
  const fmt   = useFmt()
  const { t } = useTranslation()
  const [localDesc, setLocalDesc] = useState(e.description ?? '')
  const [localAmt, setLocalAmt] = useState(String(e.amount))

  // Só repõe o texto local quando a linha abre — nunca enquanto o utilizador
  // escreve, para um refetch em segundo plano não apagar o que está a escrever.
  useEffect(() => {
    if (isOpen) {
      setLocalDesc(e.description ?? '')
      setLocalAmt(String(e.amount))
    }
  }, [isOpen])

  const isCreditLinked = !!e.linkedCreditName
  const isPendingDelete = deletingId === e.id
  const { icon, color } = getExpenseIcon(e.description ?? '', e.dm_expense_categories)
  const divider = isLast ? null : { borderBottomWidth: 1, borderBottomColor: colors.line }

  function askDelete() {
    confirmDestructive(
      t('budget.deleteExpense'),
      t('budget.deleteExpenseConfirm', { name: e.description }),
      t('common.delete'),
      () => onDelete(e.id),
    )
  }

  function save() {
    const val = parseFloat(localAmt.replace(',', '.'))
    if (!isNaN(val) && val > 0) onSaveEdit(e.id, localDesc.trim() || (e.description ?? ''), val)
  }

  return (
    <View style={divider}>
      <TouchableOpacity
        onPress={() => (isOpen ? onClose() : onOpen(e.id))}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}
      >
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color + '1A', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={18} color={color} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 14, color: colors.ink }} numberOfLines={1}>{e.description ?? ''}</Text>
          {isCreditLinked ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
              <Ionicons name="link" size={11} color={colors.muted} />
              <Text style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>{t('budget.linkedToCredit', { name: e.linkedCreditName })}</Text>
            </View>
          ) : e.dm_expense_categories ? (
            <Text style={{ fontSize: 12, color: colors.muted, marginTop: 1 }} numberOfLines={1}>{e.dm_expense_categories.name}</Text>
          ) : null}
        </View>
        {isPendingDelete
          ? <ActivityIndicator size="small" color={colors.danger} />
          : <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>{fmt(e.amount)}</Text>}
        <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={14} color={colors.subtle} />
      </TouchableOpacity>

      {isOpen && (
        <View style={{ paddingBottom: 14, gap: 10 }}>
          {isCreditLinked ? (
            // O valor vem do crédito ligado; muda-se no ecrã Créditos.
            <Text style={{ fontSize: 13, color: colors.muted }}>{t('budget.linkedAmountNote')}</Text>
          ) : (
            <>
              <TextInput
                style={{ color: colors.ink, fontSize: 14, backgroundColor: colors.surfaceMuted, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }}
                value={localDesc}
                onChangeText={setLocalDesc}
                placeholder={t('budget.descriptionPlaceholder')}
                placeholderTextColor={colors.subtle}
                accessibilityLabel={t('budget.descriptionPlaceholder')}
                autoCorrect={false}
                autoComplete="off"
                importantForAutofill="no"
              />
              <TextInput
                style={{ color: colors.ink, fontSize: 14, backgroundColor: colors.surfaceMuted, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }}
                value={localAmt}
                onChangeText={setLocalAmt}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={colors.subtle}
                accessibilityLabel={t('budget.amountLabel')}
                autoCorrect={false}
                autoComplete="off"
                importantForAutofill="no"
                onSubmitEditing={save}
              />
            </>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity
              onPress={askDelete}
              disabled={isPendingDelete}
              accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 10 }}
            >
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
              <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600' }}>{t('common.delete')}</Text>
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <TouchableOpacity onPress={onClose} accessibilityRole="button" style={{ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.surfaceMuted }}>
              <Text style={{ color: colors.inkSoft, fontSize: 13, fontWeight: '600' }}>{isCreditLinked ? t('common.close') : t('common.cancel')}</Text>
            </TouchableOpacity>
            {!isCreditLinked && (
              <TouchableOpacity onPress={save} accessibilityRole="button" style={{ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.accent }}>
                <Text style={{ color: colors.onBrand, fontSize: 13, fontWeight: '600' }}>{t('common.save')}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    </View>
  )
}

export default function OrcamentoScreen() {
  const fmt    = useFmt()
  const pctFmt = usePct()
  const { t }  = useTranslation()
  const qc = useQueryClient()
  const { data, isLoading, isFetching, update, remove } = useExpenses(REAL_MONTH, REAL_YEAR)

  // Ref estável para o remove.mutate — evita closures stale no Alert callback
  const removeRef = useRef(remove.mutate)
  useEffect(() => { removeRef.current = remove.mutate }, [remove.mutate])

  // Ref estável para a lista de despesas — usada no handleDelete para determinar a source
  const allExpensesRef = useRef<SourcedExpense[]>([])
  useEffect(() => { allExpensesRef.current = data?.expenses ?? [] }, [data])

  const buckets = useSavingBuckets()

  const [showModal, setShowModal]         = useState(false)
  const [showBucketModal, setShowBucketModal] = useState(false)
  const [selectedBucket, setSelectedBucket]   = useState<SavingBucket | null>(null)
  const [editingBucket, setEditingBucket]     = useState<SavingBucket | null>(null)
  const [openId, setOpenId]               = useState<string | null>(null)
  const [deletingId, setDeletingId]       = useState<string | null>(null)

  async function handleSaveEdit(id: string, description: string, amount: number) {
    const source = (data?.expenses ?? []).find((e) => e.id === id)?._source ?? 'expense'
    await update.mutateAsync({ id, description, amount, _source: source })
    setOpenId(null)
  }

  const handleDelete = useCallback((id: string) => {
    setDeletingId(id)
    setOpenId(null)
    const source = allExpensesRef.current.find((e) => e.id === id)?._source ?? 'expense'
    removeRef.current({ id, _source: source }, {
      onSettled: () => setDeletingId(null),
    })
  }, [])

  const fixedCosts   = data?.fixed.filter((e) => e.dm_expense_categories?.type !== 'SAVINGS') ?? []
  const fixedSavings = data?.fixed.filter((e) => e.dm_expense_categories?.type === 'SAVINGS') ?? []
  const totalCosts   = fixedCosts.reduce((s, e) => s + e.amount, 0)
  const totalSav     = fixedSavings.reduce((s, e) => s + e.amount, 0)
  const netIncome    = data?.totalIncome ?? 0

  const renderRows = (list: typeof fixedCosts) => list.map((e, i) => (
    <ExpenseRow
      key={e.id}
      e={e}
      isOpen={openId === e.id}
      isLast={i === list.length - 1}
      deletingId={deletingId}
      onOpen={setOpenId}
      onSaveEdit={handleSaveEdit}
      onClose={() => setOpenId(null)}
      onDelete={handleDelete}
    />
  ))

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Header />
      <NovaDespesaModal visible={showModal} onClose={() => setShowModal(false)} month={REAL_MONTH} year={REAL_YEAR} />
      <NovoBucketModal
        visible={showBucketModal}
        onClose={() => { setShowBucketModal(false); setEditingBucket(null) }}
        onCreate={(payload) => buckets.create.mutate(payload)}
        onUpdate={(id, payload) => buckets.update.mutate({ id, payload })}
        isPending={editingBucket ? buckets.update.isPending : buckets.create.isPending}
        initialBucket={editingBucket}
      />
      <AddAmountModal
        bucket={selectedBucket}
        onClose={() => setSelectedBucket(null)}
        onConfirm={(id, amount) => buckets.addAmount.mutate({ id, amount })}
        isPending={buckets.addAmount.isPending}
      />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => qc.invalidateQueries({ queryKey: ['expenses'] })}
            tintColor={colors.accent}
          />
        }
      >
        {/* Título e nova despesa. O resumo do mês (rendimento, despesas,
            poupança, disponível) está no Início, no cartão "Este mês". */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 18 }}>
          <Text style={{ fontSize: 24, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 }}>{t('budget.title')}</Text>
          <TouchableOpacity
            onPress={() => setShowModal(true)}
            accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 9 }}
          >
            <Ionicons name="add" size={16} color={colors.onBrand} />
            <Text style={{ color: colors.onBrand, fontSize: 13, fontWeight: '600' }}>{t('budget.new')}</Text>
          </TouchableOpacity>
        </View>

        {isLoading ? <ActivityIndicator color={colors.accent} style={{ marginTop: 80 }} /> : (
          <>
            {/* Despesas fixas (NEEDS + WANTS) */}
            {fixedCosts.length > 0 && (
              <View style={CARD}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{t('budget.fixedExpenses')}</Text>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: colors.expense }}>{fmt(totalCosts)}</Text>
                </View>
                {renderRows(fixedCosts)}
              </View>
            )}

            {/* Poupança fixa recorrente */}
            {fixedSavings.length > 0 && (
              <View style={CARD}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{t('budget.savingsInvestment')}</Text>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: colors.accent }}>{fmt(totalSav)}</Text>
                </View>
                {renderRows(fixedSavings)}
                {netIncome > 0 && (
                  <Text style={{ fontSize: 12, color: colors.muted, marginTop: 8 }}>
                    {t('budget.savingsRate', { rate: pctFmt(totalSav / netIncome) })}
                  </Text>
                )}
              </View>
            )}

            {/* Objetivos de Poupança */}
            <View style={{ marginTop: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{t('budget.savingsGoals')}</Text>
                <TouchableOpacity
                  onPress={() => setShowBucketModal(true)}
                  accessibilityRole="button"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}
                >
                  <Ionicons name="add" size={15} color={colors.accent} />
                  <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '600' }}>{t('budget.newGoal')}</Text>
                </TouchableOpacity>
              </View>

              {buckets.isLoading ? (
                <ActivityIndicator color={colors.accent} />
              ) : (buckets.data?.length ?? 0) === 0 ? (
                <View style={{ ...CARD, alignItems: 'center', paddingVertical: 24, borderStyle: 'dashed' }}>
                  <Ionicons name="flag-outline" size={30} color={colors.accent} />
                  <Text style={{ fontSize: 14, fontWeight: '500', color: colors.inkSoft, marginTop: 8 }}>{t('budget.noGoals')}</Text>
                  <Text style={{ fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 4 }}>
                    {t('budget.noGoalsSub')}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowBucketModal(true)}
                    accessibilityRole="button"
                    style={{ marginTop: 16, paddingHorizontal: 20, paddingVertical: 9, borderRadius: 12, backgroundColor: colors.accent }}
                  >
                    <Text style={{ color: colors.onBrand, fontWeight: '600', fontSize: 13 }}>{t('budget.createGoal')}</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                buckets.data!.map((bucket) => (
                  <BucketCard
                    key={bucket.id}
                    bucket={bucket}
                    onAddAmount={(b) => setSelectedBucket(b)}
                    onEdit={(b) => { setEditingBucket(b); setShowBucketModal(true) }}
                    onDelete={(id) => confirmDestructive(
                      t('budget.savingsGoals'),
                      t('budget.deleteGoalConfirm'),
                      t('common.delete'),
                      () => buckets.remove.mutate(id)
                    )}
                  />
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
