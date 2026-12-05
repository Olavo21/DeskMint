// Estatísticas do portfólio (Total, Tops, Alocação, Setores, Projeção, Imposto,
// Objetivo), calculadas no cliente, sem chamadas à API. Estavam no separador
// Assistente; na 1.9.0 passaram para o Investir. O resultado (lucro/prejuízo)
// vem de usePortfolioResults(), a regra única de lib/portfolioGroups.ts: lotes
// completos → custo dos lotes; lotes parciais → "—"; sem lotes → capital.
import { useState, useMemo } from 'react'
import { View, Text, TouchableOpacity, ScrollView, TextInput, ActivityIndicator } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { usePortfolioResults, type PositionResult, type ResultSummary } from '../../hooks/usePortfolioResults'
import { useAuthStore } from '../../stores/authStore'
import { useFmt, formatPercent } from '../../utils/format'
import { colors } from '../../lib/theme'
import i18n from '../../lib/i18n'
import { RATE_BY_INVESTOR_TYPE } from '../../lib/projection'
import { getSector, SECTOR_COLORS, type Sector } from '../../lib/assetSectors'

// ── Types ────────────────────────────────────────────────────────────────────

type CardKey = 'total' | 'tops' | 'allocation' | 'sectors' | 'projection' | 'tax' | 'goal'

type Asset = {
  id: string; name: string; ticker: string; asset_type: string
  broker: string; capital_invested: number; current_value: number
}

type Results = Map<string, PositionResult>

// ── Constants ─────────────────────────────────────────────────────────────────

const CARDS: { key: CardKey; icon: string; label: string }[] = [
  { key: 'total',      icon: 'wallet-outline',      label: 'Total'     },
  { key: 'tops',       icon: 'trending-up-outline',  label: 'Tops'      },
  { key: 'allocation', icon: 'pie-chart-outline',    label: 'Alocação'  },
  { key: 'sectors',    icon: 'grid-outline',         label: 'Setores'   },
  { key: 'projection', icon: 'rocket-outline',       label: 'Projeção'  },
  { key: 'tax',        icon: 'receipt-outline',      label: 'Imposto'   },
  { key: 'goal',       icon: 'calculator-outline',   label: 'Objetivo'  },
]

// Taxas por perfil: a mesma tabela da projeção do Início (lib/projection.ts),
// para a mesma pessoa não ver duas projeções diferentes.
const DEFAULT_RATE = RATE_BY_INVESTOR_TYPE.MODERATE
const rateFor = (investorType: string | null) =>
  RATE_BY_INVESTOR_TYPE[investorType ?? 'MODERATE'] ?? DEFAULT_RATE

// ── Helpers ───────────────────────────────────────────────────────────────────

function fv(pv: number, pmt: number, rAnnual: number, years: number): number {
  const r = rAnnual / 12
  const n = years * 12
  if (r === 0) return pv + pmt * n
  return pv * Math.pow(1 + r, n) + pmt * (Math.pow(1 + r, n) - 1) / r
}

function pmt(pvVal: number, fvTarget: number, rAnnual: number, years: number): number {
  const r = rAnnual / 12
  const n = years * 12
  if (r === 0) return n > 0 ? (fvTarget - pvVal) / n : 0
  const factor = Math.pow(1 + r, n)
  return (fvTarget - pvVal * factor) * r / (factor - 1)
}

// Com sinal, na língua da app ("+4,8%" em pt).
function pct(v: number) { return `${v >= 0 ? '+' : ''}${formatPercent(v, i18n.language)}` }
const pct0 = (v: number) => formatPercent(v, i18n.language, 0)
const resultColor = (v: number | null) => (v === null ? colors.muted : v >= 0 ? colors.accent : colors.dangerText)

// Tickers das posições sem custo conhecido (lotes parciais).
function missingTickers(assets: Asset[], results: Results) {
  return assets.filter((a) => results.get(a.id)?.result == null).map((a) => a.ticker)
}

// ── Shared UI ─────────────────────────────────────────────────────────────────

function Row({ label, value, sub, color }: {
  label: string; value: string; sub?: string; color?: string
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}>
      <Text style={{ color: colors.muted, fontSize: 14, flexShrink: 1, marginRight: 8 }}>{label}</Text>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ color: color ?? colors.ink, fontWeight: '600', fontSize: 14 }}>{value}</Text>
        {sub ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{sub}</Text> : null}
      </View>
    </View>
  )
}

function InsightBox({ text }: { text: string }) {
  return (
    <View style={{ marginTop: 16, flexDirection: 'row', gap: 8, backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12 }}>
      <Ionicons name="bulb-outline" size={14} color={colors.accent} style={{ marginTop: 1 }} />
      <Text style={{ color: colors.ink, fontSize: 12, lineHeight: 20, flex: 1 }}>{text}</Text>
    </View>
  )
}

function WarningBox({ text }: { text: string }) {
  return (
    <View style={{ marginTop: 14, flexDirection: 'row', gap: 8, backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.warningLine, borderRadius: 12, padding: 12 }}>
      <Ionicons name="information-circle-outline" size={14} color={colors.warningText} style={{ marginTop: 1 }} />
      <Text style={{ color: colors.warningText, fontSize: 11, lineHeight: 17, flex: 1 }}>{text}</Text>
    </View>
  )
}

// Aviso das posições que ficam fora do resultado.
function MissingLotsNote({ tickers }: { tickers: string[] }) {
  if (tickers.length === 0) return null
  return (
    <WarningBox text={`${i18n.t('investments.missingLots')}: ${tickers.join(', ')}. O resultado conta só as outras posições.`} />
  )
}

function EmptyPortfolio() {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, gap: 12 }}>
      <Ionicons name="pie-chart-outline" size={40} color={colors.subtle} />
      <Text style={{ color: colors.muted, fontSize: 14, textAlign: 'center' }}>
        Sem ativos no portfólio.{'\n'}Adiciona ativos com o botão "Adicionar".
      </Text>
    </View>
  )
}

const SectionLabel = ({ children, top = false }: { children: string; top?: boolean }) => (
  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: top ? 16 : 0, marginBottom: 4 }}>
    {children}
  </Text>
)

// ── Card: Total ───────────────────────────────────────────────────────────────

function CardTotal({ assets, totalValue, summary, results }: {
  assets: Asset[]; totalValue: number; summary: ResultSummary; results: Results
}) {
  const fmt = useFmt()
  if (assets.length === 0) return <EmptyPortfolio />

  const { result, resultPct, partial, cost } = summary
  const missing = missingTickers(assets, results)

  return (
    <View>
      <Row label={partial ? 'Custo (posições com custo conhecido)' : 'Custo'} value={result === null ? '—' : fmt(cost)} />
      <Row label="Valor atual" value={fmt(totalValue)} />
      <Row
        label="Lucro / Prejuízo"
        value={result === null ? '—' : `${result >= 0 ? '+' : ''}${fmt(result)}`}
        sub={result === null ? undefined : `${resultPct === null ? '' : pct(resultPct)}${partial ? ` · ${i18n.t('investments.partialShort')}` : ''}`}
        color={resultColor(result)}
      />
      <Row label="Nº de ativos" value={String(assets.length)} />
      {result !== null && resultPct !== null && (
        <InsightBox
          text={
            Math.abs(result) < 0.005
              ? `${partial ? 'As posições com custo conhecido estão' : 'O teu portfólio está'} ao nível do custo.`
              : result > 0
              ? `${partial ? 'As posições com custo conhecido estão' : 'O teu portfólio está'} ${pct(resultPct)} acima do custo.`
              : `${partial ? 'As posições com custo conhecido estão' : 'O teu portfólio está'} ${pct(resultPct)} abaixo do custo.`
          }
        />
      )}
      <MissingLotsNote tickers={missing} />
    </View>
  )
}

// ── Card: Tops / Flops ────────────────────────────────────────────────────────

function CardTops({ assets, results }: { assets: Asset[]; results: Results }) {
  const fmt = useFmt()
  if (assets.length === 0) return <EmptyPortfolio />

  // Só entram posições com percentagem conhecida: um "—" não é melhor nem pior.
  const known = assets
    .map((a) => ({ a, r: results.get(a.id) }))
    .filter((x): x is { a: Asset; r: PositionResult & { result: number; resultPct: number } } =>
      x.r?.result != null && x.r.resultPct != null)
  const sorted = [...known].sort((x, y) => y.r.resultPct - x.r.resultPct)
  const tops  = sorted.slice(0, 3)
  const flops = [...sorted].reverse().slice(0, 3).filter((x) => x.r.resultPct < tops[tops.length - 1]?.r.resultPct)
  const missing = missingTickers(assets, results)

  function AssetRow({ a, r, rank }: { a: Asset; r: { result: number; resultPct: number }; rank: number }) {
    const color = resultColor(r.result)
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <Text style={{ color: colors.subtle, fontSize: 12, width: 16 }}>{rank}</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>{a.ticker}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>{a.name}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color, fontWeight: '700', fontSize: 13 }}>{pct(r.resultPct)}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{`${r.result >= 0 ? '+' : '−'}${fmt(Math.abs(r.result))}`}</Text>
        </View>
      </View>
    )
  }

  return (
    <View>
      {tops.length > 0 && <SectionLabel>Melhores</SectionLabel>}
      {tops.map((x, i) => <AssetRow key={x.a.id} a={x.a} r={x.r} rank={i + 1} />)}

      {flops.length > 0 && (
        <>
          <SectionLabel top>Piores</SectionLabel>
          {flops.map((x, i) => <AssetRow key={x.a.id} a={x.a} r={x.r} rank={i + 1} />)}
        </>
      )}
      <MissingLotsNote tickers={missing} />
    </View>
  )
}

// ── Card: Sectors ─────────────────────────────────────────────────────────────
// Vista por setor (era o separador "Setor" do Investir até 5 dez 2026; voltou
// aqui). O setor sai do ticker (lib/assetSectors.ts): um ETF de mercado amplo
// conta como "Diversificado", sem decompor o que tem dentro.

function CardSectors({ assets, totalValue }: { assets: Asset[]; totalValue: number }) {
  const fmt = useFmt()
  const rows = useMemo(() => {
    const map = new Map<Sector, number>()
    for (const a of assets) {
      const s = getSector(a.ticker, a.asset_type)
      map.set(s, (map.get(s) ?? 0) + a.current_value)
    }
    return [...map.entries()]
      .map(([sector, valor]) => ({ sector, valor, pct: totalValue > 0 ? valor / totalValue : 0 }))
      .sort((a, b) => b.valor - a.valor)
  }, [assets, totalValue])
  if (assets.length === 0) return <EmptyPortfolio />

  return (
    <View>
      {rows.map(({ sector, valor, pct: p }) => (
        <View key={sector} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: SECTOR_COLORS[sector] }} />
            <Text style={{ flex: 1, color: colors.ink, fontSize: 14 }}>{sector}</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>{fmt(valor)}</Text>
            <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600', minWidth: 52, textAlign: 'right' }}>{formatPercent(p, i18n.language)}</Text>
          </View>
          <View style={{ height: 6, backgroundColor: colors.track, borderRadius: 99, overflow: 'hidden' }}>
            <View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: SECTOR_COLORS[sector], borderRadius: 99 }} />
          </View>
        </View>
      ))}
      <InsightBox text={i18n.t('investments.sectorNote')} />
    </View>
  )
}

// ── Card: Allocation ──────────────────────────────────────────────────────────

function CardAllocation({ assets, totalValue }: { assets: Asset[]; totalValue: number }) {
  const fmt = useFmt()

  const byType = useMemo(() => {
    const map: Record<string, number> = {}
    for (const a of assets) {
      map[a.asset_type] = (map[a.asset_type] ?? 0) + a.current_value
    }
    return Object.entries(map)
      .map(([tipo, valor]) => ({ tipo, valor, pct: totalValue > 0 ? valor / totalValue : 0 }))
      .sort((a, b) => b.valor - a.valor)
  }, [assets, totalValue])

  const byBroker = useMemo(() => {
    const map: Record<string, number> = {}
    for (const a of assets) {
      map[a.broker] = (map[a.broker] ?? 0) + a.current_value
    }
    return Object.entries(map)
      .map(([broker, valor]) => ({ broker, valor, pct: totalValue > 0 ? valor / totalValue : 0 }))
      .sort((a, b) => b.valor - a.valor)
  }, [assets, totalValue])

  if (assets.length === 0) return <EmptyPortfolio />

  const biggest = assets.reduce((m, a) => a.current_value > m.current_value ? a : m, assets[0])
  const biggestPct = totalValue > 0 ? biggest.current_value / totalValue : 0

  return (
    <View>
      <SectionLabel>Por Tipo</SectionLabel>
      {byType.map(({ tipo, valor, pct: p }) => (
        <View key={tipo} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ color: colors.inkSoft, fontSize: 14 }}>{tipo}</Text>
            <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>{formatPercent(p, i18n.language)}</Text>
          </View>
          <View style={{ height: 6, backgroundColor: colors.track, borderRadius: 99, overflow: 'hidden' }}>
            <View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: colors.accent, borderRadius: 99 }} />
          </View>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{fmt(valor)}</Text>
        </View>
      ))}

      <SectionLabel top>Por Corretora</SectionLabel>
      {byBroker.map(({ broker, pct: p }) => (
        <View key={broker} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}>
          <Text style={{ color: colors.inkSoft, fontSize: 14 }}>{broker}</Text>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>{formatPercent(p, i18n.language)}</Text>
        </View>
      ))}

      <InsightBox
        text={
          biggestPct > 0.5
            ? `${biggest.ticker} representa ${pct0(biggestPct)} do portfólio — concentração elevada.`
            : `Maior posição: ${biggest.ticker} com ${pct0(biggestPct)} — diversificação razoável.`
        }
      />
    </View>
  )
}

// ── Card: Projection ─────────────────────────────────────────────────────────

function CardProjection({ totalValue, monthlyInvest, investorType }: {
  totalValue: number; monthlyInvest: number; investorType: string | null
}) {
  const fmt = useFmt()
  const rate   = rateFor(investorType)
  const pmtAmt = monthlyInvest > 0 ? monthlyInvest : 0

  const scenarios = [5, 10, 20].map((years) => ({
    years,
    fvVal: fv(totalValue, pmtAmt, rate, years),
  }))

  const tile = { flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: 12, padding: 12 } as const

  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
        <View style={tile}>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Portfólio atual</Text>
          <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>{fmt(totalValue)}</Text>
        </View>
        <View style={tile}>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Aporte mensal</Text>
          <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700' }}>
            {pmtAmt > 0 ? fmt(pmtAmt) : '—'}
          </Text>
        </View>
      </View>

      <Row
        label="Taxa usada"
        value={`${pct0(rate)} a.a.`}
        sub={i18n.t(`investorTypes.${(investorType ?? 'MODERATE').toLowerCase()}`)}
      />

      {scenarios.map(({ years, fvVal }) => (
        <Row key={years} label={`Daqui a ${years} anos`} value={fmt(fvVal)} color={colors.accent} />
      ))}

      <InsightBox
        text={`Com ${fmt(pmtAmt)}/mês e taxa ${pct0(rate)}, em 20 anos o teu portfólio pode valer ${fmt(scenarios[2].fvVal)}.`}
      />
    </View>
  )
}

// ── Card: Tax ─────────────────────────────────────────────────────────────────
// Só as posições com custo conhecido: a mais-valia de uma posição com lotes
// parciais não se sabe, e estimar-lhe imposto seria inventar.

function CardTax({ assets, summary, results }: {
  assets: Asset[]; summary: ResultSummary; results: Results
}) {
  const fmt = useFmt()
  if (assets.length === 0) return <EmptyPortfolio />

  const { result, partial, cost, knownValue } = summary
  const missing = missingTickers(assets, results)

  if (result === null) {
    return (
      <View>
        <Row label="Mais-valias brutas" value="—" color={colors.muted} />
        <Row label="Imposto estimado" value="—" color={colors.muted} />
        <MissingLotsNote tickers={missing} />
      </View>
    )
  }

  const taxEstimated = Math.max(0, result) * 0.28
  const netGain      = result - taxEstimated

  return (
    <View>
      <Row label={partial ? 'Custo (posições com custo conhecido)' : 'Custo'} value={fmt(cost)} />
      <Row label={partial ? 'Valor de venda (mesmas posições)' : 'Valor de venda atual'} value={fmt(knownValue)} />
      <Row
        label="Mais-valias brutas"
        value={`${result >= 0 ? '+' : ''}${fmt(result)}`}
        sub={partial ? i18n.t('investments.partialShort') : undefined}
        color={resultColor(result)}
      />
      {result > 0 ? (
        <>
          <Row label="Imposto estimado (28%)" value={`− ${fmt(taxEstimated)}`} color={colors.dangerText} />
          <Row label="Ganho líquido"           value={fmt(netGain)} color={colors.accent} />
        </>
      ) : (
        <Row label="Imposto estimado" value={fmt(0)} sub={result < 0 ? 'Menos-valia — sem imposto' : 'Sem mais-valia — sem imposto'} color={colors.accent} />
      )}

      <MissingLotsNote tickers={missing} />
      <WarningBox text="Simulação com taxa de 28% sobre todo o ganho. Não considera a isenção da cripto detida 365 dias ou mais, a exclusão parcial de ações e ETF com 2 anos ou mais, nem o englobamento. Informação geral, não substitui um contabilista." />
    </View>
  )
}

// ── Card: Goal ────────────────────────────────────────────────────────────────

const inputStyle = {
  backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.line, borderRadius: 12,
  paddingHorizontal: 12, paddingVertical: 12, color: colors.ink, fontSize: 14,
} as const

function CardGoal({ totalValue, investorType }: {
  totalValue: number; investorType: string | null
}) {
  const fmt  = useFmt()
  const rate = rateFor(investorType)

  const [goal,  setGoal]  = useState('')
  const [years, setYears] = useState('10')

  const result = useMemo(() => {
    const fvTarget = parseFloat(goal.replace('.', '').replace(',', '.'))
    const y        = parseInt(years) || 10
    if (!fvTarget || fvTarget <= 0 || y <= 0) return null
    if (fvTarget <= totalValue) return { pmtNeeded: 0, fvTarget, years: y }
    return { pmtNeeded: pmt(totalValue, fvTarget, rate, y), fvTarget, years: y }
  }, [goal, years, totalValue, rate])

  const highlight = { marginTop: 16, backgroundColor: colors.accentSoft, borderRadius: 16, padding: 16, alignItems: 'center' } as const

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>Objetivo (€)</Text>
          <TextInput
            value={goal}
            onChangeText={setGoal}
            placeholder="100.000"
            placeholderTextColor={colors.subtle}
            keyboardType="numeric"
            style={inputStyle}
          />
        </View>
        <View style={{ width: 100 }}>
          <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>Prazo (anos)</Text>
          <TextInput
            value={years}
            onChangeText={setYears}
            placeholder="10"
            placeholderTextColor={colors.subtle}
            keyboardType="numeric"
            style={inputStyle}
          />
        </View>
      </View>

      {result ? (
        <View>
          <Row label="Portfólio atual (PV)"  value={fmt(totalValue)} />
          <Row label="Objetivo (FV)"          value={fmt(result.fvTarget)} />
          <Row label="Taxa assumida"          value={`${pct0(rate)} a.a.`} sub={i18n.t(`investorTypes.${(investorType ?? 'MODERATE').toLowerCase()}`)} />
          <Row label="Prazo"                  value={`${result.years} anos`} />
          {result.pmtNeeded > 0 ? (
            <>
              <View style={highlight}>
                <Text style={{ color: colors.accent, fontSize: 11, marginBottom: 4 }}>Aporte mensal necessário</Text>
                <Text style={{ color: colors.accent, fontSize: 28, fontWeight: '900' }}>
                  {fmt(result.pmtNeeded)}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>/ mês</Text>
              </View>
              <InsightBox
                text={`Com ${fmt(result.pmtNeeded)}/mês durante ${result.years} anos a ${pct0(rate)} a.a., atinges ${fmt(result.fvTarget)}.`}
              />
            </>
          ) : (
            <View style={highlight}>
              <Ionicons name="checkmark-circle" size={28} color={colors.accent} />
              <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600', marginTop: 8 }}>Objetivo já atingido!</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4, textAlign: 'center' }}>
                O teu portfólio atual supera o objetivo definido.
              </Text>
            </View>
          )}
        </View>
      ) : (
        <View style={{ alignItems: 'center', paddingVertical: 32, gap: 8 }}>
          <Ionicons name="calculator-outline" size={36} color={colors.subtle} />
          <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center' }}>
            Introduz o objetivo e o prazo{'\n'}para calcular o aporte necessário.
          </Text>
        </View>
      )}
    </View>
  )
}

// ── Secção para o Investir ───────────────────────────────────────────────────

export default function PortfolioInsights() {
  const { portfolio, byId, summary, isLoading } = usePortfolioResults()
  const data = portfolio.data
  const profile = useAuthStore((s) => s.profile)
  const [active, setActive] = useState<CardKey>('total')

  const assets        = (data?.assets ?? []) as Asset[]
  const totalValue    = data?.totalValue ?? 0
  const investorType  = (profile?.investor_type as string | null) ?? null
  const monthlyInvest = (profile?.monthly_invest as number | null) ?? 0

  function renderCard() {
    if (isLoading) {
      return (
        <View style={{ alignItems: 'center', paddingVertical: 48 }}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      )
    }
    switch (active) {
      case 'total':      return <CardTotal assets={assets} totalValue={totalValue} summary={summary} results={byId} />
      case 'tops':       return <CardTops assets={assets} results={byId} />
      case 'allocation': return <CardAllocation assets={assets} totalValue={totalValue} />
      case 'sectors':    return <CardSectors assets={assets} totalValue={totalValue} />
      case 'projection': return <CardProjection totalValue={totalValue} monthlyInvest={monthlyInvest} investorType={investorType} />
      case 'tax':        return <CardTax assets={assets} summary={summary} results={byId} />
      case 'goal':       return <CardGoal totalValue={totalValue} investorType={investorType} />
    }
  }

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8, paddingVertical: 10, paddingRight: 8, alignItems: 'center' }}
      >
        {CARDS.map((c) => {
          const isActive = active === c.key
          return (
            <TouchableOpacity
              key={c.key}
              onPress={() => setActive(c.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 6,
                paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99,
                backgroundColor: isActive ? colors.accent : colors.surface,
                borderWidth: 1, borderColor: isActive ? colors.accent : colors.line,
              }}
            >
              <Ionicons name={c.icon as 'wallet-outline'} size={14} color={isActive ? colors.onBrand : colors.muted} />
              <Text style={{ fontSize: 13, fontWeight: isActive ? '700' : '500', color: isActive ? colors.onBrand : colors.inkSoft }}>
                {c.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </ScrollView>
      <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 16 }}>
        {renderCard()}
      </View>
    </View>
  )
}
