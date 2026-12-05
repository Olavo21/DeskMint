import { useState, useEffect } from 'react'
import {
  Modal, View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import DateTimePicker from '../ui/CrossDateTimePicker'
import { useSavingsAccounts, type SavingsPayload } from '../../hooks/useSavingsAccounts'
import { confirmDestructive } from '../../lib/confirmDialog'
import { netRate, parseDateOnly, toDateOnly, SAVINGS_WITHHOLDING_RATE } from '../../lib/savings'
import { formatPct } from '../../utils/format'
import type { DmSavingsAccount, Enums } from '../../types/database'
import ThemedSwitch from '../ui/ThemedSwitch'
import { colors } from '../../lib/theme'

type Kind = Enums<'dm_savings_kind'>
const KINDS: Kind[] = ['term_deposit', 'savings_account', 'savings_certificate', 'other']
const MAX_BALANCE = 99_999_999.99 // numeric(10,2) na tabela

type Props = {
  visible: boolean
  onClose: () => void
  account?: DmSavingsAccount | null
}

const LABEL = 'text-muted text-xs font-semibold uppercase tracking-widest mb-2'
const INPUT = 'bg-surface border border-line rounded-xl px-4 py-3 mb-4'

export default function SavingsAccountModal({ visible, onClose, account }: Props) {
  const { t, i18n } = useTranslation()
  const { create, update, remove } = useSavingsAccounts()
  const isEdit = !!account

  const [kind, setKind]               = useState<Kind>('term_deposit')
  const [name, setName]               = useState('')
  const [institution, setInstitution] = useState('')
  const [balance, setBalance]         = useState('')
  const [rate, setRate]               = useState('')
  const [startDate, setStartDate]     = useState(new Date())
  const [maturity, setMaturity]       = useState<Date | null>(null)
  const [notes, setNotes]             = useState('')
  const [isEmergency, setIsEmergency] = useState(false)
  const [picker, setPicker]           = useState<'start' | 'maturity' | null>(null)
  const [error, setError]             = useState('')

  useEffect(() => {
    if (!visible) return
    setKind(account?.kind ?? 'term_deposit')
    setName(account?.name ?? '')
    setInstitution(account?.institution ?? '')
    setBalance(account ? String(account.balance) : '')
    setRate(account ? String(account.gross_rate) : '')
    setStartDate(account ? parseDateOnly(account.start_date) : new Date())
    setMaturity(account?.maturity_date ? parseDateOnly(account.maturity_date) : null)
    setNotes(account?.notes ?? '')
    setIsEmergency(account?.is_emergency_fund ?? false)
    setPicker(null)
    setError('')
  }, [visible, account])

  const pending = create.isPending || update.isPending || remove.isPending
  const fmtDate = (d: Date) => d.toLocaleDateString(i18n.language)
  const rateNum = parseFloat(rate.replace(',', '.'))

  async function handleSubmit() {
    const amount = parseFloat(balance.replace(',', '.'))
    if (!name.trim()) { setError(t('savingsProducts.errName')); return }
    if (isNaN(amount) || amount < 0 || amount > MAX_BALANCE) { setError(t('savingsProducts.errBalance')); return }
    if (isNaN(rateNum) || rateNum < 0 || rateNum > 100) { setError(t('savingsProducts.errRate')); return }
    if (maturity && toDateOnly(maturity) < toDateOnly(startDate)) { setError(t('savingsProducts.errMaturity')); return }

    const payload: SavingsPayload = {
      kind,
      name: name.trim(),
      institution: institution.trim() || null,
      balance: Math.round(amount * 100) / 100,
      gross_rate: Math.round(rateNum * 1000) / 1000,
      start_date: toDateOnly(startDate),
      maturity_date: maturity ? toDateOnly(maturity) : null,
      notes: notes.trim() || null,
      is_emergency_fund: isEmergency,
    }
    setError('')
    try {
      if (isEdit) await update.mutateAsync({ id: account!.id, payload })
      else await create.mutateAsync(payload)
      onClose()
    } catch (e) {
      // 23505: o índice único parcial só deixa um fundo de emergência por utilizador.
      const code = (e as { code?: string }).code
      setError(t(code === '23505' ? 'savingsProducts.errEmergencyTaken' : 'common.saveError'))
    }
  }

  function handleDelete() {
    if (!account) return
    confirmDestructive(t('savingsProducts.deleteTitle'), t('savingsProducts.deleteBody'), t('common.delete'), async () => {
      try {
        await remove.mutateAsync(account.id)
        onClose()
      } catch {
        setError(t('common.saveError'))
      }
    })
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
        style={{ backgroundColor: colors.scrim }}
      >
        <View className="flex-1" />
        <View className="bg-canvas rounded-t-3xl p-6" style={{ maxHeight: '92%' }}>
          <View className="w-10 h-1 bg-subtle rounded-full self-center mb-5" />

          <View className="flex-row items-center justify-between mb-5">
            <Text className="text-ink text-lg font-bold">
              {t(isEdit ? 'savingsProducts.editTitle' : 'savingsProducts.newTitle')}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text className={LABEL}>{t('savingsProducts.fieldKind')}</Text>
            <View className="flex-row flex-wrap gap-2 mb-4">
              {KINDS.map((k) => {
                const active = k === kind
                return (
                  <TouchableOpacity
                    key={k}
                    onPress={() => setKind(k)}
                    className={`px-3 py-2 rounded-xl border ${active ? 'bg-accent-soft border-accent/40' : 'bg-surface border-line'}`}
                  >
                    <Text className={`text-sm ${active ? 'text-accent font-semibold' : 'text-muted'}`}>
                      {t(`savingsProducts.kind_${k}`)}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>

            <Text className={LABEL}>{t('savingsProducts.fieldName')}</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={80}
              placeholder={t('savingsProducts.namePlaceholder')}
              placeholderTextColor={colors.subtle}
              className={INPUT}
              style={{ color: colors.ink, fontSize: 15 }}
            />

            <Text className={LABEL}>{t('savingsProducts.fieldInstitution')}</Text>
            <TextInput
              value={institution}
              onChangeText={setInstitution}
              maxLength={80}
              placeholder={t('savingsProducts.institutionPlaceholder')}
              placeholderTextColor={colors.subtle}
              className={INPUT}
              style={{ color: colors.ink, fontSize: 15 }}
            />

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text className={LABEL}>{t('savingsProducts.fieldBalance')}</Text>
                <TextInput
                  value={balance}
                  onChangeText={setBalance}
                  maxLength={12}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.subtle}
                  className={INPUT}
                  style={{ color: colors.ink, fontSize: 15 }}
                />
              </View>
              <View className="flex-1">
                <Text className={LABEL} numberOfLines={1}>{t('savingsProducts.fieldGrossRate')}</Text>
                <TextInput
                  value={rate}
                  onChangeText={setRate}
                  maxLength={7}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.subtle}
                  className={INPUT}
                  style={{ color: colors.ink, fontSize: 15 }}
                />
              </View>
            </View>
            {!isNaN(rateNum) && rateNum >= 0 && rateNum <= 100 && (
              <Text className="text-subtle text-xs -mt-2 mb-4">
                {t('savingsProducts.net')}: ≈ {formatPct(netRate(rateNum), i18n.language, 2, 2)}% · {t('savingsProducts.netNote', { pct: formatPct(SAVINGS_WITHHOLDING_RATE * 100, i18n.language) })}
              </Text>
            )}

            <Text className={LABEL}>{t('savingsProducts.fieldStartDate')}</Text>
            <TouchableOpacity
              onPress={() => setPicker('start')}
              className={`${INPUT} flex-row items-center justify-between`}
            >
              <Text style={{ color: colors.ink, fontSize: 15 }}>{fmtDate(startDate)}</Text>
              <Ionicons name="calendar-outline" size={16} color={colors.inkSoft} />
            </TouchableOpacity>

            <Text className={LABEL}>{t('savingsProducts.fieldMaturity')}</Text>
            <TouchableOpacity
              onPress={() => setPicker('maturity')}
              className="bg-surface border border-line rounded-xl px-4 py-3 flex-row items-center justify-between"
              style={{ marginBottom: maturity ? 6 : 16 }}
            >
              <Text style={{ color: maturity ? colors.ink : colors.inkSoft, fontSize: 15 }}>
                {maturity ? fmtDate(maturity) : t('savingsProducts.noMaturity')}
              </Text>
              <Ionicons name="calendar-outline" size={16} color={colors.inkSoft} />
            </TouchableOpacity>
            {maturity && (
              <TouchableOpacity onPress={() => setMaturity(null)} className="mb-4 self-start pl-1">
                <Text className="text-subtle text-xs">{t('savingsProducts.removeMaturity')}</Text>
              </TouchableOpacity>
            )}

            {picker && (
              <DateTimePicker
                value={(picker === 'start' ? startDate : maturity) ?? startDate}
                mode="date"
                display="default"
                minimumDate={picker === 'maturity' ? startDate : undefined}
                onChange={(_event, date) => {
                  if (Platform.OS !== 'ios') setPicker(null)
                  if (!date) return
                  if (picker === 'start') setStartDate(date)
                  else setMaturity(date)
                }}
              />
            )}

            <Text className={LABEL}>{t('savingsProducts.fieldNotes')}</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              maxLength={500}
              multiline
              className={INPUT}
              style={{ color: colors.ink, fontSize: 15, minHeight: 60, textAlignVertical: 'top' }}
            />

            <View className="flex-row items-center justify-between bg-surface border border-line rounded-xl px-4 py-3">
              <Text className="text-ink-soft text-sm font-medium flex-1 mr-3">{t('savingsProducts.fieldEmergency')}</Text>
              <ThemedSwitch value={isEmergency} onValueChange={setIsEmergency} />
            </View>
            <Text className="text-subtle text-xs mt-2 mb-4">{t('savingsProducts.emergencyHint')}</Text>

            {!!error && (
              <View className="bg-danger-soft border border-danger/30 rounded-xl px-4 py-3 mb-4">
                <Text className="text-danger-text text-sm">{error}</Text>
              </View>
            )}

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={pending}
              className="rounded-2xl py-4 items-center bg-accent"
              style={{ opacity: pending ? 0.5 : 1 }}
            >
              <Text style={{ color: colors.onBrand, fontWeight: '700', fontSize: 16 }}>
                {pending ? t('common.loading') : t('common.save')}
              </Text>
            </TouchableOpacity>

            {isEdit && (
              <TouchableOpacity onPress={handleDelete} disabled={pending} className="py-4 items-center">
                <Text className="text-danger-text text-sm font-semibold">{t('common.delete')}</Text>
              </TouchableOpacity>
            )}
            <View className="h-6" />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
