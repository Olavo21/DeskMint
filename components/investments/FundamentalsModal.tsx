import { useState, useCallback } from 'react'
import {
  Modal, View, Text, TouchableOpacity, ScrollView,
  TextInput, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { supabase } from '../../lib/supabase'
import { RATE_LIMIT_MESSAGE } from '../../lib/marketData'
import { useAuthStore } from '../../stores/authStore'

const SUPABASE_URL    = process.env.EXPO_PUBLIC_SUPABASE_URL!
const SUPABASE_ANON   = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!
import LotsModal from './LotsModal'
import {
  METRICS, computeVerdict, LIGHT_COLORS, fmtMetricValue,
  metricLabel, lightLabel as lightLabelFor, verdictLabel, verdictSub, verdictReasons,
  type MetricKey, type MetricConfig,
} from '../../lib/fundamentalsMetrics'
import { usePortfolioLimits, STATUS_COLOR } from '../../hooks/usePortfolioLimits'
import { usePortfolio } from '../../hooks/usePortfolio'
import { colors } from '../../lib/theme'
import { pctPoints } from '../../utils/format'

interface Props {
  visible: boolean
  onClose: () => void
  assetId: string
  ticker: string
  currentPrice?: number
}

type Tab = 'analysis' | 'calculator'

const SCENARIOS = [
  { key: 'immediate', label: 'Imediato',   icon: 'flash-outline' as const },
  { key: 'fractional', label: 'Fracionado', icon: 'infinite-outline' as const },
  { key: 'dca',        label: 'DCA 3M',     icon: 'calendar-outline' as const },
] as const

// ── Info card per metric ─────────────────────────────────────────────────────
function MetricInfoCard({ m, onClose }: { m: MetricConfig; onClose: () => void }) {
  return (
    <View style={{
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: colors.scrim, zIndex: 100,
      justifyContent: 'flex-end',
    }}>
      <TouchableOpacity
        style={{ flex: 1 }}
        activeOpacity={1}
        onPress={onClose}
      />
      <View style={{
        backgroundColor: colors.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24,
        padding: 20, paddingBottom: 36,
        borderWidth: 1, borderColor: colors.line,
      }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '800' }}>{m.fullName}</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={20} color={colors.muted} />
          </TouchableOpacity>
        </View>
        <Text style={{ color: colors.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>{m.description}</Text>
        <View style={{ gap: 8 }}>
          <Row icon="calculator-outline" label="Fórmula" value={m.formula} />
          <Row icon="checkmark-circle-outline" label="Bom quando" value={m.good} color={colors.accent} />
          <Row icon="alert-circle-outline"     label="Mau quando"  value={m.bad}  color={colors.dangerText} />
          <Row icon="bulb-outline"             label="Exemplo"    value={m.example} />
        </View>
      </View>
    </View>
  )
}

function Row({ icon, label, value, color }: { icon: string; label: string; value: string; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Ionicons name={icon as 'bulb-outline'} size={14} color={color ?? colors.muted} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.subtle, fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Text>
        <Text style={{ color: color ?? colors.inkSoft, fontSize: 12, lineHeight: 18, marginTop: 1 }}>{value}</Text>
      </View>
    </View>
  )
}

// ── Main component ───────────────────────────────────────────────────────────
export default function FundamentalsModal({ visible, onClose, assetId, ticker, currentPrice }: Props) {
  const session = useAuthStore((s) => s.session)
  const { t, i18n } = useTranslation()

  // Portfolio data for limit checks
  const { data: portfolioData } = usePortfolio()
  const assetWeights = (() => {
    const total = portfolioData?.totalValue ?? 0
    if (total === 0) return {}
    return Object.fromEntries(
      (portfolioData?.assets ?? []).map((a) => [a.ticker, (a.current_value / total) * 100])
    )
  })()
  const limitsQuery = usePortfolioLimits(assetWeights)

  const [tab, setTab]             = useState<Tab>('analysis')
  const [activeInfo, setActiveInfo] = useState<MetricKey | null>(null)
  const [metricValues, setMetricValues] = useState<Partial<Record<MetricKey, string>>>({})
  const [isFetching, setIsFetching] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [fetchedName, setFetchedName] = useState<string | null>(null)

  // Calculator state
  const [amount, setAmount]       = useState('')
  const [price, setPrice]         = useState(currentPrice ? String(currentPrice) : '')
  const [scenario, setScenario]   = useState<0 | 1 | 2>(0)
  const [showLots, setShowLots]   = useState(false)

  const numericValues = Object.fromEntries(
    Object.entries(metricValues).map(([k, v]) => {
      const n = Number((v ?? '').replace(',', '.'))
      return [k, isNaN(n) ? 0 : n]
    }),
  ) as Partial<Record<MetricKey, number>>

  const verdict = computeVerdict(numericValues)
  const activeInfoMetric = activeInfo ? METRICS.find((m) => m.key === activeInfo) : null

  // Auto-fetch from Finnhub via Edge Function
  const handleFetch = useCallback(async () => {
    setIsFetching(true)
    setFetchError(null)
    try {
      const { data: { session: s } } = await supabase.auth.getSession()
      const response = await fetch(
        `${SUPABASE_URL}/functions/v1/stock-fundamentals?ticker=${encodeURIComponent(ticker)}`,
        {
          headers: {
            Authorization: `Bearer ${s?.access_token ?? ''}`,
            apikey: SUPABASE_ANON,
          },
        },
      )
      const data = await response.json().catch(() => ({}))
      // Dois limites diferentes, cada um com a sua mensagem: o da própria
      // função (20 análises/hora por utilizador, HTTP 429) e o da Finnhub
      // (503 "Upstream rate limited", quota partilhada). Qualquer outro erro
      // fica com a mensagem genérica.
      if (response.status === 429) {
        setFetchError('Atingiste o limite de análises automáticas desta hora. Tenta mais tarde ou introduz os valores à mão.')
        return
      }
      if (response.status === 503 && data?.error === 'Upstream rate limited') {
        setFetchError(`${RATE_LIMIT_MESSAGE} Podes introduzir os valores à mão.`)
        return
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      if (data.error) throw new Error(data.error)

      setFetchedName(data.name ?? null)

      // Map received data to metric inputs
      const updates: Partial<Record<MetricKey, string>> = {}
      const map: Partial<Record<MetricKey, number | null>> = {
        pe:                 data.pe,
        peg:                data.peg,
        roe:                data.roe,
        roic:               data.roic,
        evEbitda:           data.evEbitda,
        opMargin:           data.opMargin,
        beta:               data.beta,
        debtEquity:         data.debtEquity,
        revenuePerEmployee: data.revenuePerEmployee,
      }
      for (const [key, val] of Object.entries(map)) {
        if (val !== null && val !== undefined && !isNaN(Number(val))) {
          updates[key as MetricKey] = String(Number(val).toFixed(2))
        }
      }
      setMetricValues((prev) => ({ ...prev, ...updates }))

      if (data.currentPrice && !price) {
        setPrice(String(data.currentPrice))
      }
    } catch (err) {
      setFetchError('Erro ao buscar dados. Podes introduzir manualmente.')
    } finally {
      setIsFetching(false)
    }
  }, [ticker, price])

  // Calculator
  const priceNum  = Number(price.replace(',', '.'))
  const amountNum = Number(amount.replace(',', '.'))
  const validCalc = priceNum > 0 && amountNum > 0

  const sharesImmediate  = validCalc ? Math.floor(amountNum / priceNum) : 0
  const costImmediate    = sharesImmediate * priceNum
  const remainder        = validCalc ? amountNum - costImmediate : 0
  const sharesFractional = validCalc ? amountNum / priceNum : 0
  const dcaMonthly       = amountNum / 3
  const dcaShares        = validCalc ? Math.floor(dcaMonthly / priceNum) : 0

  function fmtEur(n: number) {
    return n.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
  }

  return (
    <>
      <LotsModal
        visible={showLots}
        onClose={() => setShowLots(false)}
        assetId={assetId}
        ticker={ticker}
        // A análise fundamental só abre para ações (AnaliseModal).
        assetType="STOCK"
      />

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
              <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>{ticker}</Text>
              {fetchedName && <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>{fetchedName}</Text>}
            </View>
            <TouchableOpacity
              onPress={handleFetch}
              disabled={isFetching}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              {isFetching
                ? <ActivityIndicator size="small" color={colors.accent} />
                : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="cloud-download-outline" size={18} color={colors.accent} />
                    <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '600' }}>Auto</Text>
                  </View>
                )
              }
            </TouchableOpacity>
          </View>

          {fetchError && (
            <View style={{ backgroundColor: colors.warningSoft, paddingHorizontal: 16, paddingVertical: 8 }}>
              <Text style={{ color: colors.warning, fontSize: 11 }}>{fetchError}</Text>
            </View>
          )}

          {/* Tab bar */}
          <View style={{
            flexDirection: 'row', marginHorizontal: 16, marginTop: 12, marginBottom: 4,
            backgroundColor: colors.surfaceMuted, borderRadius: 12, padding: 3,
          }}>
            {(['analysis', 'calculator'] as const).map((t) => (
              <TouchableOpacity
                key={t}
                onPress={() => setTab(t)}
                style={{
                  flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center',
                  backgroundColor: tab === t ? colors.surface : 'transparent',
                }}
              >
                <Text style={{ color: tab === t ? colors.ink : colors.muted, fontSize: 13, fontWeight: '600' }}>
                  {t === 'analysis' ? 'Análise' : 'Calculadora'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            {tab === 'analysis' ? (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* Metrics */}
                <View style={{
                  backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line,
                  borderRadius: 20, padding: 16, marginBottom: 12,
                }}>
                  <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 14, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Métricas fundamentais
                  </Text>

                  {METRICS.map((m, i) => {
                    const raw      = metricValues[m.key] ?? ''
                    const numVal   = Number(raw.replace(',', '.'))
                    const hasValue = raw !== '' && !isNaN(numVal)
                    const light    = hasValue ? m.getLight(numVal) : 'neutral'
                    const lightLabel = hasValue ? lightLabelFor(m.key, light, t) : ''
                    const lightColor = LIGHT_COLORS[light]

                    return (
                      <View key={m.key} style={{ marginBottom: i < METRICS.length - 1 ? 14 : 0 }}>
                        {/* Label + info */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 5 }}>
                          <Text style={{ color: colors.inkSoft, fontSize: 11, fontWeight: '600' }}>{metricLabel(m, t)}</Text>
                          <TouchableOpacity
                            onPress={() => setActiveInfo(m.key)}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          >
                            <Ionicons name="information-circle-outline" size={14} color={colors.subtle} />
                          </TouchableOpacity>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          {/* Input */}
                          <TextInput
                            value={raw}
                            onChangeText={(v) => setMetricValues((prev) => ({ ...prev, [m.key]: v }))}
                            placeholder={m.placeholder}
                            placeholderTextColor={colors.subtle}
                            keyboardType="decimal-pad"
                            autoCorrect={false}
                            autoComplete="off"
                            importantForAutofill="no"
                            style={{
                              flex: 1, backgroundColor: colors.surface, borderWidth: 1,
                              borderColor: hasValue ? lightColor + '60' : colors.line,
                              borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9,
                              color: colors.ink, fontSize: 14,
                            }}
                          />

                          {/* Semáforo */}
                          <View style={{
                            width: 80, flexDirection: 'row', alignItems: 'center', gap: 5,
                          }}>
                            {hasValue && (
                              <>
                                <View style={{
                                  width: 10, height: 10, borderRadius: 5,
                                  backgroundColor: lightColor,
                                }} />
                                <Text style={{ color: lightColor, fontSize: 10, fontWeight: '700', flexShrink: 1 }}>
                                  {lightLabel}
                                </Text>
                              </>
                            )}
                          </View>
                        </View>

                        {/* Formatted value hint */}
                        {hasValue && m.key === 'revenuePerEmployee' && (
                          <Text style={{ color: colors.subtle, fontSize: 10, marginTop: 3, marginLeft: 2 }}>
                            ≈ {fmtMetricValue(m.key, numVal)} por empregado
                          </Text>
                        )}
                      </View>
                    )
                  })}
                </View>

                {/* Verdict */}
                {verdict && (
                  <View style={{
                    borderWidth: 1.5, borderColor: verdict.color + '50',
                    borderRadius: 16, padding: 16,
                    backgroundColor: verdict.color + '10',
                    flexDirection: 'row', alignItems: 'center', gap: 12,
                  }}>
                    <View style={{
                      width: 48, height: 48, borderRadius: 24,
                      backgroundColor: verdict.color + '20',
                      alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Text style={{ fontSize: 22 }}>
                        {verdict.score >= 0.7 && verdict.reds === 0 ? '🟢' : verdict.score >= 0.5 ? '🟡' : '🔴'}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      {/* Com vermelhos, diz que métricas impediram o veredito de subir.
                          O texto quebra linha dentro do cartão (a View tem flex: 1). */}
                      <Text style={{ color: verdict.color, fontSize: 15, fontWeight: '800' }}>
                        {verdictLabel(verdict, t)}
                        {verdict.reds > 0 && (
                          <Text style={{ fontWeight: '600' }}> · {verdictReasons(verdict, t, i18n.language)}</Text>
                        )}
                      </Text>
                      <Text style={{ color: colors.inkSoft, fontSize: 12, marginTop: 2 }}>{verdictSub(verdict, t)}</Text>
                      <View style={{ flexDirection: 'row', gap: 12, marginTop: 6 }}>
                        <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '600' }}>✓ {verdict.greens} positivos</Text>
                        {verdict.reds > 0 && (
                          <Text style={{ color: colors.dangerText, fontSize: 11, fontWeight: '600' }}>✗ {verdict.reds} críticos</Text>
                        )}
                      </View>
                    </View>
                  </View>
                )}

              </ScrollView>
            ) : (
              /* ── Calculator Tab ── */
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* Inputs */}
                <View style={{
                  backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line,
                  borderRadius: 16, padding: 16, marginBottom: 12, gap: 12,
                }}>
                  <View>
                    <Text style={{ color: colors.inkSoft, fontSize: 11, fontWeight: '600', marginBottom: 5 }}>
                      Preço actual ({ticker})
                    </Text>
                    <TextInput
                      value={price}
                      onChangeText={setPrice}
                      keyboardType="decimal-pad"
                      placeholder="ex: 131.00"
                      placeholderTextColor={colors.subtle}
                      autoCorrect={false}
                      autoComplete="off"
                      importantForAutofill="no"
                      style={{
                        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
                        borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                        color: colors.ink, fontSize: 14,
                      }}
                    />
                  </View>
                  <View>
                    <Text style={{ color: colors.inkSoft, fontSize: 11, fontWeight: '600', marginBottom: 5 }}>
                      Quanto quero investir (€)
                    </Text>
                    <TextInput
                      value={amount}
                      onChangeText={setAmount}
                      keyboardType="decimal-pad"
                      placeholder="ex: 500"
                      placeholderTextColor={colors.subtle}
                      autoCorrect={false}
                      autoComplete="off"
                      importantForAutofill="no"
                      style={{
                        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
                        borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                        color: colors.ink, fontSize: 14,
                      }}
                    />
                  </View>
                </View>

                {/* Scenario selector */}
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                  {SCENARIOS.map((s, i) => (
                    <TouchableOpacity
                      key={s.key}
                      onPress={() => setScenario(i as 0 | 1 | 2)}
                      style={{
                        flex: 1, borderRadius: 12, padding: 10, alignItems: 'center',
                        backgroundColor: scenario === i ? colors.accent : colors.surfaceMuted,
                        borderWidth: 1, borderColor: scenario === i ? colors.accent : colors.line,
                      }}
                    >
                      <Ionicons name={s.icon} size={18} color={scenario === i ? colors.onBrand : colors.muted} />
                      <Text style={{
                        color: scenario === i ? colors.onBrand : colors.inkSoft,
                        fontSize: 11, fontWeight: '600', marginTop: 4, textAlign: 'center',
                      }}>
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Scenario detail */}
                {validCalc && (
                  <View style={{
                    backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line,
                    borderRadius: 16, padding: 16, marginBottom: 16,
                  }}>
                    {scenario === 0 && (
                      <>
                        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700', marginBottom: 10 }}>
                          Compra Imediata
                        </Text>
                        <CalcRow label="Ações inteiras"    value={`${sharesImmediate} ${ticker}`} highlight />
                        <CalcRow label="Custo total"       value={fmtEur(costImmediate)} />
                        <CalcRow label="Sobra"             value={fmtEur(remainder)} />
                        <CalcRow label="Preço por ação"    value={fmtEur(priceNum)} />
                        <View style={{ marginTop: 8, backgroundColor: colors.surfaceMuted, borderRadius: 8, padding: 8 }}>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>
                            Compras imediatamente ao preço de mercado. Simples e direto.
                          </Text>
                        </View>
                      </>
                    )}
                    {scenario === 1 && (
                      <>
                        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700', marginBottom: 10 }}>
                          Compra Fracionada
                        </Text>
                        <CalcRow label="Ações (decimal)"   value={`${sharesFractional.toFixed(4)} ${ticker}`} highlight />
                        <CalcRow label="Custo total"       value={fmtEur(amountNum)} />
                        <CalcRow label="Valor por ação"    value={fmtEur(priceNum)} />
                        <View style={{ marginTop: 8, backgroundColor: colors.wantsSoft, borderRadius: 8, padding: 8 }}>
                          <Text style={{ color: colors.wants, fontSize: 11 }}>
                            Disponível em XTB, Trading212 e Interactive Brokers. Permite investir o valor exato sem sobras.
                          </Text>
                        </View>
                      </>
                    )}
                    {scenario === 2 && (
                      <>
                        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700', marginBottom: 10 }}>
                          DCA — 3 Meses
                        </Text>
                        <CalcRow label="Por mês"          value={fmtEur(dcaMonthly)} highlight />
                        <CalcRow label="Ações/mês"        value={`${dcaShares} ${ticker}`} />
                        <CalcRow label="Total ao fim de 3M" value={fmtEur(amountNum)} />
                        <View style={{ marginTop: 8, backgroundColor: colors.accentSoft, borderRadius: 8, padding: 8 }}>
                          <Text style={{ color: colors.accent, fontSize: 11 }}>
                            Reduz o risco de comprar no pico. Compras em 3 momentos diferentes levam ao preço médio do período.
                          </Text>
                        </View>
                      </>
                    )}
                  </View>
                )}

                {!validCalc && (
                  <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                    <Ionicons name="calculator-outline" size={36} color={colors.subtle} />
                    <Text style={{ color: colors.muted, fontSize: 13, marginTop: 8 }}>
                      Introduz o preço e o valor a investir
                    </Text>
                  </View>
                )}

                {/* Aviso de teto */}
                {(() => {
                  if (!validCalc) return null
                  const additionalPct = (amountNum / (portfolioData?.totalValue ?? 1)) * 100
                  const check = limitsQuery.checkLimit(ticker, additionalPct)
                  if (!check) return null
                  const color = check.wouldExceed ? colors.dangerText : colors.expense
                  return (
                    <View style={{
                      flexDirection: 'row', alignItems: 'flex-start', gap: 8,
                      backgroundColor: color + '12', borderWidth: 1, borderColor: color + '40',
                      borderRadius: 12, padding: 12, marginBottom: 12,
                    }}>
                      <Ionicons name={check.wouldExceed ? 'alert-circle' : 'warning-outline'} size={18} color={color} style={{ marginTop: 1 }} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color, fontSize: 13, fontWeight: '700' }}>
                          {check.wouldExceed ? 'Teto excedido' : 'Próximo do teto'}
                        </Text>
                        <Text style={{ color: colors.inkSoft, fontSize: 11, marginTop: 2 }}>
                          {ticker} — Atual: {pctPoints(check.currentPct, 1)} · Após compra: {pctPoints(check.afterPct, 1)} · Limite: {pctPoints(check.maxPct, 2, 0)}
                          {check.wouldExceed ? ` · Excede em ${pctPoints(check.exceedBy, 1)}` : ''}
                        </Text>
                      </View>
                    </View>
                  )
                })()}

                {/* Registar compra */}
                <TouchableOpacity
                  onPress={() => setShowLots(true)}
                  style={{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                    gap: 8, backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 14,
                  }}
                >
                  <Ionicons name="layers-outline" size={18} color={colors.onBrand} />
                  <Text style={{ color: colors.onBrand, fontSize: 15, fontWeight: '700' }}>Registar compra</Text>
                </TouchableOpacity>
                <Text style={{ color: colors.subtle, fontSize: 11, textAlign: 'center', marginTop: 6 }}>
                  Regista o lote para controlo fiscal (dias e anos de detenção)
                </Text>
              </ScrollView>
            )}
          </KeyboardAvoidingView>

          {/* Info overlay */}
          {activeInfoMetric && (
            <MetricInfoCard m={activeInfoMetric} onClose={() => setActiveInfo(null)} />
          )}

        </SafeAreaView>
      </Modal>
    </>
  )
}

function CalcRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
      <Text style={{ color: colors.muted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: highlight ? colors.accent : colors.ink, fontSize: 13, fontWeight: highlight ? '800' : '600' }}>
        {value}
      </Text>
    </View>
  )
}
