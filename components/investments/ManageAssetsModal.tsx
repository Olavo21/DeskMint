import { useState } from 'react'
import {
  Modal, View, Text, TouchableOpacity,
  ScrollView, TextInput, ActivityIndicator,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { usePortfolio } from '../../hooks/usePortfolio'
import { getColor } from '../../lib/portfolioColors'
import TickerLogo from '../ui/TickerLogo'
import ThemedSwitch from '../ui/ThemedSwitch'
import { useFmt, usePct } from '../../utils/format'
import { usePortfolioResults } from '../../hooks/usePortfolioResults'
import { colors } from '../../lib/theme'
import { useTranslation } from 'react-i18next'

type Asset = {
  id: string; name: string; ticker: string; broker: string; asset_type: string
  units: number; avg_price: number; capital_invested: number
  current_value: number; allocation: number | null
  is_extra: boolean
}

type EditState = {
  id: string; currentValue: string; capitalInvested: string; units: string; avgPrice: string
  isSatellite: boolean
}

interface Props {
  visible: boolean
  onClose: () => void
  onAdd: () => void
}

const EDIT_FIELDS = [
  { field: 'currentValue',    label: 'Valor Atual (€)',       hint: 'Consulta no broker' },
  { field: 'capitalInvested', label: 'Capital Investido (€)', hint: 'Total pago pelas unidades' },
  { field: 'units',           label: 'Nº Unidades',           hint: 'Quantidade detida' },
  { field: 'avgPrice',        label: 'Preço Médio (€)',       hint: 'Preço médio de compra' },
] as const

export default function ManageAssetsModal({ visible, onClose, onAdd }: Props) {
  const { data, updateAsset, deleteAsset } = usePortfolio()
  const assets = (data?.assets ?? []) as Asset[]

  const fmt = useFmt()
  const pctFmt = usePct()
  const { t } = useTranslation()
  // Regra única do resultado (lib/portfolioGroups.ts): null = desconhecido.
  const results = usePortfolioResults()
  const [editState, setEditState] = useState<EditState | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const editingAsset = editState ? assets.find((a) => a.id === editState.id) ?? null : null

  function startEdit(asset: Asset) {
    setEditState({
      id:             asset.id,
      currentValue:   String(asset.current_value),
      capitalInvested:String(asset.capital_invested),
      units:          String(asset.units),
      avgPrice:       String(asset.avg_price),
      isSatellite:    asset.is_extra,
    })
  }

  function cancelEdit() { setEditState(null) }

  async function saveEdit() {
    if (!editState) return
    const p = (s: string) => parseFloat(s.replace(',', '.'))
    const cv = p(editState.currentValue)
    const ci = p(editState.capitalInvested)
    const u  = p(editState.units)
    const ap = p(editState.avgPrice)
    if (isNaN(cv)) return
    await updateAsset.mutateAsync({
      id: editState.id,
      currentValue:    cv,
      capitalInvested: isNaN(ci) ? cv : ci,
      units:           isNaN(u)  ? undefined : u,
      avgPrice:        isNaN(ap) ? undefined : ap,
      isExtra:         editState.isSatellite,
    })
    cancelEdit()
  }

  function confirmDelete(asset: Asset) {
    setConfirmDeleteId(asset.id)
  }

  function doDelete(id: string) {
    deleteAsset.mutate(id)
    setConfirmDeleteId(null)
    cancelEdit()
  }

  // ── Edit form ─────────────────────────────────────────────────────────────
  if (editState && editingAsset) {
    return (
      <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={cancelEdit}>
        <SafeAreaView className="flex-1 bg-canvas">
          <View className="flex-row items-center justify-between px-4 py-4 border-b border-line">
            <TouchableOpacity onPress={cancelEdit}>
              <Text className="text-muted text-base">← Voltar</Text>
            </TouchableOpacity>
            <View className="items-center">
              <Text className="text-ink text-base font-semibold">Editar Ativo</Text>
              <Text className="text-muted text-xs">{editingAsset.name} · {editingAsset.ticker}</Text>
            </View>
            <TouchableOpacity onPress={saveEdit} disabled={updateAsset.isPending}>
              {updateAsset.isPending
                ? <ActivityIndicator size="small" color={colors.accent} />
                : <Text className="text-accent text-base font-semibold">Guardar</Text>}
            </TouchableOpacity>
          </View>

          <ScrollView className="flex-1 px-4 pt-5" keyboardShouldPersistTaps="handled">
            {EDIT_FIELDS.map(({ field, label, hint }) => (
              <View key={field} className="mb-4">
                <Text className="text-muted text-xs mb-1">{label}</Text>
                <TextInput
                  value={editState[field]}
                  onChangeText={(v) => setEditState((prev) => prev ? { ...prev, [field]: v } : prev)}
                  keyboardType="decimal-pad"
                  placeholder={hint}
                  placeholderTextColor={colors.subtle}
                  className="bg-surface border border-line rounded-xl px-4 py-3.5 text-ink text-base"
                />
              </View>
            ))}

            {/* Posição satélite: até aqui só se escolhia ao criar o ativo, e as
                importações da XTB/Trading 212 deixam tudo como núcleo. Define o
                grupo na Carteira (ETF núcleo → Núcleo, ETF satélite → Temáticos). */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 16 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: colors.ink }}>{t('investments.satellite')}</Text>
                <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }}>{t('investments.satelliteHint')}</Text>
              </View>
              <ThemedSwitch
                value={editState.isSatellite}
                onValueChange={(v) => setEditState((prev) => prev ? { ...prev, isSatellite: v } : prev)}
                accessibilityLabel={t('investments.satellite')}
              />
            </View>

            <View className="mt-4 border-t border-line pt-6">
              <Text className="text-subtle text-xs mb-3 uppercase tracking-widest">Zona de perigo</Text>
              {confirmDeleteId === editingAsset.id ? (
                <View className="bg-danger-soft border border-danger/30 rounded-xl p-4 gap-3">
                  <Text className="text-danger-text text-sm font-semibold text-center">
                    Remover {editingAsset.ticker} do portfolio?
                  </Text>
                  <Text className="text-danger-text text-xs text-center">Esta acção não pode ser desfeita.</Text>
                  <View className="flex-row gap-2">
                    <TouchableOpacity
                      onPress={() => setConfirmDeleteId(null)}
                      className="flex-1 py-3 rounded-xl border border-line items-center"
                    >
                      <Text className="text-ink-soft font-semibold">Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => doDelete(editingAsset.id)}
                      disabled={deleteAsset.isPending}
                      className="flex-1 py-3 rounded-xl bg-danger items-center"
                    >
                      {deleteAsset.isPending
                        ? <ActivityIndicator color={colors.onBrand} size="small" />
                        : <Text className="text-on-brand font-semibold">Remover</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => confirmDelete(editingAsset)}
                  className="flex-row items-center justify-center gap-2 bg-danger-soft border border-danger/30 rounded-xl py-4"
                >
                  <Ionicons name="trash-outline" size={18} color={colors.dangerText} />
                  <Text className="text-danger-text font-semibold text-base">Remover ativo do portfolio</Text>
                </TouchableOpacity>
              )}
            </View>
            <View className="h-8" />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    )
  }

  // ── Asset list ────────────────────────────────────────────────────────────
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-canvas">
        {/* Header */}
        <View className="flex-row items-center justify-between px-4 py-4 border-b border-line">
          <Text className="text-ink text-base font-bold">Gerir Ativos</Text>
          <TouchableOpacity
            onPress={onClose}
            className="w-8 h-8 rounded-full bg-surface-muted border border-line items-center justify-center"
          >
            <Ionicons name="close" size={18} color={colors.muted} />
          </TouchableOpacity>
        </View>

        {/* Add button */}
        <View className="px-4 py-3 border-b border-line">
          <TouchableOpacity
            onPress={() => { onClose(); setTimeout(onAdd, 300) }}
            className="flex-row items-center justify-center gap-2 bg-accent rounded-xl py-3"
          >
            <Ionicons name="add-circle-outline" size={18} color={colors.onBrand} />
            <Text className="text-on-brand font-semibold">Adicionar novo ativo</Text>
          </TouchableOpacity>
        </View>

        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="px-4 py-3 gap-2">
            {assets.length === 0 && (
              <View className="py-14 items-center">
                <Ionicons name="wallet-outline" size={44} color={colors.subtle} />
                <Text className="text-muted text-sm mt-3 font-medium">Sem ativos no portfolio</Text>
                <Text className="text-subtle text-xs mt-1">Toca em "Adicionar" para começar</Text>
              </View>
            )}

            {assets.map((asset, i) => {
              const plPct = results.byId.get(asset.id)?.resultPct ?? null
              const plPos = (plPct ?? 0) >= 0
              const isConfirming = confirmDeleteId === asset.id
              return (
                <View key={asset.id}>
                  <View
                    className="flex-row items-center gap-3 bg-surface border border-line rounded-2xl px-4 py-3"
                    style={isConfirming ? { borderColor: colors.danger } : undefined}
                  >
                    <View className="flex-shrink-0">
                      <TickerLogo ticker={asset.ticker} color={getColor(i)} size={40} />
                    </View>
                    <View className="flex-1 min-w-0">
                      <Text className="text-ink text-sm font-semibold" numberOfLines={1}>{asset.ticker}</Text>
                      <Text className="text-subtle text-xs" numberOfLines={1}>{asset.name}</Text>
                    </View>
                    <View className="items-end mr-1">
                      <Text className="text-ink-soft text-sm font-semibold">{fmt(asset.current_value)}</Text>
                      <Text className="text-xs" style={{ color: plPct === null ? colors.muted : plPos ? colors.accent : colors.dangerText }}>
                        {plPct === null ? '—' : `${plPos ? '+' : ''}${pctFmt(plPct)}`}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => startEdit(asset)}
                      className="w-8 h-8 rounded-full bg-surface-muted border border-line items-center justify-center"
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Ionicons name="create-outline" size={15} color={colors.muted} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setConfirmDeleteId(isConfirming ? null : asset.id)}
                      className="w-8 h-8 rounded-full items-center justify-center"
                      style={{ backgroundColor: isConfirming ? colors.danger : colors.dangerSoft, borderWidth: 1, borderColor: isConfirming ? colors.danger : colors.danger }}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Ionicons name="trash-outline" size={15} color={isConfirming ? colors.onBrand : colors.dangerText} />
                    </TouchableOpacity>
                  </View>

                  {/* Inline confirm strip */}
                  {isConfirming && (
                    <View className="flex-row items-center gap-2 bg-danger-soft border border-danger/30 rounded-xl px-4 py-3 mt-1">
                      <Text className="flex-1 text-danger-text text-xs font-medium">
                        Remover {asset.ticker} definitivamente?
                      </Text>
                      <TouchableOpacity onPress={() => setConfirmDeleteId(null)} className="px-3 py-1.5 rounded-lg border border-line">
                        <Text className="text-muted text-xs font-semibold">Não</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => doDelete(asset.id)}
                        disabled={deleteAsset.isPending}
                        className="px-3 py-1.5 rounded-lg bg-danger"
                      >
                        {deleteAsset.isPending
                          ? <ActivityIndicator size="small" color={colors.onBrand} />
                          : <Text className="text-on-brand text-xs font-semibold">Sim, remover</Text>}
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )
            })}
          </View>
          <View className="h-8" />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}
