import Header, { HeaderAction } from '../../components/ui/Header'
import { colors } from '../../lib/theme'
import { useState } from 'react'
import { ScrollView, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useCommissions } from '../../hooks/useCommissions'
import { confirmDestructive } from '../../lib/confirmDialog'
import NovaComissaoModal from '../../components/commissions/NovaComissaoModal'
import CommissionsCalendar from '../../components/commissions/CommissionsCalendar'
import type { DmCommission } from '../../types/database'
import { formatCurrency } from '../../lib/currencies'

type Status = DmCommission['status']

const fmt = (n: number) => formatCurrency(n, 'EUR', 2)
const fmtDate = (s: string | null) =>
  s ? new Date(s).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' }) : '—'
const fmtTime = (s: string) => s.slice(0, 5) // "HH:mm:ss" -> "HH:mm"

// ─── Config dos 3 blocos principais ─────────────────────────────────────────
const BLOCOS = [
  {
    status:    'PENDING' as Status,
    label:     'Pendentes',
    sublabel:  'Serviços efetuados, aguardam validação',
    icon:      'time-outline' as const,
    color:     colors.warning,
    textColor: colors.ink,
    bgColor:   colors.warningSoft,
    borderColor: colors.line,
    nextLabel: 'Validar →',
    nextStatus: 'TO_PAY' as Status,
  },
  {
    status:    'TO_PAY' as Status,
    label:     'Por Pagar',
    sublabel:  'Validadas, aguardam transferência',
    icon:      'card-outline' as const,
    color:     colors.wants,
    textColor: colors.wants,
    bgColor:   colors.wantsSoft,
    borderColor: colors.line,
    nextLabel: 'Marcar paga ✓',
    nextStatus: 'PAID' as Status,
  },
  {
    status:    'PAID' as Status,
    label:     'Pagas',
    sublabel:  'Dinheiro recebido',
    icon:      'checkmark-circle-outline' as const,
    color:     colors.accent,
    textColor: colors.accent,
    bgColor:   colors.accentSoft,
    borderColor: colors.line,
    nextLabel:  null,
    nextStatus: null,
  },
] as const

function CommissionCard({
  c,
  bloco,
  onAdvance,
  onRevert,
  onEdit,
  onDelete,
  isUpdating,
  isDeleting,
}: {
  c: DmCommission
  bloco: (typeof BLOCOS)[number]
  onAdvance: (id: string, nextStatus: Status) => void
  onRevert:  (id: string) => void
  onEdit:    (c: DmCommission) => void
  onDelete:  (id: string, description: string) => void
  isUpdating: boolean
  isDeleting: boolean
}) {
  const isOverdue = c.expected_at && new Date(c.expected_at) < new Date() && c.status !== 'PAID'

  return (
    <View
      className="rounded-xl p-3 mb-2"
      style={{ backgroundColor: bloco.bgColor, borderWidth: 1, borderColor: bloco.borderColor }}
    >
      <View className="flex-row justify-between items-start">
        <View className="flex-1 mr-2">
          <Text className="font-semibold text-sm" style={{ color: colors.ink }} numberOfLines={1}>
            {c.description}
          </Text>
          {c.client && (
            <Text className="text-xs mt-0.5" style={{ color: colors.muted }}>{c.client}</Text>
          )}
          <View className="flex-row items-center gap-2 mt-1 flex-wrap">
            <Text className="text-xs" style={{ color: colors.muted }}>
              {fmtDate(c.earned_at)}
            </Text>
            {c.service_date && (
              <Text className="text-xs" style={{ color: colors.muted }}>
                · Serviço {fmtDate(c.service_date)}{c.scheduled_time ? ` · ${fmtTime(c.scheduled_time)}` : ''}
              </Text>
            )}
            {c.expected_at && (
              <Text className="text-xs" style={{ color: isOverdue ? colors.dangerText : colors.muted }}>
                {isOverdue ? '⚠ Atrasada' : `Prevista ${fmtDate(c.expected_at)}`}
              </Text>
            )}
          </View>
        </View>
        <View className="items-end gap-1.5">
          <Text className="font-bold text-base" style={{ color: bloco.textColor }}>
            {fmt(c.amount)}
          </Text>
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => onEdit(c)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="pencil-outline" size={17} color={colors.muted} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onDelete(c.id, c.description)}
              disabled={isDeleting}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
            >
              {isDeleting
                ? <ActivityIndicator size="small" color={colors.dangerText} />
                : <Ionicons name="trash-outline" size={17} color={colors.dangerText} />
              }
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Acções */}
      {(bloco.nextStatus || c.status !== 'PENDING') && (
        <View className="flex-row gap-2 mt-2.5">
          {/* Reverter (só em TO_PAY) */}
          {c.status === 'TO_PAY' && (
            <TouchableOpacity
              onPress={() => onRevert(c.id)}
              disabled={isUpdating}
              className="flex-row items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line"
              style={{ backgroundColor: colors.surfaceMuted }}
            >
              <Ionicons name="arrow-undo-outline" size={12} color={colors.muted} />
              <Text className="text-xs" style={{ color: colors.muted }}>Reverter</Text>
            </TouchableOpacity>
          )}
          {/* Avançar */}
          {bloco.nextStatus && (
            <TouchableOpacity
              onPress={() => onAdvance(c.id, bloco.nextStatus!)}
              disabled={isUpdating}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg py-1.5"
              style={{ backgroundColor: bloco.color + '22', borderWidth: 1, borderColor: bloco.color + '44' }}
            >
              {isUpdating
                ? <ActivityIndicator size="small" color={bloco.color} />
                : <>
                    <Ionicons name="arrow-forward-outline" size={12} color={bloco.textColor} />
                    <Text className="text-xs font-semibold" style={{ color: bloco.textColor }}>
                      {bloco.nextLabel}
                    </Text>
                  </>
              }
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  )
}

function BlocoNotas({
  bloco,
  commissions,
  onAdvance,
  onRevert,
  onEdit,
  onDelete,
  isUpdating,
  deletingId,
  initialCollapsed = false,
}: {
  bloco: (typeof BLOCOS)[number]
  commissions: DmCommission[]
  onAdvance: (id: string, s: Status) => void
  onRevert:  (id: string) => void
  onEdit:    (c: DmCommission) => void
  onDelete:  (id: string, description: string) => void
  isUpdating: boolean
  deletingId: string | null
  initialCollapsed?: boolean
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed)
  const total = commissions.reduce((s, c) => s + c.amount, 0)

  return (
    <View className="mb-4 rounded-2xl overflow-hidden" style={{ borderWidth: 1.5, borderColor: bloco.borderColor }}>
      {/* Cabeçalho do bloco */}
      <TouchableOpacity
        onPress={() => setCollapsed((p) => !p)}
        className="flex-row items-center justify-between px-4 py-3"
        style={{ backgroundColor: bloco.bgColor }}
        activeOpacity={0.8}
      >
        <View className="flex-row items-center gap-2.5">
          <View
            className="w-8 h-8 rounded-full items-center justify-center"
            style={{ backgroundColor: bloco.color + '20' }}
          >
            <Ionicons name={bloco.icon} size={16} color={bloco.color} />
          </View>
          <View>
            <Text className="font-bold text-sm" style={{ color: bloco.textColor }}>{bloco.label}</Text>
            <Text className="text-xs" style={{ color: colors.muted }}>{bloco.sublabel}</Text>
          </View>
        </View>
        <View className="items-end">
          <Text className="font-bold text-base" style={{ color: bloco.textColor }}>{fmt(total)}</Text>
          <View className="flex-row items-center gap-1">
            <Text className="text-xs" style={{ color: colors.muted }}>{commissions.length} item(s)</Text>
            <Ionicons name={collapsed ? 'chevron-down' : 'chevron-up'} size={12} color={colors.muted} />
          </View>
        </View>
      </TouchableOpacity>

      {/* Items */}
      {!collapsed && (
        <View className="px-3 pt-2 pb-3" style={{ backgroundColor: colors.surface }}>
          {commissions.length === 0 ? (
            <View className="py-6 items-center">
              <Text className="text-xs" style={{ color: colors.muted }}>Nenhuma comissão neste estado</Text>
            </View>
          ) : (
            commissions.map((c) => (
              <CommissionCard
                key={c.id}
                c={c}
                bloco={bloco}
                onAdvance={onAdvance}
                onRevert={onRevert}
                onEdit={onEdit}
                onDelete={onDelete}
                isUpdating={isUpdating}
                isDeleting={deletingId === c.id}
              />
            ))
          )}
        </View>
      )}
    </View>
  )
}

export default function ComissoesScreen() {
  const { t } = useTranslation()
  const { data, isLoading, updateStatus, remove, totals } = useCommissions()
  const [showModal, setShowModal] = useState(false)
  const [editingCommission, setEditingCommission] = useState<DmCommission | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  function advance(id: string, status: Status) {
    updateStatus.mutate({
      id,
      status,
      ...(status === 'PAID' ? { paidAt: new Date().toISOString() } : {}),
    })
  }

  function revert(id: string) {
    updateStatus.mutate({ id, status: 'PENDING' })
  }

  function startEdit(c: DmCommission) {
    setEditingCommission(c)
    setShowModal(true)
  }

  function closeModal() {
    setShowModal(false)
    setEditingCommission(null)
  }

  function handleDelete(id: string, description: string) {
    confirmDestructive(
      'Eliminar comissão',
      `Tens a certeza que queres eliminar "${description}"?`,
      'Eliminar',
      () => {
        setDeletingId(id)
        remove.mutate(id, { onSettled: () => setDeletingId(null) })
      }
    )
  }

  const all = data ?? []
  const dayFiltered = selectedDay
    ? all.filter((c) => c.earned_at.slice(0, 10) === selectedDay || c.paid_at?.slice(0, 10) === selectedDay)
    : all
  const pending = dayFiltered.filter((c) => c.status === 'PENDING')
  const toPay   = dayFiltered.filter((c) => c.status === 'TO_PAY')
  const paid    = dayFiltered.filter((c) => c.status === 'PAID')

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Header title={t('navigation.commissions')} showBack rightElement={<HeaderAction label="Nova" onPress={() => setShowModal(true)} />} />
      <NovaComissaoModal visible={showModal} onClose={closeModal} editing={editingCommission} />

      <ScrollView className="flex-1 px-4" showsVerticalScrollIndicator={false}>

        <View className="h-3" />

        {/* Totalizadores rápidos */}
        <View className="flex-row gap-2 mb-5">
          <View className="flex-1 bg-surface border border-line rounded-2xl p-3 items-center">
            <Text className="text-muted text-xs mb-0.5">Pagas</Text>
            <Text className="font-bold text-base" style={{ color: colors.accent }}>{fmt(totals.paid)}</Text>
          </View>
          <View className="flex-1 bg-surface border border-line rounded-2xl p-3 items-center">
            <Text className="text-muted text-xs mb-0.5">Por Pagar</Text>
            <Text className="font-bold text-base" style={{ color: colors.wants }}>{fmt(totals.toPay)}</Text>
          </View>
          <View className="flex-1 bg-surface border border-line rounded-2xl p-3 items-center">
            <Text className="text-muted text-xs mb-0.5">Pendentes</Text>
            <Text className="font-bold text-base" style={{ color: colors.ink }}>{fmt(totals.pending)}</Text>
          </View>
        </View>

        {/* Calendário mensal de produtividade */}
        <CommissionsCalendar commissions={all} selectedDay={selectedDay} onSelectDay={setSelectedDay} />

        {/* Chip de filtro por dia */}
        {selectedDay && (
          <TouchableOpacity
            onPress={() => setSelectedDay(null)}
            className="flex-row items-center gap-2 self-start bg-accent-soft rounded-full px-3 py-1.5 mb-4"
          >
            <Text className="text-accent text-xs font-medium">
              A mostrar: {new Date(selectedDay).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}
            </Text>
            <Ionicons name="close-circle" size={14} color={colors.accent} />
          </TouchableOpacity>
        )}

        {isLoading ? (
          <ActivityIndicator color={colors.accent} className="mt-10" />
        ) : (
          <>
            <BlocoNotas
              bloco={BLOCOS[0]}
              commissions={pending}
              onAdvance={advance}
              onRevert={revert}
              onEdit={startEdit}
              onDelete={handleDelete}
              isUpdating={updateStatus.isPending}
              deletingId={deletingId}
            />
            <BlocoNotas
              bloco={BLOCOS[1]}
              commissions={toPay}
              onAdvance={advance}
              onRevert={revert}
              onEdit={startEdit}
              onDelete={handleDelete}
              isUpdating={updateStatus.isPending}
              deletingId={deletingId}
            />
            <BlocoNotas
              bloco={BLOCOS[2]}
              commissions={paid}
              onAdvance={advance}
              onRevert={revert}
              onEdit={startEdit}
              onDelete={handleDelete}
              isUpdating={updateStatus.isPending}
              deletingId={deletingId}
              initialCollapsed
            />
          </>
        )}

        <View className="h-24" />
      </ScrollView>

    </SafeAreaView>
  )
}
