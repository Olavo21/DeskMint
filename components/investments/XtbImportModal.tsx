import { useState } from 'react'
import {
  Modal, View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as DocumentPicker from 'expo-document-picker'
import { File as ExpoFile } from 'expo-file-system'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../stores/authStore'
import { parseXtbArrayBuffer, type XtbParseResult, type XtbHolding } from '../../lib/xtbParser'
import { planLotSync, type ExistingLot, type LotSyncPlan } from '../../lib/xtbLots'
import { useFmt, signedPct } from '../../utils/format'
import { colors } from '../../lib/theme'
import { formatCurrency } from '../../lib/currencies'

type Step = 'idle' | 'parsing' | 'preview' | 'importing' | 'done' | 'error'

async function loadExistingLots(uid: string): Promise<ExistingLot[]> {
  const { data, error } = await supabase
    .from('dm_portfolio_lots')
    .select('id, ticker, source, external_id, quantity, opened_quantity, closed_at')
    .eq('user_id', uid)
  if (error) throw error
  return (data ?? []) as ExistingLot[]
}

function plan(result: XtbParseResult, existing: ExistingLot[], assetIdByTicker: Record<string, string>): LotSyncPlan | null {
  if (!result.account) return null
  return planLotSync({ account: result.account, buys: result.buys, holdings: result.holdings, existing, assetIdByTicker })
}

const fmtN = (n: number) =>
  formatCurrency(n, 'EUR', 2)

function PLBadge({ pct }: { pct: number }) {
  const pos = pct >= 0
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3,
      backgroundColor: pos ? colors.accentSoft : colors.dangerSoft, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
      <Ionicons name={pos ? 'trending-up-outline' : 'trending-down-outline'} size={10} color={pos ? colors.accent : colors.dangerText} />
      <Text style={{ color: pos ? colors.accent : colors.dangerText, fontSize: 10, fontWeight: '700' }}>
        {signedPct(pct / 100, 2)}
      </Text>
    </View>
  )
}

// Compras do ficheiro para esta posição, e avisos se os lotes não vão bater.
function LotLine({ s }: { s?: LotSyncPlan['summary'][number] }) {
  if (!s) return null
  const warn = !s.matches || s.manualLots > 0
  return (
    <View style={{ marginTop: 8, gap: 2 }}>
      <Text style={{ color: colors.muted, fontSize: 11 }}>
        {s.buys} {s.buys === 1 ? 'compra' : 'compras'} → {s.buys} {s.buys === 1 ? 'lote' : 'lotes'}
      </Text>
      {warn && (
        <Text style={{ color: colors.warning, fontSize: 11, lineHeight: 16 }}>
          {!s.matches
            ? 'A soma das compras não bate com as unidades: a Carteira vai mostrar "Faltam lotes".'
            : `Já tens ${s.manualLots} ${s.manualLots === 1 ? 'lote manual' : 'lotes manuais'} neste ativo: somados aos importados passam as unidades. Apaga-os em Lotes se forem as mesmas compras.`}
        </Text>
      )}
    </View>
  )
}

export default function XtbImportModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [step,   setStep]   = useState<Step>('idle')
  const [result, setResult] = useState<XtbParseResult | null>(null)
  const [error,  setError]  = useState('')
  // Pré-visualização dos lotes (antes de gravar) e o que foi gravado.
  const [lotPlan, setLotPlan] = useState<LotSyncPlan | null>(null)
  const [lotDone, setLotDone] = useState<LotSyncPlan | null>(null)
  const fmt = useFmt()
  const qc  = useQueryClient()
  const session = useAuthStore((s) => s.session)

  async function pickAndParse() {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
               'application/vnd.ms-excel', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      })
      if (res.canceled || !res.assets?.[0]) return

      setStep('parsing')
      const asset  = res.assets[0]
      // On web, DocumentPicker exposes the native browser File object directly.
      // ExpoFile only works on native (validatePath is a native-only method).
      const buffer: ArrayBuffer = (Platform.OS === 'web' && (asset as any).file)
        ? await (asset as any).file.arrayBuffer()
        : await new ExpoFile(asset.uri).arrayBuffer()
      const parsed = parseXtbArrayBuffer(buffer)

      if (parsed.holdings.length === 0) {
        setError('Não foram encontradas posições abertas no ficheiro. Certifica-te de que exportaste o relatório correcto da XTB.')
        setStep('error')
        return
      }

      setResult(parsed)
      setLotPlan(session ? plan(parsed, await loadExistingLots(session.user.id), {}) : null)
      setStep('preview')
    } catch (e: any) {
      setError(e?.message ?? 'Erro ao ler o ficheiro.')
      setStep('error')
    }
  }

  async function confirmImport() {
    if (!result || !session) return
    setStep('importing')

    try {
      const uid = session.user.id
      const now = new Date().toISOString()

      const upsertRows = result.holdings.map((h: XtbHolding) => ({
        user_id:          uid,
        ticker:           h.ticker,
        name:             h.name,
        asset_type:       h.asset_type,
        broker:           'XTB',
        units:            h.units,
        avg_price:        h.avg_price,
        current_value:    h.current_value,
        capital_invested: h.capital_invested,
        last_updated:     now,
      }))

      const { error: upsertErr } = await supabase
        .from('dm_portfolio_assets')
        .upsert(upsertRows, { onConflict: 'user_id,ticker', ignoreDuplicates: false })

      if (upsertErr) throw upsertErr

      // ── Lotes: uma compra (linha BUY) = um lote. Ver lib/xtbLots.ts. ──
      let synced: LotSyncPlan | null = null
      if (result.account && result.buys.length > 0) {
        const tickers = result.holdings.map(h => h.ticker)
        const { data: assets, error: assetsErr } = await supabase
          .from('dm_portfolio_assets').select('id, ticker').eq('user_id', uid).in('ticker', tickers)
        if (assetsErr) throw assetsErr
        const assetIdByTicker = Object.fromEntries((assets ?? []).map(a => [a.ticker, a.id]))
        synced = plan(result, await loadExistingLots(uid), assetIdByTicker)
        if (synced && synced.upserts.length > 0) {
          const { error: lotsErr } = await supabase
            .from('dm_portfolio_lots')
            .upsert(synced.upserts.map(u => ({ ...u, user_id: uid })), { onConflict: 'user_id,source,external_id' })
          if (lotsErr) throw lotsErr
        }
        if (synced && synced.closeIds.length > 0) {
          // Nunca apagar: a compra saiu do relatório (venda ou transferência).
          const { error: closeErr } = await supabase
            .from('dm_portfolio_lots').update({ closed_at: now }).eq('user_id', uid).in('id', synced.closeIds)
          if (closeErr) throw closeErr
        }
      }
      setLotDone(synced)

      qc.invalidateQueries({ queryKey: ['portfolio'] })
      qc.invalidateQueries({ queryKey: ['portfolio-lots'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      setStep('done')
    } catch (e: any) {
      setError(e?.message ?? 'Erro ao guardar os dados.')
      setStep('error')
    }
  }

  function reset() {
    setStep('idle')
    setResult(null)
    setError('')
    setLotPlan(null)
    setLotDone(null)
  }

  function handleClose() {
    reset()
    onClose()
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceMuted }}>

        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.accent,
              alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="cloud-upload-outline" size={16} color={colors.onBrand} />
            </View>
            <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700' }}>Importar XTB</Text>
          </View>
          <TouchableOpacity onPress={handleClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={22} color={colors.muted} />
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>

          {/* ── IDLE ─────────────────────────────────────────────────────── */}
          {step === 'idle' && (
            <View style={{ gap: 20 }}>
              <View style={{ backgroundColor: colors.wantsSoft, borderWidth: 1, borderColor: colors.wants,
                borderRadius: 14, padding: 16, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="information-circle-outline" size={16} color={colors.wants} />
                  <Text style={{ color: colors.wants, fontSize: 13, fontWeight: '600' }}>Como exportar da XTB</Text>
                </View>
                <Text style={{ color: colors.wants, fontSize: 12, lineHeight: 19 }}>
                  1. Na xStation → Histórico da conta → aba <Text style={{ fontWeight: '700' }}>Open Positions</Text>{'\n'}
                  2. Clica em <Text style={{ fontWeight: '700' }}>Exportar</Text> → formato <Text style={{ fontWeight: '700' }}>Excel (.xlsx)</Text>{'\n'}
                  3. Seleciona o ficheiro abaixo
                </Text>
              </View>

              <TouchableOpacity
                onPress={pickAndParse}
                style={{ backgroundColor: colors.accent, borderRadius: 14, padding: 18,
                  alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
                <Ionicons name="document-outline" size={20} color={colors.onBrand} />
                <Text style={{ color: colors.onBrand, fontSize: 15, fontWeight: '700' }}>Selecionar ficheiro .xlsx</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── PARSING ──────────────────────────────────────────────────── */}
          {step === 'parsing' && (
            <View style={{ alignItems: 'center', paddingVertical: 60, gap: 16 }}>
              <ActivityIndicator size="large" color={colors.accent} />
              <Text style={{ color: colors.muted, fontSize: 14 }}>A analisar o ficheiro XTB…</Text>
            </View>
          )}

          {/* ── PREVIEW ──────────────────────────────────────────────────── */}
          {step === 'preview' && result && (
            <View style={{ gap: 20 }}>

              {/* Summary chips */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent,
                  borderRadius: 12, padding: 12, alignItems: 'center', gap: 2 }}>
                  <Text style={{ color: colors.accent, fontSize: 18, fontWeight: '800' }}>{fmtN(result.total_deposits)}</Text>
                  <Text style={{ color: colors.accent, fontSize: 10 }}>Depósitos ({result.deposit_count}×)</Text>
                </View>
                <View style={{ flex: 1, backgroundColor: colors.wantsSoft, borderWidth: 1, borderColor: colors.wants,
                  borderRadius: 12, padding: 12, alignItems: 'center', gap: 2 }}>
                  <Text style={{ color: colors.wants, fontSize: 18, fontWeight: '800' }}>{fmtN(result.total_dividends)}</Text>
                  <Text style={{ color: colors.wants, fontSize: 10 }}>Dividendos ({result.dividend_count}×)</Text>
                </View>
              </View>

              {/* Holdings list */}
              <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }}>
                {result.holdings.length} posições a importar
              </Text>

              <View style={{ gap: 8 }}>
                {result.holdings.map((h) => (
                  <View key={h.ticker}
                    style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
                      borderRadius: 14, padding: 14 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>{h.name}</Text>
                        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>{h.ticker} · {h.asset_type}</Text>
                      </View>
                      <PLBadge pct={h.net_profit_pct} />
                    </View>
                    <View style={{ flexDirection: 'row', gap: 0 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.subtle, fontSize: 10 }}>Valor atual</Text>
                        <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '700' }}>{fmtN(h.current_value)}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.subtle, fontSize: 10 }}>Capital</Text>
                        <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '600' }}>{fmtN(h.capital_invested)}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.subtle, fontSize: 10 }}>Unidades</Text>
                        <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '600' }}>{h.units.toFixed(4)}</Text>
                      </View>
                    </View>
                    <LotLine s={lotPlan?.summary.find(x => x.ticker === h.ticker)} />
                    <View style={{ marginTop: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ color: colors.subtle, fontSize: 10 }}>P&L</Text>
                      <Text style={{ color: h.net_profit >= 0 ? colors.accent : colors.dangerText, fontSize: 12, fontWeight: '700' }}>
                        {h.net_profit >= 0 ? '+' : ''}{fmtN(h.net_profit)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              <View style={{ backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.warning,
                borderRadius: 12, padding: 12, flexDirection: 'row', gap: 8 }}>
                <Ionicons name="warning-outline" size={14} color={colors.warning} style={{ marginTop: 1 }} />
                <Text style={{ color: colors.warning, fontSize: 11, lineHeight: 17, flex: 1 }}>
                  As posições existentes com o mesmo ticker serão <Text style={{ fontWeight: '700' }}>actualizadas</Text>.
                  Posições não presentes no ficheiro não serão removidas.
                </Text>
              </View>

              {lotPlan ? (
                <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
                  borderRadius: 12, padding: 12, gap: 4 }}>
                  <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '700' }}>Lotes de compra</Text>
                  <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>
                    {lotPlan.inserted} novos, {lotPlan.updated} já importados (atualizados, sem duplicar).
                    {lotPlan.closeIds.length > 0
                      ? ` ${lotPlan.closeIds.length} deixaram de aparecer no relatório e ficam como lotes fechados (guardados para o IRS).`
                      : ''}
                    {' '}Os lotes que criaste à mão não são alterados.
                  </Text>
                </View>
              ) : (
                <View style={{ backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.warning,
                  borderRadius: 12, padding: 12 }}>
                  <Text style={{ color: colors.warning, fontSize: 11, lineHeight: 17 }}>
                    O ficheiro não tem o número de conta: as posições são importadas, mas os lotes de compra não.
                  </Text>
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity onPress={reset}
                  style={{ flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 14, alignItems: 'center' }}>
                  <Text style={{ color: colors.muted, fontSize: 14, fontWeight: '600' }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={confirmImport}
                  style={{ flex: 2, backgroundColor: colors.accent, borderRadius: 12, padding: 14, alignItems: 'center' }}>
                  <Text style={{ color: colors.onBrand, fontSize: 14, fontWeight: '700' }}>Confirmar importação</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── IMPORTING ────────────────────────────────────────────────── */}
          {step === 'importing' && (
            <View style={{ alignItems: 'center', paddingVertical: 60, gap: 16 }}>
              <ActivityIndicator size="large" color={colors.accent} />
              <Text style={{ color: colors.muted, fontSize: 14 }}>A guardar no portfólio…</Text>
            </View>
          )}

          {/* ── DONE ─────────────────────────────────────────────────────── */}
          {step === 'done' && result && (
            <View style={{ alignItems: 'center', paddingVertical: 40, gap: 16 }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accentSoft,
                alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="checkmark-circle" size={40} color={colors.accent} />
              </View>
              <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '800' }}>Importação concluída!</Text>
              <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center' }}>
                {result.holdings.length} posições sincronizadas com o teu portfólio XTB.
              </Text>
              {lotDone && (
                <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 }}>
                  Lotes: {lotDone.inserted} novos, {lotDone.updated} atualizados
                  {lotDone.closeIds.length > 0 ? `, ${lotDone.closeIds.length} fechados` : ''}
                  {lotDone.reopened > 0 ? `, ${lotDone.reopened} reabertos` : ''}.
                </Text>
              )}
              <TouchableOpacity onPress={handleClose}
                style={{ backgroundColor: colors.accent, borderRadius: 14, paddingHorizontal: 40, paddingVertical: 14, marginTop: 8 }}>
                <Text style={{ color: colors.onBrand, fontSize: 15, fontWeight: '700' }}>Ver portfólio</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── ERROR ────────────────────────────────────────────────────── */}
          {step === 'error' && (
            <View style={{ gap: 20 }}>
              <View style={{ alignItems: 'center', paddingVertical: 32, gap: 12 }}>
                <Ionicons name="alert-circle-outline" size={48} color={colors.dangerText} />
                <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>Erro na importação</Text>
                <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 20 }}>{error}</Text>
              </View>
              <TouchableOpacity onPress={reset}
                style={{ backgroundColor: colors.accent, borderRadius: 14, padding: 14, alignItems: 'center' }}>
                <Text style={{ color: colors.onBrand, fontSize: 14, fontWeight: '700' }}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          )}

        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}
