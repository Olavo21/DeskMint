import { useState } from 'react'
import {
  Modal, View, Text, TextInput, TouchableOpacity,
  ScrollView, ActivityIndicator, Platform, Pressable,
  KeyboardAvoidingView,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import DateTimePicker from '../ui/CrossDateTimePicker'
import { Ionicons } from '@expo/vector-icons'
import { useExpenses } from '../../hooks/useExpenses'
import { useExpenseCategories } from '../../hooks/useExpenseCategories'
import { useCredits } from '../../hooks/useCredits'
import type { DmCredit, DmExpenseCategory } from '../../types/database'
import ThemedSwitch from '../ui/ThemedSwitch'
import { colors } from '../../lib/theme'

interface Props {
  visible: boolean
  onClose: () => void
  month: number
  year: number
}

const TYPE_COLORS = {
  NEEDS:   { bg: colors.surface, border: colors.expense, text: colors.expense, label: 'Necessidade' },
  WANTS:   { bg: colors.wantsSoft, border: colors.wants, text: colors.wants, label: 'Desejo' },
  SAVINGS: { bg: colors.accentSoft, border: colors.accent, text: colors.accent, label: 'Poupança' },
}

const CREDIT_KIND_LABEL: Record<string, string> = {
  VEHICLE: 'Veículo',
  HOUSING: 'Habitação',
}

const getToday = () => new Date()

function fmt(d: Date) {
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

export default function NovaDespesaModal({ visible, onClose, month, year }: Props) {
  const { create } = useExpenses(month, year)
  const { data: categories = [], isLoading: loadingCats } = useExpenseCategories()
  const { data: credits = [] } = useCredits()

  const [categoryId, setCategoryId]       = useState<string | null>(null)
  const [description, setDescription]     = useState('')
  const [amount, setAmount]               = useState('')
  const [isFixed, setIsFixed]             = useState(true)
  const [diaVencimento, setDiaVencimento] = useState(1)
  const [paidAt, setPaidAt]               = useState<Date | null>(getToday)
  const [showPicker, setShowPicker]       = useState(false)
  const [showCreditPicker, setShowCreditPicker] = useState(false)
  const [errors, setErrors]               = useState<Record<string, string>>({})

  const selectedCat = categories.find((c) => c.id === categoryId) as DmExpenseCategory | undefined

  function importCredit(credit: DmCredit) {
    setDescription(credit.name)
    setAmount(credit.monthly_payment.toFixed(2).replace('.', ','))
    setShowCreditPicker(false)
    setErrors((e) => ({ ...e, description: '', amount: '' }))
  }

  function validate() {
    const e: Record<string, string> = {}
    if (!categoryId)                       e.category = 'Selecciona uma categoria'
    if (!description.trim())               e.description = 'Descrição obrigatória'
    const val = Number(amount.replace(',', '.'))
    if (!amount || isNaN(val) || val <= 0) e.amount = 'Valor inválido'
    return e
  }

  async function handleSubmit() {
    const e = validate()
    if (Object.keys(e).length > 0) { setErrors(e); return }
    setErrors({})

    await create.mutateAsync({
      category_id:    categoryId!,
      description:    description.trim(),
      amount:         Number(amount.replace(',', '.')),
      is_fixed:       isFixed,
      dia_vencimento: isFixed ? diaVencimento : null,
      month,
      year,
      paid_at: isFixed ? null : paidAt?.toISOString() ?? null,
    })

    handleClose()
  }

  function handleClose() {
    setCategoryId(null); setDescription(''); setAmount('')
    setIsFixed(true); setDiaVencimento(1)
    setPaidAt(getToday()); setErrors({}); setShowCreditPicker(false)
    onClose()
  }

  const grouped = (['NEEDS', 'WANTS', 'SAVINGS'] as const).map((type) => ({
    type,
    items: categories.filter((c) => c.type === type),
  })).filter((g) => g.items.length > 0)

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView className="flex-1 bg-canvas">

        {/* Header */}
        <View className="flex-row items-center justify-between px-4 py-4 border-b border-line">
          <TouchableOpacity onPress={handleClose}>
            <Text className="text-ink-soft text-base">Cancelar</Text>
          </TouchableOpacity>
          <Text className="text-ink text-base font-semibold">Nova Despesa</Text>
          <TouchableOpacity onPress={handleSubmit} disabled={create.isPending}>
            {create.isPending
              ? <ActivityIndicator color={colors.accent} size="small" />
              : <Text className="text-accent text-base font-semibold">Guardar</Text>
            }
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
        <ScrollView className="flex-1 px-4 pt-5" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          {/* Selector de categoria */}
          <Text className="text-ink-soft text-xs mb-2 ml-1">Categoria *</Text>
          {errors.category && (
            <Text className="text-danger-text text-xs mb-2 ml-1">{errors.category}</Text>
          )}

          {loadingCats ? (
            <ActivityIndicator color={colors.accent} className="my-4" />
          ) : (
            grouped.map(({ type, items }) => {
              const cfg = TYPE_COLORS[type]
              return (
                <View key={type} className="mb-3">
                  <Text className="text-ink-soft text-xs mb-2 uppercase tracking-wider">{cfg.label}s</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {items.map((cat) => {
                      const selected = categoryId === cat.id
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          onPress={() => { setCategoryId(cat.id); setErrors((e) => ({ ...e, category: '' })) }}
                          className="flex-row items-center gap-1.5 rounded-xl px-3 py-2 border"
                          style={{
                            backgroundColor: selected ? cfg.bg : colors.surface,
                            borderColor: selected ? cfg.border : colors.neutralBar,
                          }}
                        >
                          {cat.icon ? <Text>{cat.icon}</Text> : null}
                          <Text style={{ color: selected ? cfg.text : colors.inkSoft }} className="text-sm font-medium">
                            {cat.name}
                          </Text>
                        </TouchableOpacity>
                      )
                    })}
                  </View>
                </View>
              )
            })
          )}

          <View className="h-px bg-surface-muted my-4" />

          {/* Importar de Crédito */}
          {credits.length > 0 && (
            <View className="mb-4">
              <TouchableOpacity
                onPress={() => setShowCreditPicker((v) => !v)}
                className="flex-row items-center gap-2 self-start"
              >
                <Ionicons
                  name={showCreditPicker ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={colors.accent}
                />
                <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '500' }}>
                  Importar de Crédito
                </Text>
              </TouchableOpacity>

              {showCreditPicker && (
                <View
                  className="mt-2 rounded-xl border border-line overflow-hidden"
                  style={{ backgroundColor: colors.surfaceMuted }}
                >
                  {credits.map((credit, idx) => (
                    <TouchableOpacity
                      key={credit.id}
                      onPress={() => importCredit(credit)}
                      className="flex-row items-center justify-between px-4 py-3"
                      style={{
                        borderTopWidth: idx === 0 ? 0 : 1,
                        borderTopColor: colors.line,
                      }}
                    >
                      <View className="flex-1 mr-3">
                        <Text className="text-ink text-sm font-medium">{credit.name}</Text>
                        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>
                          {CREDIT_KIND_LABEL[credit.kind] ?? credit.kind}
                        </Text>
                      </View>
                      <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>
                        {credit.monthly_payment.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} €
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Descrição */}
          <View className="mb-4">
            <Text className="text-ink-soft text-xs mb-1.5 ml-1">Descrição *</Text>
            <TextInput
              className="bg-surface rounded-xl px-4 py-3.5 text-base border border-line"
              style={{ color: colors.ink }}
              placeholder="ex: Supermercado Continente"
              placeholderTextColor={colors.subtle}
              value={description}
              onChangeText={setDescription}
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
            />
            {errors.description && <Text className="text-danger-text text-xs mt-1 ml-1">{errors.description}</Text>}
          </View>

          {/* Valor */}
          <View className="mb-4">
            <Text className="text-ink-soft text-xs mb-1.5 ml-1">Valor (€) *</Text>
            <TextInput
              className="bg-surface rounded-xl px-4 py-3.5 text-base border border-line"
              style={{ color: colors.ink }}
              placeholder="0.00"
              placeholderTextColor={colors.subtle}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
            />
            {errors.amount && <Text className="text-danger-text text-xs mt-1 ml-1">{errors.amount}</Text>}
          </View>

          {/* Fixo / Variável — activar fixed implica recurring automaticamente */}
          {selectedCat && selectedCat.type !== 'SAVINGS' && (
            <View className="bg-surface rounded-xl px-4 py-3 mb-4 flex-row items-center justify-between">
              <View className="flex-1 mr-3">
                <Text className="text-ink text-sm font-medium">Despesa fixa mensal</Text>
                <Text className="text-muted text-xs mt-0.5">
                  {isFixed ? 'Permanente — aparece em todos os meses' : 'Pontual / única vez'}
                </Text>
              </View>
              <ThemedSwitch
                value={isFixed}
                onValueChange={setIsFixed}
              />
            </View>
          )}

          {/* Dia de vencimento (só para despesas fixas) */}
          {isFixed && (
            <View className="mb-4">
              <Text className="text-ink-soft text-xs mb-2 ml-1">Dia de vencimento</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0 }}
                contentContainerStyle={{ paddingRight: 4, gap: 6 }}
              >
                {DAYS.map((d) => {
                  const selected = diaVencimento === d
                  return (
                    <TouchableOpacity
                      key={d}
                      onPress={() => setDiaVencimento(d)}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: selected ? colors.accent : colors.surfaceMuted,
                        borderWidth: 1,
                        borderColor: selected ? colors.accent : colors.line,
                      }}
                    >
                      <Text style={{
                        color: selected ? colors.onBrand : colors.muted,
                        fontSize: 13,
                        fontWeight: selected ? '700' : '400',
                      }}>
                        {d}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
              <Text style={{ color: colors.inkSoft, fontSize: 11, marginTop: 6, marginLeft: 4 }}>
                Dia {diaVencimento} de cada mês
              </Text>
            </View>
          )}

          {/* Data de pagamento (só para despesas variáveis) */}
          {!isFixed && <View className="mb-4">
            <Text className="text-ink-soft text-xs mb-1.5 ml-1">Pago a</Text>
            <View className="flex-row gap-2">
              <Pressable
                className="flex-1 bg-surface rounded-xl px-4 py-3.5 border border-line flex-row items-center justify-between"
                onPress={() => setShowPicker(true)}
              >
                <Text className={paidAt ? 'text-ink text-base' : 'text-muted text-base'}>
                  {paidAt ? fmt(paidAt) : 'Por pagar'}
                </Text>
                <Ionicons name="calendar-outline" size={16} color={colors.inkSoft} />
              </Pressable>
              {paidAt && (
                <TouchableOpacity
                  className="bg-surface rounded-xl px-3 border border-line items-center justify-center"
                  onPress={() => setPaidAt(null)}
                >
                  <Ionicons name="close" size={18} color={colors.muted} />
                </TouchableOpacity>
              )}
            </View>
          </View>}

          {!isFixed && showPicker && (
            <DateTimePicker
              value={paidAt ?? getToday()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, d) => { setShowPicker(Platform.OS === 'ios'); if (d) setPaidAt(d) }}
              maximumDate={getToday()}
              locale="pt-PT"
            />
          )}

          {/* Mês/Ano destino (só para variáveis) */}
          {!isFixed && (
          <View className="bg-surface rounded-xl px-4 py-3 mb-4 flex-row items-center gap-2">
            <Ionicons name="calendar-outline" size={16} color={colors.inkSoft} />
            <Text className="text-muted text-sm">
              A registar em{' '}
              <Text className="font-medium" style={{ color: colors.ink }}>
                {new Date(year, month - 1).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })}
              </Text>
            </Text>
          </View>
          )}

          {create.isError && (
            <View className="bg-danger-soft border border-danger/40 rounded-xl px-4 py-3 mb-4">
              <Text className="text-danger-text text-sm">Erro ao guardar. Tenta novamente.</Text>
            </View>
          )}

          <TouchableOpacity
            className="bg-accent rounded-xl py-4 items-center mb-8"
            onPress={handleSubmit}
            disabled={create.isPending}
          >
            {create.isPending
              ? <ActivityIndicator color={colors.onBrand} />
              : <Text className="text-on-brand font-semibold text-base">Guardar Despesa</Text>
            }
          </TouchableOpacity>

        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  )
}
