import { useState } from 'react'
import {
  Modal, View, Text, TouchableOpacity, ScrollView,
  TextInput, ActivityIndicator, Pressable, Platform, Alert,
  KeyboardAvoidingView,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import DateTimePicker from '../ui/CrossDateTimePicker'
import { useTranslation } from 'react-i18next'
import { usePortfolioLots, localIsoToday } from '../../hooks/usePortfolioLots'
import type { LotWithIrs } from '../../hooks/usePortfolioLots'
import { lotTaxStatus, type LotTaxStatus } from '../../lib/irsLots'
import { colors } from '../../lib/theme'
import { formatPercent } from '../../utils/format'

interface Props {
  visible: boolean
  onClose: () => void
  assetId: string
  ticker: string
  /** Define a regra de IRS dos lotes (só a cripto tem isenção aos 365 dias). */
  assetType: string | null | undefined
}

function fmtDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

// Selo fiscal do lote. Regras em lib/irsLots.ts: só a cripto fica isenta aos
// 365 dias; ações e ETF nunca mostram "isento".
function IrsBadge({ status }: { status: LotTaxStatus }) {
  const { t, i18n } = useTranslation()
  const pct = (v: number) => formatPercent(v, i18n.language, 0)
  let icon: keyof typeof Ionicons.glyphMap
  let tone: string
  let label: string
  switch (status.kind) {
    case 'crypto_exempt':
      icon = 'shield-checkmark-outline'; tone = colors.accent
      label = t('lots.cryptoExempt'); break
    case 'crypto_pending':
      icon = 'time-outline'; tone = colors.warning
      label = t('lots.cryptoExemptIn', { count: status.daysToExempt }); break
    case 'securities_short':
      icon = 'alert-circle-outline'; tone = colors.warning
      label = t('lots.under365'); break
    case 'securities_standard':
      icon = 'time-outline'; tone = colors.muted
      label = t('lots.exclusionIn', { pct: pct(status.nextPct), count: status.daysToNext }); break
    case 'securities_partial':
      icon = 'trending-down-outline'; tone = colors.accent
      label = t('lots.exclusion', { pct: pct(status.pct) }); break
    default:
      return null
  }
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: 3,
      backgroundColor: tone + '1A', borderRadius: 6,
      paddingHorizontal: 6, paddingVertical: 2,
    }}>
      <Ionicons name={icon} size={11} color={tone} />
      <Text style={{ color: tone, fontSize: 10, fontWeight: '700' }}>{label}</Text>
    </View>
  )
}

// Frase por baixo do selo, quando o selo sozinho não chega.
function IrsNote({ status }: { status: LotTaxStatus }) {
  const { t, i18n } = useTranslation()
  let text: string | null = null
  if (status.kind === 'securities_short') text = t('lots.under365Note')
  else if (status.kind === 'securities_partial' && status.nextPct !== null && status.daysToNext !== null)
    text = t('lots.nextExclusion', { pct: formatPercent(status.nextPct, i18n.language, 0), count: status.daysToNext })
  if (!text) return null
  return <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>{text}</Text>
}

function LotRow({ lot, status, onDelete }: { lot: LotWithIrs; status: LotTaxStatus | null; onDelete: (id: string) => void }) {
  const { t } = useTranslation()
  // Lotes importados não se apagam (a base de dados recusa): ficam fechados.
  const imported = lot.source !== 'manual'
  return (
    <View style={{
      backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line,
      borderRadius: 14, padding: 14, marginBottom: 10,
    }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '700' }}>
              {lot.quantity} unid. @ {lot.unit_price.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} €
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Text style={{ color: colors.muted, fontSize: 11 }}>{fmtDate(lot.purchase_date)}</Text>
            {lot.broker ? (
              <Text style={{ color: colors.subtle, fontSize: 11 }}>· {lot.broker}</Text>
            ) : null}
            {imported ? (
              <Text style={{ color: colors.subtle, fontSize: 11 }}>· {t('lots.imported', { source: lot.source.toUpperCase() })}</Text>
            ) : null}
            {status ? <IrsBadge status={status} /> : null}
          </View>
          {status ? <IrsNote status={status} /> : null}
          {lot.closed_at ? (
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>
              {t('lots.closedOn', { date: fmtDate(lot.closed_at.slice(0, 10)) })}
            </Text>
          ) : null}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }}>
            {lot.totalCost.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} €
          </Text>
          <Text style={{ color: colors.subtle, fontSize: 10 }}>{lot.daysHeld} dias</Text>
          {!imported && (
            <TouchableOpacity
              onPress={() => onDelete(lot.id)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="trash-outline" size={15} color={colors.dangerText} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  )
}

const MAX_QUANTITY   = 1_000_000
const MAX_UNIT_PRICE = 1_000_000
const MAX_BROKER_LEN = 50

const getToday = () => new Date()

function fmtDateLocal(d: Date) {
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function toIsoDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function LotsModal({ visible, onClose, assetId, ticker, assetType }: Props) {
  const { t, i18n } = useTranslation()
  const { data: allLots = [], isLoading, create, remove } = usePortfolioLots(assetId)
  // Abertos contam para o custo e para o resumo fiscal; fechados (saíram do
  // relatório da corretora: venda ou transferência) só se mostram.
  const lots       = allLots.filter((l) => !l.closed_at)
  const closedLots = allLots.filter((l) => l.closed_at)

  const [showForm, setShowForm]       = useState(false)
  const [quantity, setQuantity]       = useState('')
  const [unitPrice, setUnitPrice]     = useState('')
  const [broker, setBroker]           = useState('')
  const [purchaseDate, setPurchaseDate] = useState<Date>(getToday)
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [errors, setErrors]           = useState<Record<string, string>>({})

  function resetForm() {
    setQuantity(''); setUnitPrice(''); setBroker('')
    setPurchaseDate(getToday()); setErrors({})
    setShowDatePicker(false)
  }

  function validate() {
    const e: Record<string, string> = {}
    const qty = Number(quantity.replace(',', '.'))
    const price = Number(unitPrice.replace(',', '.'))
    if (!quantity || isNaN(qty) || qty <= 0) e.quantity = 'Quantidade inválida'
    else if (qty > MAX_QUANTITY)            e.quantity = `Máximo ${MAX_QUANTITY.toLocaleString('pt-PT')}`
    if (!unitPrice || isNaN(price) || price <= 0) e.unitPrice = 'Preço inválido'
    else if (price > MAX_UNIT_PRICE)              e.unitPrice = `Máximo ${MAX_UNIT_PRICE.toLocaleString('pt-PT')}€`
    return e
  }

  async function handleSave() {
    const e = validate()
    if (Object.keys(e).length > 0) { setErrors(e); return }

    await create.mutateAsync({
      asset_id: assetId,
      ticker,
      quantity: Number(quantity.replace(',', '.')),
      unit_price: Number(unitPrice.replace(',', '.')),
      purchase_date: toIsoDate(purchaseDate),
      broker: broker.trim(),
    })

    resetForm()
    setShowForm(false)
  }

  function handleDelete(id: string) {
    Alert.alert('Remover lote', 'Tens a certeza?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover', style: 'destructive',
        onPress: () => remove.mutate(id),
      },
    ])
  }

  const totalInvested = lots.reduce((s, l) => s + l.totalCost, 0)
  const today         = localIsoToday()
  const statusOf      = (l: LotWithIrs) => lotTaxStatus(assetType, l.purchase_date, today)
  // Resumo à direita: cripto conta lotes isentos; ações/ETF contam lotes com
  // exclusão parcial do ganho; outros tipos não têm resumo fiscal.
  const isCrypto      = assetType === 'CRYPTO'
  const isSecurities  = assetType === 'STOCK' || assetType === 'ETF'
  const favourable    = lots.filter((l) => {
    const k = statusOf(l).kind
    return k === 'crypto_exempt' || k === 'securities_partial'
  }).length

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceMuted }}>

        {/* Header */}
        <View style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingHorizontal: 16, paddingVertical: 14,
          borderBottomWidth: 1, borderBottomColor: colors.line,
        }}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={22} color={colors.muted} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>Lotes — {ticker}</Text>
          </View>
          <TouchableOpacity
            onPress={() => { resetForm(); setShowForm((v) => !v) }}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name={showForm ? 'close-circle-outline' : 'add-circle-outline'} size={22} color={colors.accent} />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >

            {/* Resumo */}
            {lots.length > 0 && (
              <View style={{
                backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line,
                borderRadius: 16, padding: 14, marginBottom: 16,
                flexDirection: 'row', justifyContent: 'space-between',
              }}>
                <View>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>Custo total</Text>
                  <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '800' }}>
                    {totalInvested.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} €
                  </Text>
                </View>
                {(isCrypto || isSecurities) && (
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                      {isCrypto ? t('lots.summaryExempt') : t('lots.summaryExclusion')}
                    </Text>
                    <Text style={{ color: colors.accent, fontSize: 18, fontWeight: '800' }}>
                      {favourable}/{lots.length}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Formulário novo lote */}
            {showForm && (
              <View style={{
                backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.accent,
                borderRadius: 16, padding: 16, marginBottom: 16,
              }}>
                <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700', marginBottom: 12 }}>
                  Novo lote
                </Text>

                {/* Quantidade */}
                <View style={{ marginBottom: 12 }}>
                  <Text style={{ color: colors.inkSoft, fontSize: 11, marginBottom: 4 }}>Quantidade *</Text>
                  <TextInput
                    value={quantity}
                    onChangeText={setQuantity}
                    keyboardType="decimal-pad"
                    placeholder="ex: 10"
                    placeholderTextColor={colors.subtle}
                    style={{
                      backgroundColor: colors.surface, borderWidth: 1,
                      borderColor: errors.quantity ? colors.danger : colors.line,
                      borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                      color: colors.ink, fontSize: 14,
                    }}
                    autoCorrect={false}
                    autoComplete="off"
                    importantForAutofill="no"
                  />
                  {errors.quantity && (
                    <Text style={{ color: colors.dangerText, fontSize: 11, marginTop: 3 }}>{errors.quantity}</Text>
                  )}
                </View>

                {/* Preço unitário */}
                <View style={{ marginBottom: 12 }}>
                  <Text style={{ color: colors.inkSoft, fontSize: 11, marginBottom: 4 }}>Preço unitário (€) *</Text>
                  <TextInput
                    value={unitPrice}
                    onChangeText={setUnitPrice}
                    keyboardType="decimal-pad"
                    placeholder="ex: 95,40"
                    placeholderTextColor={colors.subtle}
                    style={{
                      backgroundColor: colors.surface, borderWidth: 1,
                      borderColor: errors.unitPrice ? colors.danger : colors.line,
                      borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                      color: colors.ink, fontSize: 14,
                    }}
                    autoCorrect={false}
                    autoComplete="off"
                    importantForAutofill="no"
                  />
                  {errors.unitPrice && (
                    <Text style={{ color: colors.dangerText, fontSize: 11, marginTop: 3 }}>{errors.unitPrice}</Text>
                  )}
                </View>

                {/* Data de compra */}
                <View style={{ marginBottom: 12 }}>
                  <Text style={{ color: colors.inkSoft, fontSize: 11, marginBottom: 4 }}>Data de compra *</Text>
                  <Pressable
                    onPress={() => setShowDatePicker(true)}
                    style={{
                      backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
                      borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                    }}
                  >
                    <Text style={{ color: colors.ink, fontSize: 14 }}>{fmtDateLocal(purchaseDate)}</Text>
                    <Ionicons name="calendar-outline" size={16} color={colors.inkSoft} />
                  </Pressable>
                  {showDatePicker && (
                    <DateTimePicker
                      value={purchaseDate}
                      mode="date"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      onChange={(_, d) => {
                        setShowDatePicker(Platform.OS === 'ios')
                        if (d) setPurchaseDate(d)
                      }}
                      maximumDate={getToday()}
                      locale="pt-PT"
                    />
                  )}
                </View>

                {/* Corretora */}
                <View style={{ marginBottom: 16 }}>
                  <Text style={{ color: colors.inkSoft, fontSize: 11, marginBottom: 4 }}>Corretora</Text>
                  <TextInput
                    value={broker}
                    onChangeText={setBroker}
                    maxLength={MAX_BROKER_LEN}
                    placeholder="ex: XTB, DEGIRO, Trading212…"
                    placeholderTextColor={colors.subtle}
                    style={{
                      backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
                      borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                      color: colors.ink, fontSize: 14,
                    }}
                    autoCorrect={false}
                    autoComplete="off"
                    importantForAutofill="no"
                  />
                </View>

                {/* Preview custo */}
                {quantity && unitPrice && !isNaN(Number(quantity.replace(',', '.'))) && !isNaN(Number(unitPrice.replace(',', '.'))) && (
                  <View style={{
                    backgroundColor: colors.accentSoft, borderRadius: 8, padding: 10, marginBottom: 12,
                    flexDirection: 'row', justifyContent: 'space-between',
                  }}>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Custo total do lote</Text>
                    <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '700' }}>
                      {(Number(quantity.replace(',', '.')) * Number(unitPrice.replace(',', '.'))).toLocaleString('pt-PT', { minimumFractionDigits: 2 })} €
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={handleSave}
                  disabled={create.isPending}
                  style={{
                    backgroundColor: colors.accent, borderRadius: 10, paddingVertical: 12,
                    alignItems: 'center',
                  }}
                >
                  {create.isPending
                    ? <ActivityIndicator color={colors.onBrand} />
                    : <Text style={{ color: colors.onBrand, fontWeight: '700', fontSize: 14 }}>Guardar lote</Text>
                  }
                </TouchableOpacity>
              </View>
            )}

            {/* Lista de lotes */}
            {isLoading ? (
              <ActivityIndicator color={colors.accent} style={{ marginTop: 32 }} />
            ) : allLots.length === 0 && !showForm ? (
              <View style={{ alignItems: 'center', marginTop: 48 }}>
                <Ionicons name="layers-outline" size={40} color={colors.subtle} />
                <Text style={{ color: colors.muted, fontSize: 14, marginTop: 12, textAlign: 'center' }}>
                  Sem lotes registados.{'\n'}Toca em + para adicionar o primeiro.
                </Text>
              </View>
            ) : (
              <>
                {lots.map((lot) => (
                  <LotRow key={lot.id} lot={lot} status={statusOf(lot)} onDelete={handleDelete} />
                ))}
                {closedLots.length > 0 && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }}>{t('lots.closed')}</Text>
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2, marginBottom: 10 }}>{t('lots.closedNote')}</Text>
                    {closedLots.map((lot) => (
                      <LotRow key={lot.id} lot={lot} status={null} onDelete={handleDelete} />
                    ))}
                  </View>
                )}
              </>
            )}

            {lots.length > 0 && (
              <Text style={{ color: colors.subtle, fontSize: 11, textAlign: 'center', marginTop: 8 }}>
                {t('tax.disclaimer')}
              </Text>
            )}

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  )
}
