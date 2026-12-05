import Header from '../../components/ui/Header'
import { useState, useMemo } from 'react'
import {
  ScrollView, View, Text, TouchableOpacity,
  ActivityIndicator, useWindowDimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { usePortfolio } from '../../hooks/usePortfolio'
import { usePortfolioHistory } from '../../hooks/usePortfolioHistory'
import DonutChart, { type DonutSegment } from '../../components/investments/DonutChart'
import PortfolioLineChart, { type Range } from '../../components/investments/PortfolioLineChart'
import MarketNews from '../../components/investments/MarketNews'
import PortfolioInsights from '../../components/investments/PortfolioInsights'
import { colors } from '../../lib/theme'
import NovoAtivoModal from '../../components/investments/NovoAtivoModal'
import BrokerModal from '../../components/investments/BrokerModal'
import ManageAssetsModal from '../../components/investments/ManageAssetsModal'
import XtbImportModal from '../../components/investments/XtbImportModal'
import AnaliseModal from '../../components/investments/AnaliseModal'
import ThresholdAlertsCard from '../../components/investments/ThresholdAlertsCard'
import TickerBar from '../../components/TickerBar'
import SavingsSection from '../../components/savings/SavingsSection'
import { getColor } from '../../lib/portfolioColors'
import { getSector, SECTOR_COLORS } from '../../lib/assetSectors'
import { useFmt } from '../../utils/format'
import { useTranslation } from 'react-i18next'

type Tab = 'ativos' | 'tipo' | 'setor'
type Segment = 'stocks' | 'savings'

const TABS: { key: Tab; labelKey: string; icon: string }[] = [
  { key: 'ativos', labelKey: 'investments.assets', icon: 'list-outline'   },
  { key: 'tipo',   labelKey: 'investments.type',   icon: 'shapes-outline' },
  { key: 'setor',  labelKey: 'investments.sector',  icon: 'grid-outline'  },
]

const TYPE_LABELS: Record<string, string> = {
  ETF: 'ETF', STOCK: 'Ação', CRYPTO: 'Crypto', BOND: 'Obrigação', OTHER: 'Outro',
}
const TYPE_COLORS: Record<string, string> = {
  ETF: '#14b8a6', STOCK: '#6366f1', CRYPTO: '#f97316', BOND: '#10b981', OTHER: '#64748b',
}

export default function InvestimentosScreen() {
  const { width: screenW } = useWindowDimensions()
  const { data, isLoading } = usePortfolio()
  const [segment, setSegment]     = useState<Segment>('stocks')
  const [activeTab, setActiveTab] = useState<Tab>('ativos')
  const [showModal, setShowModal]     = useState(false)
  const [showBroker, setShowBroker]   = useState(false)
  const [showManage, setShowManage]   = useState(false)
  const [showXtb,   setShowXtb]      = useState(false)
  const [showAnalise, setShowAnalise] = useState(false)
  const [chartRange, setChartRange] = useState<Range>('1M')
  const historyQuery = usePortfolioHistory(chartRange)

  const donutSize      = Math.min(Math.round(screenW * 0.72), 300)
  const donutThickness = Math.round(donutSize * 0.13)

  const fmt   = useFmt()
  const { t } = useTranslation()

  const byAsset = useMemo<DonutSegment[]>(
    () => (data?.assets ?? []).map((a, i) => ({ value: a.current_value, color: getColor(i), label: a.ticker, pl: a.pl })),
    [data?.assets],
  )

  const byType = useMemo<DonutSegment[]>(() => {
    const map: Record<string, { value: number; pl: number }> = {}
    ;(data?.assets ?? []).forEach((a) => {
      const cur = map[a.asset_type] ?? { value: 0, pl: 0 }
      map[a.asset_type] = { value: cur.value + a.current_value, pl: cur.pl + a.pl }
    })
    return Object.entries(map).map(([t, v]) => ({
      value: v.value,
      color: TYPE_COLORS[t] ?? '#64748b',
      label: TYPE_LABELS[t] ?? t,
      pl: v.pl,
    }))
  }, [data?.assets])

  const bySector = useMemo<DonutSegment[]>(() => {
    const map: Record<string, { value: number; pl: number }> = {}
    ;(data?.assets ?? []).forEach((a) => {
      const s = getSector(a.ticker, a.asset_type)
      const cur = map[s] ?? { value: 0, pl: 0 }
      map[s] = { value: cur.value + a.current_value, pl: cur.pl + a.pl }
    })
    return Object.entries(map).map(([s, v]) => ({
      value: v.value,
      color: SECTOR_COLORS[s as keyof typeof SECTOR_COLORS] ?? '#64748b',
      label: s,
      pl: v.pl,
    }))
  }, [data?.assets])

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-dark-900 items-center justify-center">
        <ActivityIndicator color="#14b8a6" />
      </SafeAreaView>
    )
  }

  const totalValue = data?.totalValue ?? 0
  const totalPL    = data?.totalPL    ?? 0
  const totalPLPct = data?.totalPLPct ?? 0
  const plPos      = totalPL >= 0

  return (
    <SafeAreaView className="flex-1 bg-dark-900">
      <Header title="Portfolio" />
      <SegmentSelector value={segment} onChange={setSegment} />

      {/* Poupança não tem cotações, análise nem botões de corretora: o resto do
          ecrã (TickerBar, gráficos, FABs) só existe em Bolsa. */}
      {segment === 'savings' ? (
        <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
          <SavingsSection />
        </ScrollView>
      ) : (
      <>
      <TickerBar />
      <AnaliseModal visible={showAnalise} onClose={() => setShowAnalise(false)} />

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>

        {/* Summary */}
        <View className="mx-4 mt-3 mb-4 bg-dark-800 border border-dark-600 rounded-2xl px-5 py-4">
          <Text className="text-dark-400 text-xs mb-1">{t('investments.totalValue')}</Text>
          <Text className="text-dark-50 text-3xl font-bold">{fmt(totalValue)}</Text>
          <View className="flex-row items-center gap-2 mt-2">
            <View
              className="flex-row items-center gap-1 px-2 py-1 rounded-lg"
              style={{ backgroundColor: plPos ? '#14b8a615' : '#ef444415' }}
            >
              <Ionicons
                name={plPos ? 'trending-up-outline' : 'trending-down-outline'}
                size={12}
                color={plPos ? '#14b8a6' : '#ef4444'}
              />
              <Text className="text-xs font-semibold" style={{ color: plPos ? '#14b8a6' : '#ef4444' }}>
                {plPos ? '+' : ''}{fmt(totalPL)} ({plPos ? '+' : ''}{(totalPLPct * 100).toFixed(2)}%)
              </Text>
            </View>
            <Text className="text-dark-500 text-xs">{t('investments.pnlTotal')}</Text>
          </View>

          {/* Botão Análise */}
          {totalValue > 0 && (
            <TouchableOpacity
              onPress={() => setShowAnalise(true)}
              style={{
                flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                gap: 6, marginTop: 12,
                backgroundColor: '#14b8a610', borderRadius: 12, paddingVertical: 10,
                borderWidth: 1, borderColor: '#14b8a630',
              }}
            >
              <Ionicons name="bar-chart-outline" size={15} color="#14b8a6" />
              <Text style={{ color: '#14b8a6', fontSize: 13, fontWeight: '600' }}>Ver Análise Detalhada</Text>
              <Ionicons name="chevron-forward" size={13} color="#14b8a6" />
            </TouchableOpacity>
          )}
        </View>

        {/* ── Threshold Alerts ── */}
        {totalValue > 0 && (
          <ThresholdAlertsCard assets={data?.assets ?? []} />
        )}

        {/* ── Portfolio History Chart ── */}
        {(totalValue > 0) && (
          <View className="mx-4 mb-4 bg-dark-800 border border-dark-600 rounded-2xl px-4 pt-4 pb-2">
            <PortfolioLineChart
              data={historyQuery.data ?? []}
              range={chartRange}
              onRangeChange={setChartRange}
              isLoading={historyQuery.isLoading}
            />
          </View>
        )}

        {/* Tab bar */}
        <View className="px-4 mb-5 flex-row gap-2">
          {TABS.map((tab) => {
            const active = activeTab === tab.key
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                className={`flex-1 flex-row items-center justify-center gap-1.5 py-2 rounded-xl border ${
                  active ? 'bg-teal-500/15 border-teal-500/40' : 'bg-dark-800 border-dark-600'
                }`}
              >
                <Ionicons name={tab.icon as 'list-outline'} size={14} color={active ? '#14b8a6' : '#64748b'} />
                <Text className={`text-sm font-medium ${active ? 'text-teal-400' : 'text-dark-400'}`}>
                  {t(tab.labelKey)}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* ── Ativos ── */}
        {activeTab === 'ativos' && (
          <View>
            {byAsset.length > 0 ? (
              <>
                <View className="items-center pt-2 pb-1">
                  <DonutChart
                    segments={byAsset}
                    centerLabel={fmt(totalValue)}
                    centerSub={t('investments.portfolio')}
                    size={donutSize}
                    thickness={donutThickness}
                    showSegmentLabels
                  />
                </View>
                <Legend segments={byAsset} assets={data?.assets ?? []} fmt={fmt} />

                <View className="mx-4 mt-4">
                  <TouchableOpacity
                    onPress={() => setShowManage(true)}
                    className="flex-row items-center justify-center gap-2 border border-teal-500/40 rounded-2xl py-3"
                    style={{ backgroundColor: '#14b8a610' }}
                  >
                    <Ionicons name="create-outline" size={16} color="#14b8a6" />
                    <Text className="text-teal-500 text-sm font-semibold">{t('investments.editAssets')}</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <View className="mx-4 py-10 items-center">
                <Ionicons name="pie-chart-outline" size={48} color="#94a3b8" />
                <Text className="text-dark-400 text-sm mt-3">{t('investments.noAssets')}</Text>
              </View>
            )}

            {/* Estatísticas do portfólio: estavam no separador Assistente (1.9.0). */}
            <View style={{ marginHorizontal: 16, marginTop: 24 }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{t('investments.insightsTitle')}</Text>
              <PortfolioInsights />
            </View>

            <View className="mx-4 mt-6 mb-2">
              <MarketNews />
            </View>
          </View>
        )}

        {/* ── Tipo ── */}
        {activeTab === 'tipo' && (
          <View>
            <DonutChart segments={byType} centerLabel={fmt(totalValue)} centerSub={t('investments.byType')} />
            <View className="mx-4 mt-5 gap-2">
              {byType.map((seg) => (
                <GroupRow key={seg.label} seg={seg} total={totalValue} fmt={fmt} />
              ))}
            </View>
            <View className="h-24" />
          </View>
        )}

        {/* ── Setor ── */}
        {activeTab === 'setor' && (
          <View>
            <DonutChart segments={bySector} centerLabel={fmt(totalValue)} centerSub={t('investments.bySector')} />
            <View className="mx-4 mt-5 gap-2">
              {bySector.slice().sort((a, b) => b.value - a.value).map((seg) => (
                <GroupRow key={seg.label} seg={seg} total={totalValue} fmt={fmt} />
              ))}
            </View>
            <View className="mx-4 mt-3 bg-dark-800/50 border border-dark-600/50 rounded-xl p-3">
              <Text className="text-dark-500 text-xs">
                {t('investments.sectorNote')}
              </Text>
            </View>
            <View className="h-24" />
          </View>
        )}

      </ScrollView>

      {/* FABs */}
      <View className="absolute bottom-20 right-4 gap-2.5 items-end">
        <TouchableOpacity
          onPress={() => setShowXtb(true)}
          className="flex-row items-center gap-2 bg-dark-800 border border-dark-600 rounded-full px-4 py-2.5"
          style={{ shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, elevation: 4 }}
        >
          <Ionicons name="cloud-upload-outline" size={16} color="#0d9488" />
          <Text className="text-teal-600 text-sm font-semibold">Importar XTB</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setShowBroker(true)}
          className="flex-row items-center gap-2 bg-dark-800 border border-dark-600 rounded-full px-4 py-2.5"
          style={{ shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, elevation: 4 }}
        >
          <Ionicons name="link-outline" size={16} color="#0d9488" />
          <Text className="text-teal-600 text-sm font-semibold">{t('investments.brokers')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setShowModal(true)}
          className="flex-row items-center gap-2 bg-teal-500 rounded-full px-5 py-3"
          style={{ shadowColor: '#14b8a6', shadowOpacity: 0.5, shadowRadius: 12, elevation: 8 }}
        >
          <Ionicons name="add" size={18} color="#fff" />
          <Text className="text-dark-50 text-sm font-semibold">Novo Ativo</Text>
        </TouchableOpacity>
      </View>

      <NovoAtivoModal visible={showModal} onClose={() => setShowModal(false)} />
      <BrokerModal visible={showBroker} onClose={() => setShowBroker(false)} />
      <ManageAssetsModal
        visible={showManage}
        onClose={() => setShowManage(false)}
        onAdd={() => { setShowManage(false); setTimeout(() => setShowModal(true), 300) }}
      />
      <XtbImportModal visible={showXtb} onClose={() => setShowXtb(false)} />
      </>
      )}
    </SafeAreaView>
  )
}

// ── Sub-componentes ────────────────────────────────────────────────────────────

// Nível acima das abas Ativos/Tipo/Setor: tem de parecer diferente delas, para os
// dois níveis não se confundirem (controlo segmentado a toda a largura).
function SegmentSelector({ value, onChange }: { value: Segment; onChange: (s: Segment) => void }) {
  const { t } = useTranslation()
  const items: { key: Segment; label: string }[] = [
    { key: 'stocks',  label: t('savingsProducts.segmentStocks') },
    { key: 'savings', label: t('savingsProducts.segmentSavings') },
  ]
  return (
    <View className="mx-4 mt-2 mb-1 flex-row bg-dark-800 border border-dark-600 rounded-2xl p-1">
      {items.map((it) => {
        const active = it.key === value
        return (
          <TouchableOpacity
            key={it.key}
            onPress={() => onChange(it.key)}
            className={`flex-1 py-2 rounded-xl items-center ${active ? 'bg-teal-500' : ''}`}
          >
            <Text className={`text-sm font-semibold ${active ? 'text-white' : 'text-dark-400'}`}>{it.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

function Legend({ segments, assets, fmt }: {
  segments: DonutSegment[]
  assets?: { ticker: string; pl: number; plPct: number }[]
  fmt: (n: number) => string
}) {
  const total = segments.reduce((s, seg) => s + seg.value, 0)
  return (
    <View className="mx-4 mt-4 gap-1.5">
      {segments.map((seg, i) => {
        const asset = assets?.find((a) => a.ticker === seg.label)
        return (
          <View key={i} className="flex-row items-center justify-between py-1">
            <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
              <View className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: seg.color }} />
              <Text className="text-dark-300 text-sm flex-1" numberOfLines={1}>{seg.label}</Text>
            </View>
            <View className="flex-row items-center gap-3">
              {asset && (
                <Text className="text-xs" style={{ color: asset.pl >= 0 ? '#14b8a6' : '#ef4444' }}>
                  {asset.pl >= 0 ? '+' : ''}{(asset.plPct * 100).toFixed(1)}%
                </Text>
              )}
              <Text className="text-dark-300 text-sm font-semibold w-24 text-right">{fmt(seg.value)}</Text>
              <Text className="text-dark-500 text-xs w-10 text-right">
                {total > 0 ? ((seg.value / total) * 100).toFixed(1) : 0}%
              </Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}

function GroupRow({ seg, total, fmt }: { seg: DonutSegment; total: number; fmt: (n: number) => string }) {
  return (
    <View className="flex-row items-center justify-between bg-dark-800 border border-dark-600 rounded-xl px-4 py-3">
      <View className="flex-row items-center gap-3">
        <View className="w-3 h-3 rounded-full" style={{ backgroundColor: seg.color }} />
        <Text className="text-dark-200 font-medium">{seg.label}</Text>
      </View>
      <View className="items-end">
        <Text className="text-dark-200 font-semibold">{fmt(seg.value)}</Text>
        <Text className="text-dark-500 text-xs">{total > 0 ? ((seg.value / total) * 100).toFixed(1) : 0}%</Text>
      </View>
    </View>
  )
}
