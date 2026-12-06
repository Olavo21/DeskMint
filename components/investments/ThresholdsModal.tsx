import { useState } from 'react'
import {
  Modal, View, Text, TouchableOpacity, ScrollView,
  TextInput, Alert, ActivityIndicator,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import {
  useThresholdAlerts, THRESHOLD_COLOR,
  type ThresholdAlert,
} from '../../hooks/useThresholdAlerts'
import type { DmPortfolioAsset } from '../../types/database'
import type { LookThroughEntry } from '../../hooks/useEtfComposition'
import ThemedSwitch from '../ui/ThemedSwitch'
import { colors } from '../../lib/theme'
import { pctPoints } from '../../utils/format'

type Props = {
  visible: boolean
  onClose: () => void
  assets: DmPortfolioAsset[]
  lookThroughEntries?: LookThroughEntry[]
}

type Suggestion = {
  block_name: string
  ticker: string | null
  asset_type: string | null
  use_look_through: boolean
  max_pct: number | null
  min_pct: number | null
  description: string
}

const SUGGESTIONS: Suggestion[] = [
  {
    block_name: 'Nvidia total',
    ticker: 'NVDA', asset_type: null,
    use_look_through: true,
    max_pct: 20, min_pct: null,
    description: 'Exposição real (direto + ETFs) ≤ 20%',
  },
  {
    block_name: 'Cripto',
    ticker: null, asset_type: 'CRYPTO',
    use_look_through: false,
    max_pct: 5, min_pct: null,
    description: 'Total em cripto ≤ 5%',
  },
  {
    block_name: 'Ações satélite',
    ticker: null, asset_type: 'STOCK',
    use_look_through: false,
    max_pct: 30, min_pct: null,
    description: 'Total em ações individuais ≤ 30%',
  },
  {
    block_name: 'ETFs core',
    ticker: null, asset_type: 'ETF',
    use_look_through: false,
    max_pct: null, min_pct: 60,
    description: 'Base ETFs ≥ 60%',
  },
]

const MAX_BLOCK_NAME_LEN = 50
const MAX_TICKER_LEN = 10

const ASSET_TYPE_LABELS: Record<string, string> = {
  ETF: 'ETF', STOCK: 'Ação', CRYPTO: 'Cripto', BOND: 'Obrigação', OTHER: 'Outro',
}
const ASSET_TYPES = ['ETF', 'STOCK', 'CRYPTO', 'BOND', 'OTHER']

const STATUS_LABEL = { ok: 'OK', warning: 'AVISO', breached: 'EXCEDIDO' }
const STATUS_BG    = { ok: colors.accentSoft, warning: colors.warningSoft, breached: colors.dangerSoft }

function ThresholdRow({
  alert,
  onDelete,
}: {
  alert: ThresholdAlert
  onDelete: () => void
}) {
  const color = THRESHOLD_COLOR[alert.status]
  const refPct = alert.max_pct ?? alert.min_pct ?? 100
  const isMin  = alert.max_pct === null && alert.min_pct !== null

  return (
    <View style={{ marginBottom: 10, backgroundColor: colors.surfaceMuted, borderRadius: 14, padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>{alert.block_name}</Text>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
            {alert.ticker
              ? `${alert.use_look_through ? 'Look-through: ' : ''}${alert.ticker}`
              : alert.asset_type ? ASSET_TYPE_LABELS[alert.asset_type] ?? alert.asset_type : '—'}
            {alert.max_pct !== null ? ` · teto ${pctPoints(alert.max_pct, 2, 0)}` : ''}
            {alert.min_pct !== null ? ` · mín ${pctPoints(alert.min_pct, 2, 0)}` : ''}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ backgroundColor: STATUS_BG[alert.status], paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
            <Text style={{ color, fontSize: 10, fontWeight: '700' }}>{STATUS_LABEL[alert.status]}</Text>
          </View>
          <TouchableOpacity onPress={onDelete} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="trash-outline" size={16} color={colors.dangerText} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Progress bar */}
      <View style={{ height: 5, backgroundColor: colors.track, borderRadius: 4, overflow: 'hidden' }}>
        <View
          style={{
            height: 5,
            width: `${Math.min(alert.fillPct * 100, 100)}%`,
            backgroundColor: color,
            borderRadius: 4,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        <Text style={{ color: colors.subtle, fontSize: 10 }}>
          {isMin ? 'Atual' : 'Atual'}: {pctPoints(alert.currentPct, 1)}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 10 }}>
          {isMin ? `mín ${pctPoints(alert.min_pct ?? 0, 2, 0)}` : `teto ${pctPoints(alert.max_pct ?? 0, 2, 0)}`}
        </Text>
      </View>
    </View>
  )
}

export default function ThresholdsModal({ visible, onClose, assets, lookThroughEntries }: Props) {
  const { alerts, isLoading, create, remove } = useThresholdAlerts(assets, lookThroughEntries)

  const [blockName,      setBlockName]      = useState('')
  const [ticker,         setTicker]         = useState('')
  const [assetType,      setAssetType]      = useState('')
  const [maxPct,         setMaxPct]         = useState('')
  const [minPct,         setMinPct]         = useState('')
  const [useLookThrough, setUseLookThrough] = useState(false)
  const [showForm,       setShowForm]       = useState(false)
  const [saving,         setSaving]         = useState(false)

  function resetForm() {
    setBlockName(''); setTicker(''); setAssetType('')
    setMaxPct(''); setMinPct(''); setUseLookThrough(false)
    setShowForm(false)
  }

  async function handleAdd() {
    const name = blockName.trim()
    if (!name) { Alert.alert('Nome obrigatório'); return }
    const parsedMax = maxPct ? parseFloat(maxPct.replace(',', '.')) : null
    const parsedMin = minPct ? parseFloat(minPct.replace(',', '.')) : null
    if (parsedMax === null && parsedMin === null) {
      Alert.alert('Define pelo menos teto máximo ou mínimo'); return
    }
    if (parsedMax !== null && (isNaN(parsedMax) || parsedMax < 0 || parsedMax > 100)) {
      Alert.alert('Teto máximo inválido', 'Tem de estar entre 0 e 100%.'); return
    }
    if (parsedMin !== null && (isNaN(parsedMin) || parsedMin < 0 || parsedMin > 100)) {
      Alert.alert('Mínimo inválido', 'Tem de estar entre 0 e 100%.'); return
    }
    setSaving(true)
    try {
      await create.mutateAsync({
        block_name:      name,
        ticker:          ticker.trim().toUpperCase() || null,
        asset_type:      assetType || null,
        max_pct:         parsedMax,
        min_pct:         parsedMin,
        use_look_through: useLookThrough,
      })
      resetForm()
    } finally {
      setSaving(false)
    }
  }

  async function handleSuggestion(s: Suggestion) {
    const existing = alerts.find((a) => a.block_name === s.block_name)
    if (existing) {
      Alert.alert('Já existe', `O bloco "${s.block_name}" já está configurado.`)
      return
    }
    setSaving(true)
    try {
      await create.mutateAsync({
        block_name:      s.block_name,
        ticker:          s.ticker,
        asset_type:      s.asset_type,
        max_pct:         s.max_pct,
        min_pct:         s.min_pct,
        use_look_through: s.use_look_through,
      })
    } finally {
      setSaving(false)
    }
  }

  function handleDelete(alert: ThresholdAlert) {
    Alert.alert(
      'Remover teto',
      `Remover "${alert.block_name}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Remover', style: 'destructive', onPress: () => remove.mutate(alert.id) },
      ],
    )
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {/* Header */}
        <View style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16,
          borderBottomWidth: 1, borderBottomColor: colors.line,
        }}>
          <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Tetos de Concentração</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={colors.subtle} />
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>

          {/* Existing thresholds */}
          {isLoading ? (
            <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} />
          ) : alerts.length === 0 ? (
            <View style={{
              alignItems: 'center', padding: 24,
              backgroundColor: colors.surfaceMuted, borderRadius: 14, marginBottom: 16,
            }}>
              <Ionicons name="shield-outline" size={32} color={colors.inkSoft} style={{ marginBottom: 8 }} />
              <Text style={{ color: colors.subtle, fontSize: 13, textAlign: 'center' }}>
                Nenhum teto configurado.{'\n'}Adiciona regras ou usa as sugestões abaixo.
              </Text>
            </View>
          ) : (
            alerts.map((alert) => (
              <ThresholdRow key={alert.id} alert={alert} onDelete={() => handleDelete(alert)} />
            ))
          )}

          {/* Suggestions */}
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 0.5, marginBottom: 10, marginTop: 4 }}>
            SUGESTÕES RÁPIDAS
          </Text>
          {SUGGESTIONS.map((s) => {
            const already = alerts.some((a) => a.block_name === s.block_name)
            return (
              <TouchableOpacity
                key={s.block_name}
                onPress={() => handleSuggestion(s)}
                disabled={already || saving}
                style={{
                  flexDirection: 'row', alignItems: 'center',
                  backgroundColor: already ? colors.surfaceMuted : colors.accentSoft,
                  borderRadius: 12, padding: 12, marginBottom: 8,
                  borderWidth: 1, borderColor: already ? colors.line : colors.accent,
                  opacity: already ? 0.5 : 1,
                }}
              >
                <Ionicons
                  name={already ? 'checkmark-circle' : 'add-circle-outline'}
                  size={18} color={already ? colors.accent : colors.accent}
                  style={{ marginRight: 10 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '600' }}>{s.block_name}</Text>
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>{s.description}</Text>
                </View>
              </TouchableOpacity>
            )
          })}

          {/* Add form */}
          <TouchableOpacity
            onPress={() => setShowForm((v) => !v)}
            style={{
              flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
              gap: 6, paddingVertical: 11, borderRadius: 12, marginTop: 8,
              backgroundColor: showForm ? colors.surfaceMuted : colors.accentSoft,
              borderWidth: 1, borderColor: colors.accent,
            }}
          >
            <Ionicons name={showForm ? 'chevron-up' : 'add-outline'} size={16} color={colors.accent} />
            <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600' }}>
              {showForm ? 'Fechar formulário' : 'Novo teto personalizado'}
            </Text>
          </TouchableOpacity>

          {showForm && (
            <View style={{ backgroundColor: colors.surfaceMuted, borderRadius: 14, padding: 14, marginTop: 10, gap: 12 }}>
              <View>
                <Text style={{ color: colors.subtle, fontSize: 11, marginBottom: 5 }}>NOME DO BLOCO</Text>
                <TextInput
                  value={blockName} onChangeText={setBlockName}
                  maxLength={MAX_BLOCK_NAME_LEN}
                  placeholder="ex: Nvidia total"
                  placeholderTextColor={colors.subtle}
                  style={{ backgroundColor: colors.canvas, color: colors.ink, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 }}
                />
              </View>

              <View>
                <Text style={{ color: colors.subtle, fontSize: 11, marginBottom: 5 }}>TICKER (opcional)</Text>
                <TextInput
                  value={ticker} onChangeText={(v) => setTicker(v.toUpperCase().slice(0, MAX_TICKER_LEN))}
                  maxLength={MAX_TICKER_LEN}
                  placeholder="ex: NVDA"
                  placeholderTextColor={colors.subtle}
                  autoCapitalize="characters"
                  style={{ backgroundColor: colors.canvas, color: colors.ink, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 }}
                />
                {ticker.length > 0 && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                    <Text style={{ color: colors.subtle, fontSize: 12 }}>Incluir via ETFs (look-through)</Text>
                    <ThemedSwitch
                      value={useLookThrough} onValueChange={setUseLookThrough}
                    />
                  </View>
                )}
              </View>

              {!ticker && (
                <View>
                  <Text style={{ color: colors.subtle, fontSize: 11, marginBottom: 5 }}>TIPO DE ATIVO</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {ASSET_TYPES.map((t) => (
                      <TouchableOpacity
                        key={t}
                        onPress={() => setAssetType(assetType === t ? '' : t)}
                        style={{
                          paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
                          backgroundColor: assetType === t ? colors.accentSoft : colors.surface,
                          borderWidth: 1, borderColor: assetType === t ? colors.accent : colors.neutralBar,
                        }}
                      >
                        <Text style={{ color: assetType === t ? colors.accent : colors.inkSoft, fontSize: 12, fontWeight: '600' }}>
                          {ASSET_TYPE_LABELS[t]}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.subtle, fontSize: 11, marginBottom: 5 }}>TETO MÁXIMO %</Text>
                  <TextInput
                    value={maxPct} onChangeText={setMaxPct}
                    placeholder="ex: 20"
                    placeholderTextColor={colors.subtle}
                    keyboardType="decimal-pad"
                    style={{ backgroundColor: colors.canvas, color: colors.ink, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.subtle, fontSize: 11, marginBottom: 5 }}>MÍNIMO %</Text>
                  <TextInput
                    value={minPct} onChangeText={setMinPct}
                    placeholder="ex: 60"
                    placeholderTextColor={colors.subtle}
                    keyboardType="decimal-pad"
                    style={{ backgroundColor: colors.canvas, color: colors.ink, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 }}
                  />
                </View>
              </View>

              <TouchableOpacity
                onPress={handleAdd}
                disabled={saving}
                style={{
                  backgroundColor: colors.accent, borderRadius: 12,
                  paddingVertical: 12, alignItems: 'center',
                }}
              >
                {saving
                  ? <ActivityIndicator color={colors.onBrand} size="small" />
                  : <Text style={{ color: colors.onBrand, fontWeight: '700', fontSize: 14 }}>Adicionar teto</Text>
                }
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  )
}
