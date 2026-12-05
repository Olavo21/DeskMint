import { useState, useEffect } from 'react'
import {
  Modal, View, Text, TextInput, TouchableOpacity,
  ScrollView, ActivityIndicator, Platform, Pressable,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import DateTimePicker from '../ui/CrossDateTimePicker'
import { useCommissions } from '../../hooks/useCommissions'
import { useCommissionTypes } from '../../hooks/useCommissionTypes'
import type { DmCommission } from '../../types/database'
import { colors } from '../../lib/theme'

interface Props {
  visible: boolean
  onClose: () => void
  editing?: DmCommission | null
}

const TODAY = new Date()
const MAX_AMOUNT = 1_000_000
const MAX_DESCRIPTION_LEN = 200
const MAX_CLIENT_LEN = 100
const MAX_NOTES_LEN = 500

function fmt(d: Date) {
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function fmtTime(d: Date) {
  return d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
}

// scheduled_time vem da BD como "HH:mm:ss" — usa a data de hoje só como
// contentor, apenas as horas/minutos importam.
function parseTime(s: string): Date {
  const [h, m] = s.split(':').map(Number)
  const d = new Date()
  d.setHours(h, m, 0, 0)
  return d
}

function timeToDbString(d: Date): string {
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

function Field({ label, children, error }: { label: string; children: React.ReactNode; error?: string }) {
  return (
    <View className="mb-4">
      <Text className="text-muted text-xs mb-1.5 ml-1">{label}</Text>
      {children}
      {error ? <Text className="text-danger-text text-xs mt-1 ml-1">{error}</Text> : null}
    </View>
  )
}

export default function NovaComissaoModal({ visible, onClose, editing = null }: Props) {
  const { create, update } = useCommissions()
  const { data: types = [] } = useCommissionTypes()
  const isEditing = !!editing

  const [typeId, setTypeId]           = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [client, setClient]           = useState('')
  const [amount, setAmount]           = useState('')
  const [notes, setNotes]             = useState('')
  const [earnedAt, setEarnedAt]       = useState(TODAY)
  const [expectedAt, setExpectedAt]   = useState<Date | null>(null)
  const [serviceDate, setServiceDate] = useState(TODAY)
  const [scheduledTime, setScheduledTime] = useState<Date | null>(null)
  const [errors, setErrors]           = useState<Record<string, string>>({})

  // controlo de date pickers (Android abre um dialog, iOS usa inline)
  const [showEarned, setShowEarned]     = useState(false)
  const [showExpected, setShowExpected] = useState(false)
  const [showService, setShowService]   = useState(false)
  const [showTime, setShowTime]         = useState(false)

  // Pré-preenche os campos só quando o modal abre em modo edição —
  // nunca enquanto o utilizador escreve, para um refetch não apagar o que está a escrever.
  useEffect(() => {
    if (visible && editing) {
      setTypeId(editing.type_id ?? null)
      setDescription(editing.description)
      setClient(editing.client ?? '')
      setAmount(String(editing.amount))
      setNotes(editing.notes ?? '')
      setEarnedAt(new Date(editing.earned_at))
      setExpectedAt(editing.expected_at ? new Date(editing.expected_at) : null)
      setServiceDate(editing.service_date ? new Date(editing.service_date) : TODAY)
      setScheduledTime(editing.scheduled_time ? parseTime(editing.scheduled_time) : null)
    }
  }, [visible, editing])

  function validate() {
    const e: Record<string, string> = {}
    if (!description.trim())        e.description = 'Descrição obrigatória'
    const amt = Number(amount.replace(',', '.'))
    if (!amount || isNaN(amt) || amt <= 0)
                                    e.amount = 'Valor inválido'
    else if (amt > MAX_AMOUNT)     e.amount = `Valor máximo ${MAX_AMOUNT.toLocaleString('pt-PT')}€`
    return e
  }

  async function handleSubmit() {
    const e = validate()
    if (Object.keys(e).length > 0) { setErrors(e); return }
    setErrors({})

    if (isEditing) {
      await update.mutateAsync({
        id:          editing!.id,
        description: description.trim(),
        client:      client.trim() || null,
        amount:      Number(amount.replace(',', '.')),
        earnedAt:    earnedAt.toISOString(),
        expectedAt:  expectedAt?.toISOString() ?? null,
        serviceDate: serviceDate.toISOString(),
        scheduledTime: scheduledTime ? timeToDbString(scheduledTime) : null,
        notes:       notes.trim() || null,
        typeId,
      })
    } else {
      await create.mutateAsync({
        description:  description.trim(),
        client:       client.trim() || null,
        amount:       Number(amount.replace(',', '.')),
        status:       'PENDING',
        earned_at:    earnedAt.toISOString(),
        expected_at:  expectedAt?.toISOString() ?? null,
        service_date: serviceDate.toISOString(),
        scheduled_time: scheduledTime ? timeToDbString(scheduledTime) : null,
        notes:        notes.trim() || null,
        type_id:      typeId,
      })
    }
    handleClose()
  }

  function handleClose() {
    setTypeId(null); setDescription(''); setClient(''); setAmount(''); setNotes('')
    setEarnedAt(TODAY); setExpectedAt(null); setServiceDate(TODAY); setScheduledTime(null); setErrors({})
    onClose()
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView className="flex-1 bg-canvas">

        {/* Header */}
        <View className="flex-row items-center justify-between px-4 py-4 border-b border-line">
          <TouchableOpacity onPress={handleClose}>
            <Text className="text-muted text-base">Cancelar</Text>
          </TouchableOpacity>
          <Text className="text-base font-semibold" style={{ color: colors.ink }}>{isEditing ? 'Editar Comissão' : 'Nova Comissão'}</Text>
          <TouchableOpacity onPress={handleSubmit} disabled={create.isPending || update.isPending}>
            {(create.isPending || update.isPending)
              ? <ActivityIndicator color={colors.accent} size="small" />
              : <Text className="text-accent text-base font-semibold">Guardar</Text>
            }
          </TouchableOpacity>
        </View>

        <ScrollView className="flex-1 px-4 pt-6" keyboardShouldPersistTaps="handled">

          {/* Tipo de serviço */}
          {types.length > 0 && (
            <Field label="Tipo de serviço">
              <View className="flex-row flex-wrap gap-2">
                {types.map((t) => {
                  const selected = typeId === t.id
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => setTypeId(selected ? null : t.id)}
                      className="flex-row items-center gap-1.5 rounded-xl px-3 py-2 border"
                      style={{
                        backgroundColor: selected ? colors.accentSoft : colors.surface,
                        borderColor: selected ? colors.accent : colors.neutralBar,
                      }}
                    >
                      {t.icon ? <Text>{t.icon}</Text> : null}
                      <Text style={{ color: selected ? colors.accent : colors.inkSoft }} className="text-sm font-medium">
                        {t.name}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </Field>
          )}

          {/* Descrição */}
          <Field label="Descrição *" error={errors.description}>
            <TextInput
              className="bg-surface rounded-xl px-4 py-3.5 text-base border border-line"
              style={{ color: colors.ink }}
              placeholder="ex: Venda contrato Janeiro"
              placeholderTextColor={colors.subtle}
              value={description}
              onChangeText={setDescription}
              maxLength={MAX_DESCRIPTION_LEN}
            />
          </Field>

          {/* Cliente */}
          <Field label="Cliente / Fonte">
            <TextInput
              className="bg-surface rounded-xl px-4 py-3.5 text-base border border-line"
              style={{ color: colors.ink }}
              placeholder="Nome do cliente (opcional)"
              placeholderTextColor={colors.subtle}
              value={client}
              onChangeText={setClient}
              maxLength={MAX_CLIENT_LEN}
            />
          </Field>

          {/* Valor */}
          <Field label="Valor (€) *" error={errors.amount}>
            <TextInput
              className="bg-surface rounded-xl px-4 py-3.5 text-base border border-line"
              style={{ color: colors.ink }}
              placeholder="0.00"
              placeholderTextColor={colors.subtle}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />
          </Field>

          {/* Data do serviço + hora (opcional) */}
          <View className="flex-row gap-3 mb-4">
            <View className="flex-1">
              <Text className="text-muted text-xs mb-1.5 ml-1">Data do Serviço *</Text>
              <Pressable
                className="bg-surface rounded-xl px-4 py-3.5 border border-line flex-row items-center justify-between"
                onPress={() => setShowService(true)}
              >
                <Text className="text-base" style={{ color: colors.ink }}>{fmt(serviceDate)}</Text>
                <Ionicons name="calendar-outline" size={16} color={colors.muted} />
              </Pressable>
            </View>
            <View className="flex-1">
              <Text className="text-muted text-xs mb-1.5 ml-1">Hora</Text>
              <Pressable
                className="bg-surface rounded-xl px-4 py-3.5 border border-line flex-row items-center justify-between"
                onPress={() => setShowTime(true)}
              >
                <Text
                  className={scheduledTime ? 'text-base' : 'text-muted text-base'}
                  style={scheduledTime ? { color: colors.ink } : undefined}
                >
                  {scheduledTime ? fmtTime(scheduledTime) : 'Opcional'}
                </Text>
                {scheduledTime ? (
                  <TouchableOpacity onPress={() => setScheduledTime(null)} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color={colors.muted} />
                  </TouchableOpacity>
                ) : (
                  <Ionicons name="time-outline" size={16} color={colors.muted} />
                )}
              </Pressable>
            </View>
          </View>

          {/* Datas */}
          <View className="flex-row gap-3 mb-4">
            <View className="flex-1">
              <Text className="text-muted text-xs mb-1.5 ml-1">Data gerada *</Text>
              <Pressable
                className="bg-surface rounded-xl px-4 py-3.5 border border-line flex-row items-center justify-between"
                onPress={() => setShowEarned(true)}
              >
                <Text className="text-base" style={{ color: colors.ink }}>{fmt(earnedAt)}</Text>
                <Ionicons name="calendar-outline" size={16} color={colors.muted} />
              </Pressable>
            </View>
            <View className="flex-1">
              <Text className="text-muted text-xs mb-1.5 ml-1">Pagamento previsto</Text>
              <Pressable
                className="bg-surface rounded-xl px-4 py-3.5 border border-line flex-row items-center justify-between"
                onPress={() => setShowExpected(true)}
              >
                <Text
                  className={expectedAt ? 'text-base' : 'text-muted text-base'}
                  style={expectedAt ? { color: colors.ink } : undefined}
                >
                  {expectedAt ? fmt(expectedAt) : 'Opcional'}
                </Text>
                <Ionicons name="calendar-outline" size={16} color={colors.muted} />
              </Pressable>
            </View>
          </View>

          {/* Date pickers */}
          {showEarned && (
            <DateTimePicker
              value={earnedAt}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, d) => { setShowEarned(Platform.OS === 'ios'); if (d) setEarnedAt(d) }}
              locale="pt-PT"
            />
          )}
          {showExpected && (
            <DateTimePicker
              value={expectedAt ?? TODAY}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, d) => { setShowExpected(Platform.OS === 'ios'); if (d) setExpectedAt(d) }}
              minimumDate={earnedAt}
              locale="pt-PT"
            />
          )}
          {showService && (
            <DateTimePicker
              value={serviceDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, d) => { setShowService(Platform.OS === 'ios'); if (d) setServiceDate(d) }}
              locale="pt-PT"
            />
          )}
          {showTime && (
            <DateTimePicker
              value={scheduledTime ?? TODAY}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, d) => { setShowTime(Platform.OS === 'ios'); if (d) setScheduledTime(d) }}
              locale="pt-PT"
              is24Hour
            />
          )}

          {/* Notas */}
          <Field label="Notas">
            <TextInput
              className="bg-surface rounded-xl px-4 py-3 text-base border border-line"
              placeholder="Observações (opcional)"
              placeholderTextColor={colors.subtle}
              value={notes}
              onChangeText={setNotes}
              maxLength={MAX_NOTES_LEN}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={{ minHeight: 80, color: colors.ink }}
            />
          </Field>

          {/* Erro de submit */}
          {(create.isError || update.isError) && (
            <View className="bg-danger-soft rounded-xl px-4 py-3 mb-4">
              <Text className="text-danger-text text-sm">Erro ao guardar. Tenta novamente.</Text>
            </View>
          )}

          {/* Botão principal (alternativa ao header) */}
          <TouchableOpacity
            className="bg-accent rounded-xl py-4 items-center mt-2 mb-8"
            onPress={handleSubmit}
            disabled={create.isPending || update.isPending}
          >
            {(create.isPending || update.isPending)
              ? <ActivityIndicator color="white" />
              : <Text className="text-white font-semibold text-base">{isEditing ? 'Guardar Alterações' : 'Guardar Comissão'}</Text>
            }
          </TouchableOpacity>

        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}
