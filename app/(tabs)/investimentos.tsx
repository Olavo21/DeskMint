import { useState, useMemo } from 'react'
import {
  ScrollView, View, Text, TouchableOpacity, Pressable, Modal,
  ActivityIndicator, useWindowDimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { usePortfolio } from '../../hooks/usePortfolio'
import { useAllPortfolioLots } from '../../hooks/usePortfolioLots'
import DonutChart, { type DonutSegment } from '../../components/investments/DonutChart'
import MarketNews from '../../components/investments/MarketNews'
import PortfolioInsights from '../../components/investments/PortfolioInsights'
import NovoAtivoModal from '../../components/investments/NovoAtivoModal'
import BrokerModal from '../../components/investments/BrokerModal'
import ManageAssetsModal from '../../components/investments/ManageAssetsModal'
import XtbImportModal from '../../components/investments/XtbImportModal'
import AnaliseModal from '../../components/investments/AnaliseModal'
import ThresholdAlertsCard from '../../components/investments/ThresholdAlertsCard'
import TickerBar from '../../components/TickerBar'
import StockDetailModal from '../../components/investments/StockDetailModal'
import SavingsSection from '../../components/savings/SavingsSection'
import { colors, groupShades } from '../../lib/theme'
import { buildPortfolioGroups, donutSlices, type PortfolioGroupKey, type PortfolioSummary } from '../../lib/portfolioGroups'
import { useFmt, usePct, appLocale } from '../../utils/format'

// Investir (1.9.0), segundo a maqueta "Carteira": donut por grupos (Núcleo,
// Temáticos, Individuais, Cripto, Outros) com o total e o resultado no centro,
// e a lista agrupada com peso e resultado. Os resultados usam o custo dos lotes
// quando estes cobrem a posição inteira (lib/portfolioGroups.ts → costBasis).
// As ações de adicionar (novo ativo, importar XTB, corretoras) estão no botão
// "Adicionar" do topo; antes eram três botões flutuantes que tapavam valores.

type Segment = 'stocks' | 'savings'

const GROUP_LABEL_KEY: Record<PortfolioGroupKey, string> = {
  core:       'investments.groupCore',
  thematic:   'investments.groupThematic',
  individual: 'investments.groupIndividual',
  crypto:     'investments.groupCrypto',
  other:      'investments.groupOther',
}

const CARD = {
  backgroundColor: colors.surface,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: colors.line,
  marginHorizontal: 16,
} as const

const shadeColor = (group: PortfolioGroupKey, shade: number) => {
  const list = groupShades[group]
  return list[Math.min(shade, list.length - 1)]
}

export default function InvestimentosScreen() {
  const { width: screenW } = useWindowDimensions()
  const { t, i18n } = useTranslation()
  const { data, isLoading } = usePortfolio()
  const lotsQuery = useAllPortfolioLots()
  const [segment, setSegment]         = useState<Segment>('stocks')
  const [showAdd, setShowAdd]         = useState(false)
  const [showModal, setShowModal]     = useState(false)
  const [showBroker, setShowBroker]   = useState(false)
  const [showManage, setShowManage]   = useState(false)
  const [showXtb, setShowXtb]         = useState(false)
  const [showAnalise, setShowAnalise] = useState(false)
  const [detailTicker, setDetailTicker] = useState<string | null>(null)

  const donutSize      = Math.min(Math.round(screenW * 0.6), 240)
  const donutThickness = Math.round(donutSize * 0.13)

  const summary = useMemo<PortfolioSummary>(
    () => buildPortfolioGroups(
      (data?.assets ?? []).map((a) => ({
        id: a.id, ticker: a.ticker, name: a.name, asset_type: a.asset_type, is_extra: a.is_extra,
        current_value: Number(a.current_value), capital_invested: Number(a.capital_invested), units: Number(a.units),
      })),
      lotsQuery.data ?? [],
    ),
    [data?.assets, lotsQuery.data],
  )

  const slices = useMemo<DonutSegment[]>(
    () => donutSlices(summary).map((s) => ({
      value: s.value,
      color: shadeColor(s.group, s.shade),
      label: s.label,
      pl: s.result ?? undefined,
    })),
    [summary],
  )

  const brokers = useMemo(() => {
    const set = new Set<string>()
    for (const a of data?.assets ?? []) if (a.broker?.trim()) set.add(a.broker.trim())
    return [...set]
  }, [data?.assets])

  const today = new Intl.DateTimeFormat(appLocale(i18n.language), { day: 'numeric', month: 'long' }).format(new Date())
  const subtitle = [...brokers, today].join(' · ')

  function openFromSheet(open: () => void) {
    setShowAdd(false)
    // Deixa a folha fechar antes de abrir o modal seguinte (iOS não empilha modais).
    setTimeout(open, 300)
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top']}>
      {/* Cabeçalho compacto: título, corretoras · data, e Adicionar */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{subtitle}</Text>
          <Text style={{ color: colors.ink, fontSize: 24, fontWeight: '700', letterSpacing: -0.4 }}>{t('investments.myPortfolio')}</Text>
        </View>
        {segment === 'stocks' && (
          <TouchableOpacity
            onPress={() => setShowAdd(true)}
            accessibilityRole="button"
            accessibilityLabel={t('investments.add')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 }}
          >
            <Ionicons name="add" size={18} color={colors.onBrand} />
            <Text style={{ color: colors.onBrand, fontSize: 14, fontWeight: '600' }}>{t('investments.add')}</Text>
          </TouchableOpacity>
        )}
      </View>

      <SegmentSelector value={segment} onChange={setSegment} />

      {/* Poupança não tem cotações, análise nem corretoras. */}
      {segment === 'savings' ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }}>
          <SavingsSection />
        </ScrollView>
      ) : isLoading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : (
        <>
          <TickerBar />
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 12, paddingBottom: 120, gap: 14 }}>
            {summary.groups.length === 0 ? (
              <EmptyPortfolio onAdd={() => setShowAdd(true)} />
            ) : (
              <>
                <DonutCard summary={summary} slices={slices} size={donutSize} thickness={donutThickness} />
                <GroupedList
                  summary={summary}
                  onEdit={() => setShowManage(true)}
                  onAnalysis={() => setShowAnalise(true)}
                  onOpen={setDetailTicker}
                />

                <ThresholdAlertsCard assets={data?.assets ?? []} />

                {/* Estatísticas do portfólio: estavam no separador Assistente (1.9.0). */}
                <View style={{ marginHorizontal: 16, marginTop: 10 }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{t('investments.insightsTitle')}</Text>
                  <PortfolioInsights />
                </View>
              </>
            )}

            <View style={{ marginHorizontal: 16, marginTop: 10 }}>
              <MarketNews />
            </View>
          </ScrollView>

          <AnaliseModal visible={showAnalise} onClose={() => setShowAnalise(false)} />
          <StockDetailModal ticker={detailTicker} onClose={() => setDetailTicker(null)} />
        </>
      )}

      <AddSheet
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onNewAsset={() => openFromSheet(() => setShowModal(true))}
        onImportXtb={() => openFromSheet(() => setShowXtb(true))}
        onBrokers={() => openFromSheet(() => setShowBroker(true))}
      />
      <NovoAtivoModal visible={showModal} onClose={() => setShowModal(false)} />
      <BrokerModal visible={showBroker} onClose={() => setShowBroker(false)} />
      <ManageAssetsModal
        visible={showManage}
        onClose={() => setShowManage(false)}
        onAdd={() => { setShowManage(false); setTimeout(() => setShowModal(true), 300) }}
      />
      <XtbImportModal visible={showXtb} onClose={() => setShowXtb(false)} />
    </SafeAreaView>
  )
}

// ── Resultado com seta e cor ─────────────────────────────────────────────────

function useResultText() {
  const fmt = useFmt()
  const pct = usePct()
  // result null = custo desconhecido (lotes parciais): "—", nunca 0,0%.
  return (result: number | null, resultPct: number | null, withAmount = true) => {
    if (result === null) return { text: '—', color: colors.muted }
    const abs = Math.abs(result)
    const zero = abs < 0.5
    const sign = zero ? '' : result > 0 ? '+' : '−'
    const arrow = zero ? '' : result > 0 ? '▲ ' : '▼ '
    const amount = withAmount ? `${sign}${fmt(abs)}` : ''
    const p = resultPct === null ? '' : `${sign}${pct(Math.abs(resultPct))}`
    const text = arrow + [amount, p].filter(Boolean).join(' · ')
    const color = zero ? colors.muted : result > 0 ? colors.accent : colors.dangerText
    return { text, color }
  }
}

// ── Donut com total e resultado no centro, e legenda por grupo ───────────────

function DonutCard({ summary, slices, size, thickness }: {
  summary: PortfolioSummary; slices: DonutSegment[]; size: number; thickness: number
}) {
  const { t } = useTranslation()
  const fmt = useFmt()
  const pct = usePct()
  const res = useResultText()(summary.result, summary.resultPct)
  const centerNote = summary.result === null ? t('investments.missingLots') : summary.partial ? t('investments.partialResult') : null
  return (
    <View style={{ ...CARD, padding: 20, alignItems: 'center', gap: 16 }}>
      <DonutChart
        segments={slices}
        size={size}
        thickness={thickness}
        center={
          <View style={{ alignItems: 'center', gap: 2, maxWidth: size - 2 * thickness - 20 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{t('investments.total')}</Text>
            <Text style={{ color: colors.ink, fontSize: 26, fontWeight: '700', letterSpacing: -0.4 }} numberOfLines={1} adjustsFontSizeToFit>
              {fmt(summary.total)}
            </Text>
            <Text style={{ color: res.color, fontSize: 12, fontWeight: '600', textAlign: 'center' }} numberOfLines={2}>{res.text}</Text>
            {centerNote && <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center' }} numberOfLines={2}>{centerNote}</Text>}
          </View>
        }
      />
      <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {summary.groups.map((g) => (
          <View key={g.key} style={{ flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.canvas, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: shadeColor(g.key, 0) }} />
            <Text style={{ flex: 1, color: colors.ink, fontSize: 13 }} numberOfLines={1}>{t(GROUP_LABEL_KEY[g.key])}</Text>
            <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '600' }}>{pct(g.weight)}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

// ── Lista agrupada ───────────────────────────────────────────────────────────

// Símbolo para o histórico da Yahoo: cripto como "BTC-EUR" (na Yahoo "BTC"
// sozinho é outro ativo); o resto como está guardado (".DE", ".US" tratados em
// lib/yahooFinance.ts).
function chartSymbol(ticker: string, group: PortfolioGroupKey): string {
  return group === 'crypto' ? `${ticker.split('.')[0].toUpperCase()}-EUR` : ticker
}

function GroupedList({ summary, onEdit, onAnalysis, onOpen }: {
  summary: PortfolioSummary; onEdit: () => void; onAnalysis: () => void; onOpen: (ticker: string) => void
}) {
  const { t } = useTranslation()
  const fmt = useFmt()
  const pct = usePct()
  const result = useResultText()
  return (
    <View style={{ ...CARD, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8 }}>
      {summary.groups.map((g) => {
        const gr = result(g.result, g.resultPct, false)
        return (
          <View key={g.key}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 14, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' }}>
                {t(GROUP_LABEL_KEY[g.key])} · {pct(g.weight)}
              </Text>
              <Text style={{ color: gr.color, fontSize: 12, fontWeight: '600' }}>
                {gr.text}
                {g.partial && g.result !== null && <Text style={{ color: colors.muted, fontWeight: '400' }}> · {t('investments.partialShort')}</Text>}
              </Text>
            </View>
            {g.items.map((it) => {
              const r = result(it.result, it.resultPct, false)
              return (
                <TouchableOpacity key={it.id} onPress={() => onOpen(chartSymbol(it.ticker, g.key))} activeOpacity={0.6}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: shadeColor(g.key, it.shade) }} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '500' }} numberOfLines={1}>{it.ticker}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                      {t('investments.ofPortfolio', { pct: pct(it.weight) })}
                    </Text>
                    {it.costSource === 'partial' && (
                      <Text style={{ color: colors.muted, fontSize: 11, fontStyle: 'italic' }} numberOfLines={1}>{t('investments.missingLots')}</Text>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '600' }}>{fmt(it.value)}</Text>
                    <Text style={{ color: r.color, fontSize: 12, fontWeight: '600' }}>{r.text}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={14} color={colors.subtle} />
                </TouchableOpacity>
              )
            })}
          </View>
        )
      })}

      <View style={{ flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 6, paddingTop: 10 }}>
        <TouchableOpacity onPress={onAnalysis} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 }}>
          <Ionicons name="bar-chart-outline" size={15} color={colors.accent} />
          <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>{t('investments.detailedAnalysis')}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onEdit} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 }}>
          <Ionicons name="create-outline" size={15} color={colors.accent} />
          <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>{t('investments.editAssets')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

function EmptyPortfolio({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation()
  return (
    <View style={{ ...CARD, padding: 28, alignItems: 'center', gap: 10 }}>
      <Ionicons name="pie-chart-outline" size={44} color={colors.subtle} />
      <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '600' }}>{t('investments.noAssets')}</Text>
      <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center' }}>{t('investments.emptyHint')}</Text>
      <TouchableOpacity onPress={onAdd} style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 }}>
        <Ionicons name="add" size={18} color={colors.onBrand} />
        <Text style={{ color: colors.onBrand, fontSize: 14, fontWeight: '600' }}>{t('investments.add')}</Text>
      </TouchableOpacity>
    </View>
  )
}

// ── Folha "Adicionar" ────────────────────────────────────────────────────────

function AddSheet({ visible, onClose, onNewAsset, onImportXtb, onBrokers }: {
  visible: boolean; onClose: () => void; onNewAsset: () => void; onImportXtb: () => void; onBrokers: () => void
}) {
  const { t } = useTranslation()
  const options: { icon: keyof typeof Ionicons.glyphMap; title: string; desc: string; onPress: () => void }[] = [
    { icon: 'add-circle-outline',   title: t('investments.addNewAsset'), desc: t('investments.addNewAssetDesc'), onPress: onNewAsset },
    { icon: 'cloud-upload-outline', title: t('investments.addImportXtb'), desc: t('investments.addImportXtbDesc'), onPress: onImportXtb },
    { icon: 'link-outline',         title: t('investments.brokers'),      desc: t('investments.addBrokersDesc'),  onPress: onBrokers },
  ]
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable onPress={(e) => e.stopPropagation()} style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 32 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.neutralBar, marginBottom: 14 }} />
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '700', marginBottom: 8 }}>{t('investments.add')}</Text>
          {options.map((o) => (
            <TouchableOpacity key={o.title} onPress={o.onPress} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={o.icon} size={20} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '600' }}>{o.title}</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{o.desc}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.subtle} />
            </TouchableOpacity>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

// ── Bolsa / Poupança ─────────────────────────────────────────────────────────

function SegmentSelector({ value, onChange }: { value: Segment; onChange: (s: Segment) => void }) {
  const { t } = useTranslation()
  const items: { key: Segment; label: string }[] = [
    { key: 'stocks',  label: t('savingsProducts.segmentStocks') },
    { key: 'savings', label: t('savingsProducts.segmentSavings') },
  ]
  return (
    <View style={{ marginHorizontal: 16, marginTop: 4, marginBottom: 4, flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: 14, padding: 4 }}>
      {items.map((it) => {
        const active = it.key === value
        return (
          <TouchableOpacity
            key={it.key}
            onPress={() => onChange(it.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', backgroundColor: active ? colors.surface : 'transparent' }}
          >
            <Text style={{ color: active ? colors.ink : colors.muted, fontSize: 14, fontWeight: '600' }}>{it.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}
