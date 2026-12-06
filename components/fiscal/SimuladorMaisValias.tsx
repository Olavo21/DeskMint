import { useState, useMemo } from 'react'
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { usePortfolioResults } from '../../hooks/usePortfolioResults'
import CrossDateTimePicker from '../ui/CrossDateTimePicker'
import { fmt2 as fmt, pct, signedPct, withMinus } from '../../utils/format'
import { lotTaxStatus } from '../../lib/irsLots'
import { colors } from '../../lib/theme'

// ── Tipos ──────────────────────────────────────────────────────────────────

type Regime = 'isento_cripto_365' | 'taxa_28' | 'menos_valia'

interface CalcResult {
  diasDetidos:      number
  regime:           Regime
  maisValiasBrutas: number
  taxa:             number
  impostoEstimado:  number
  ganhoLiquido:     number
  precoVendaTotal:  number
  custoBaseTotal:   number
  /** Fração do ganho excluída por anos de detenção (ações/ETF ≥ 2 anos). */
  exclusao:         number
  /** Ação/ETF com menos de 365 dias (possível englobamento obrigatório). */
  curtoPrazo:       boolean
}

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

type PortfolioPos = {
  id: string; ticker: string; name: string; asset_type: string
  units: number; current_value: number
}

// ── Utilitários ────────────────────────────────────────────────────────────

function calcularImpostoMaisValias(
  assetType: string,
  unitsToSell: number,
  avgPrice: number,
  currentPricePerUnit: number,
  acquisitionDate: Date,
): CalcResult {
  const diasDetidos = Math.floor(
    (Date.now() - acquisitionDate.getTime()) / (1000 * 60 * 60 * 24),
  )

  // Regras por tipo de ativo em lib/irsLots.ts: só a cripto fica isenta aos
  // 365 dias; ações/ETF com 2+ anos têm exclusão parcial do ganho.
  const status   = lotTaxStatus(assetType, isoDate(acquisitionDate), isoDate(new Date()))
  const isIsento = status.kind === 'crypto_exempt'
  const exclusao = status.kind === 'securities_partial' ? status.pct : 0

  const precoVendaTotal  = currentPricePerUnit * unitsToSell
  const custoBaseTotal   = avgPrice * unitsToSell
  const maisValiasBrutas = precoVendaTotal - custoBaseTotal

  const regime: Regime =
    maisValiasBrutas < 0   ? 'menos_valia'
    : isIsento             ? 'isento_cripto_365'
    :                        'taxa_28'

  const impostoEstimado = regime === 'taxa_28' ? maisValiasBrutas * (1 - exclusao) * 0.28 : 0
  const ganhoLiquido    = maisValiasBrutas - impostoEstimado

  return {
    diasDetidos, regime, maisValiasBrutas,
    taxa:            regime === 'taxa_28' ? 0.28 : 0,
    impostoEstimado, ganhoLiquido,
    precoVendaTotal, custoBaseTotal,
    exclusao,
    curtoPrazo: status.kind === 'securities_short',
  }
}

// ── PositionCard ───────────────────────────────────────────────────────────

function PositionCard({ position, resultPct, selected, onPress }: {
  position: PortfolioPos; resultPct: number | null; selected: boolean; onPress: () => void
}) {
  const pos = (resultPct ?? 0) >= 0
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        width: 118, marginRight: 10,
        backgroundColor: selected ? colors.accentSoft : colors.surfaceMuted,
        borderRadius: 16, borderWidth: selected ? 1.5 : 1,
        borderColor: selected ? colors.accent : colors.line,
        padding: 12,
      }}
    >
      <Text style={{ color: colors.muted, fontSize: 9, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 }}>
        {position.asset_type}
      </Text>
      <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700', marginTop: 4 }} numberOfLines={1}>
        {position.ticker}
      </Text>
      <Text style={{ color: colors.inkSoft, fontSize: 10, marginTop: 2 }} numberOfLines={1}>
        {position.name}
      </Text>
      <Text style={{ color: resultPct === null ? colors.subtle : pos ? colors.accent : colors.dangerText, fontSize: 12, fontWeight: '600', marginTop: 10 }}>
        {resultPct === null ? '—' : signedPct(resultPct)}
      </Text>
      <Text style={{ color: colors.subtle, fontSize: 11, marginTop: 2 }}>
        {position.units.toLocaleString('pt-PT', { maximumFractionDigits: 3 })} un.
      </Text>
    </TouchableOpacity>
  )
}

// ── ResultRow ──────────────────────────────────────────────────────────────

function ResultRow({ label, value, color, bold }: {
  label: string; value: string; color: string; bold?: boolean
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color, fontSize: bold ? 14 : 12, fontWeight: bold ? '700' : '500' }}>{value}</Text>
    </View>
  )
}

// ── ResultCard ─────────────────────────────────────────────────────────────

function ResultCard({ result }: { result: CalcResult }) {
  const isIsento    = result.regime === 'isento_cripto_365'
  const isMenosValia = result.regime === 'menos_valia'

  const regimeBorderColor = isIsento ? colors.accentSoft : isMenosValia ? colors.line : colors.warningLine
  const regimeTextColor   = isIsento ? colors.accent   : isMenosValia ? colors.muted   : colors.warningText
  const regimeIcon: any   = isIsento ? 'checkmark-circle' : isMenosValia ? 'trending-down-outline' : 'receipt-outline'

  return (
    <View style={{
      backgroundColor: colors.canvas, borderRadius: 20,
      borderWidth: 1, borderColor: regimeBorderColor, padding: 20,
    }}>
      {/* Regime badge */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <Ionicons name={regimeIcon} size={15} color={regimeTextColor} />
        <Text style={{ color: regimeTextColor, fontSize: 11, fontWeight: '700', flex: 1, lineHeight: 16 }}>
          {isIsento
            ? `Isento · Cripto detida ${result.diasDetidos} dias (regra ≥ 365 dias PT)`
            : isMenosValia
              ? `Menos-valia · ${Math.abs(result.diasDetidos)} dias detidos`
              : `Taxa Autónoma 28% · ${result.diasDetidos} dias detidos`}
        </Text>
      </View>

      {/* Breakdown */}
      <ResultRow label="Preço de venda estimado" value={fmt(result.precoVendaTotal)} color={colors.subtle} />
      <ResultRow label="Custo de aquisição"      value={withMinus(result.custoBaseTotal, fmt, 2, true)} color={colors.muted} />

      <View style={{ height: 1, backgroundColor: colors.surfaceMuted, marginVertical: 10 }} />

      <ResultRow
        label="Mais-valia bruta"
        value={fmt(result.maisValiasBrutas)}
        color={result.maisValiasBrutas >= 0 ? colors.accent : colors.dangerText}
        bold
      />
      <ResultRow
        label={isIsento
          ? 'Imposto estimado (isento)'
          : result.exclusao > 0
            ? `Imposto estimado (28% sobre ${Math.round((1 - result.exclusao) * 100)}% do ganho)`
            : `Imposto estimado (${pct(result.taxa, 0)})`}
        value={isIsento ? '0,00 €' : withMinus(result.impostoEstimado, fmt, 2, true)}
        color={isIsento || isMenosValia ? colors.accent : colors.dangerText}
      />

      <View style={{ height: 1, backgroundColor: colors.surfaceMuted, marginVertical: 10 }} />

      {/* Ganho líquido — destaque */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 13 }}>Ganho líquido</Text>
        <Text style={{
          fontSize: 22, fontWeight: '900',
          color: result.ganhoLiquido >= 0 ? colors.accent : colors.dangerText,
        }}>
          {fmt(result.ganhoLiquido)}
        </Text>
      </View>

      {/* Nota englobamento (só para taxa_28) */}
      {result.regime === 'taxa_28' && (
        <View style={{ marginTop: 14, backgroundColor: colors.surfaceMuted, borderRadius: 12, padding: 12, flexDirection: 'row', gap: 8 }}>
          <Ionicons name="information-circle-outline" size={14} color={colors.inkSoft} style={{ marginTop: 1 }} />
          <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17, flex: 1 }}>
            <Text style={{ fontWeight: '700', color: colors.subtle }}>Englobamento:</Text>
            {' '}se a tua taxa marginal de IRS for inferior a 28%, somar estas mais-valias ao rendimento colectável pode ser mais vantajoso. Consulta sempre um fiscalista.
          </Text>
        </View>
      )}

      {/* Ações/ETF: exclusão parcial ou possível englobamento obrigatório */}
      {result.regime === 'taxa_28' && (result.exclusao > 0 || result.curtoPrazo) && (
        <View style={{ marginTop: 10, backgroundColor: colors.surfaceMuted, borderRadius: 12, padding: 12, flexDirection: 'row', gap: 8 }}>
          <Ionicons name="information-circle-outline" size={14} color={colors.inkSoft} style={{ marginTop: 1 }} />
          <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17, flex: 1 }}>
            {result.exclusao > 0
              ? `Detido há 2 anos ou mais: ${Math.round(result.exclusao * 100)}% do ganho fica fora do imposto.`
              : 'Menos de 365 dias: pode ter englobamento obrigatório se estiver no último escalão de IRS.'}
            {' '}Informação geral, não substitui um contabilista.
          </Text>
        </View>
      )}

      {/* Nota menos-valia */}
      {isMenosValia && (
        <View style={{ marginTop: 14, backgroundColor: colors.surfaceMuted, borderRadius: 12, padding: 12, flexDirection: 'row', gap: 8 }}>
          <Ionicons name="information-circle-outline" size={14} color={colors.inkSoft} style={{ marginTop: 1 }} />
          <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17, flex: 1 }}>
            <Text style={{ fontWeight: '700', color: colors.subtle }}>Menos-valia:</Text>
            {' '}declara no Anexo G mesmo com prejuízo — podes compensar com lucros do mesmo ano ou nos próximos 5 anos fiscais.
          </Text>
        </View>
      )}
    </View>
  )
}

// ── Componente principal ───────────────────────────────────────────────────

export default function SimuladorMaisValias() {
  // Regra única do resultado (lib/portfolioGroups.ts): "—" quando desconhecido.
  const results = usePortfolioResults()
  const { data } = results.portfolio
  const isLoading = results.isLoading
  const positions: PortfolioPos[] = (data?.assets ?? []) as PortfolioPos[]

  const [selectedId,      setSelectedId]      = useState<string | null>(null)
  const [unitsToSell,     setUnitsToSell]     = useState(0)
  const [acquisitionDate, setAcquisitionDate] = useState(new Date('2024-01-01'))
  const [showDatePicker,  setShowDatePicker]  = useState(false)

  const pos          = positions.find((p) => p.id === selectedId) ?? null
  const pricePerUnit = pos && pos.units > 0 ? pos.current_value / pos.units : 0
  const isCrypto     = pos?.asset_type === 'CRYPTO'
  const step         = isCrypto ? 0.001 : 1
  const decimals     = isCrypto ? 3 : 2

  // Custo por unidade pela regra única (lotes completos → custo dos lotes; sem
  // lotes → capital investido; lotes parciais → desconhecido). Antes usava o
  // `avg_price` do ativo, que pode estar a 0 e inventava um ganho de 100%.
  const posCost  = pos ? results.byId.get(pos.id)?.cost ?? null : null
  const unitCost = pos && posCost !== null && pos.units > 0 ? posCost / pos.units : null

  const result = useMemo(
    () => pos && unitsToSell > 0 && unitCost !== null
      ? calcularImpostoMaisValias(pos.asset_type, unitsToSell, unitCost, pricePerUnit, acquisitionDate)
      : null,
    [pos, unitsToSell, unitCost, pricePerUnit, acquisitionDate],
  )

  function selectPosition(p: PortfolioPos) {
    setSelectedId(p.id)
    setUnitsToSell(parseFloat(p.units.toFixed(p.asset_type === 'CRYPTO' ? 3 : 2)))
  }

  function decrement() {
    setUnitsToSell((v) => parseFloat(Math.max(step, parseFloat((v - step).toFixed(3))).toFixed(3)))
  }
  function increment() {
    if (!pos) return
    setUnitsToSell((v) => parseFloat(Math.min(pos.units, parseFloat((v + step).toFixed(3))).toFixed(3)))
  }

  return (
    <View style={{ gap: 14 }}>

      {/* ── PositionPicker ──────────────────────────────────────────────── */}
      {isLoading ? (
        <ActivityIndicator color={colors.accent} style={{ paddingVertical: 20 }} />
      ) : positions.length === 0 ? (
        <Text style={{ color: colors.inkSoft, fontSize: 13, textAlign: 'center', paddingVertical: 20, lineHeight: 20 }}>
          Sem posições no portfólio.{'\n'}Adiciona ativos no separador Investimentos.
        </Text>
      ) : (
        <>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' }}>
            Seleciona o ativo
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingRight: 4 }}
          >
            {positions.map((p) => (
              <PositionCard key={p.id} position={p} resultPct={results.byId.get(p.id)?.resultPct ?? null} selected={p.id === selectedId} onPress={() => selectPosition(p)} />
            ))}
          </ScrollView>
        </>
      )}

      {/* ── Stepper + DatePicker (apenas com posição selecionada) ────────── */}
      {pos && (
        <>
          {/* Stepper de unidades */}
          <View style={{
            backgroundColor: colors.surfaceMuted, borderRadius: 16,
            borderWidth: 1, borderColor: colors.line, padding: 14, gap: 10,
          }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' }}>
              Unidades a vender
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <TouchableOpacity
                onPress={decrement}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
                style={{
                  width: 42, height: 42, backgroundColor: colors.canvas, borderRadius: 10,
                  alignItems: 'center', justifyContent: 'center',
                  borderWidth: 1, borderColor: colors.line,
                }}
              >
                <Text style={{ color: colors.subtle, fontSize: 22, lineHeight: 24 }}>−</Text>
              </TouchableOpacity>

              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text style={{ color: colors.accent, fontSize: 20, fontWeight: '700' }}>
                  {unitsToSell.toFixed(decimals)}
                </Text>
                <Text style={{ color: colors.inkSoft, fontSize: 10, marginTop: 2 }}>
                  de {pos.units.toFixed(decimals)} {pos.ticker}
                </Text>
              </View>

              <TouchableOpacity
                onPress={increment}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                style={{
                  width: 42, height: 42, backgroundColor: colors.canvas, borderRadius: 10,
                  alignItems: 'center', justifyContent: 'center',
                  borderWidth: 1, borderColor: colors.line,
                }}
              >
                <Text style={{ color: colors.accent, fontSize: 22, lineHeight: 24 }}>+</Text>
              </TouchableOpacity>
            </View>
            {pricePerUnit > 0 && (
              <Text style={{ color: colors.inkSoft, fontSize: 11, textAlign: 'center' }}>
                Venda estimada: {fmt(pricePerUnit * unitsToSell)}
              </Text>
            )}
          </View>

          {/* Data de compra */}
          <TouchableOpacity
            onPress={() => setShowDatePicker(true)}
            style={{
              backgroundColor: colors.surfaceMuted, borderRadius: 16,
              borderWidth: 1, borderColor: colors.line, padding: 14,
              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            }}
          >
            <View>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 5 }}>
                Data de compra
              </Text>
              <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '600' }}>
                {acquisitionDate.toLocaleDateString('pt-PT')}
              </Text>
              {isCrypto && result && (
                <Text style={{
                  fontSize: 11, marginTop: 4, fontWeight: '600',
                  color: result.regime === 'isento_cripto_365' ? colors.accent : colors.warningText,
                }}>
                  {result.diasDetidos} dias detidos
                  {result.regime === 'isento_cripto_365' ? ' · Isento ✓' : ' · Tributável'}
                </Text>
              )}
            </View>
            <Ionicons name="calendar-outline" size={20} color={colors.inkSoft} />
          </TouchableOpacity>

          {showDatePicker && (
            <CrossDateTimePicker
              value={acquisitionDate}
              mode="date"
              maximumDate={new Date()}
              onChange={(_, date) => {
                setShowDatePicker(false)
                if (date) setAcquisitionDate(date)
              }}
            />
          )}
        </>
      )}

      {/* ── ResultCard ──────────────────────────────────────────────────── */}
      {result && <ResultCard result={result} />}

      {pos && unitCost === null && (
        <View style={{ backgroundColor: colors.warningSoft, borderColor: colors.warningLine, borderWidth: 1, borderRadius: 14, padding: 14, flexDirection: 'row', gap: 8 }}>
          <Ionicons name="alert-circle-outline" size={16} color={colors.warningText} />
          <Text style={{ color: colors.warningText, fontSize: 12, lineHeight: 18, flex: 1 }}>
            Faltam lotes para calcular o custo desta posição. Regista as compras em falta nos lotes do ativo para simular o imposto.
          </Text>
        </View>
      )}

      {!pos && positions.length > 0 && (
        <Text style={{ color: colors.inkSoft, fontSize: 11, textAlign: 'center' }}>
          ↑ Seleciona um ativo para iniciar a simulação
        </Text>
      )}

    </View>
  )
}
