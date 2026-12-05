import React, { useState, useMemo } from 'react'
import { View, Text, ActivityIndicator } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { usePortfolio } from '../../hooks/usePortfolio'
import {
  calcWeightedRate,
  projectFIRE,
  type ProjectionPoint,
  type ProjectionResult,
} from '../../utils/fireMath'
import { fmt, fmt2, pct } from '../../utils/format'
import StepperInput from '../ui/StepperInput'
import { colors } from '../../lib/theme'

type IoniconName = React.ComponentProps<typeof Ionicons>['name']

const MILESTONE_AGES = [30, 35, 40, 45, 50, 55, 60]

// ── VerdictCard ────────────────────────────────────────────────────────────

const VerdictCard = React.memo(function VerdictCard({ result, targetAge, despesa }: {
  result:    ProjectionResult
  targetAge: number
  despesa:   number
}) {
  const ok          = result.reachedByTargetAge
  const mainColor   = ok ? colors.accent : colors.warning
  const bgColor     = ok ? colors.accentSoft : colors.warningSoft
  const borderColor = ok ? colors.line : colors.warningLine
  const icon: IoniconName = ok ? 'checkmark-circle' : 'alert-circle-outline'

  return (
    <View style={{ backgroundColor: bgColor, borderRadius: 20, borderWidth: 1, borderColor, padding: 20, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: mainColor + '20', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={20} color={mainColor} />
        </View>
        <Text style={{ color: mainColor, fontSize: 14, fontWeight: '800', flex: 1, lineHeight: 20 }}>
          {ok ? 'Independência Financeira Garantida ✓' : 'Meta não atingida ao ritmo atual'}
        </Text>
      </View>

      {ok ? (
        <Text style={{ color: colors.subtle, fontSize: 13, lineHeight: 21 }}>
          Ao ritmo atual, atinges a Independência Financeira aos{' '}
          <Text style={{ color: colors.accent, fontWeight: '700' }}>{result.fireAge} anos</Text>
          {' '}com um portfólio de{' '}
          <Text style={{ color: colors.accent, fontWeight: '700' }}>{fmt(result.valueAtTargetAge)}</Text>
          , cobrindo os teus <Text style={{ color: colors.accent, fontWeight: '700' }}>{fmt2(despesa)}/mês</Text>
          {' '}na reforma (retirada segura de {fmt2(result.monthlyWithdrawal)}/mês).
        </Text>
      ) : (
        <Text style={{ color: colors.subtle, fontSize: 13, lineHeight: 21 }}>
          Aos <Text style={{ color: colors.warning, fontWeight: '700' }}>{targetAge} anos</Text>
          , o teu portfólio estará em{' '}
          <Text style={{ color: colors.warning, fontWeight: '700' }}>{fmt(result.valueAtTargetAge)}</Text>
          {' '}(meta: <Text style={{ color: colors.warning, fontWeight: '700' }}>{fmt(result.fireNumber)}</Text>
          ).{result.neededMonthlyContrib
            ? ` Para atingires a IF aos ${targetAge} anos, precisas de ajustar o aporte para ${fmt(result.neededMonthlyContrib)}/mês.`
            : ' Considera aumentar o aporte mensal ou estender o prazo.'}
        </Text>
      )}

      <View style={{ backgroundColor: colors.canvas, borderRadius: 14, padding: 14, gap: 8 }}>
        {[
          { label: 'Número FIRE',         value: fmt(result.fireNumber),         color: colors.ink },
          { label: 'Retirada segura/mês', value: fmt2(result.monthlyWithdrawal), color: colors.accent },
          { label: `Valor aos ${targetAge} anos`, value: fmt(result.valueAtTargetAge), color: ok ? colors.accent : colors.warning },
          ...(result.fireAge            ? [{ label: 'Ano de IF projetado', value: `${result.fireAge} anos`,             color: colors.accent }] : []),
          ...(result.neededMonthlyContrib ? [{ label: 'Aporte sugerido',   value: `${fmt(result.neededMonthlyContrib)}/mês`, color: colors.warning }] : []),
        ].map((row, i, arr) => (
          <View key={row.label}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 }}>
              <Text style={{ color: colors.inkSoft, fontSize: 12 }}>{row.label}</Text>
              <Text style={{ color: row.color, fontSize: 13, fontWeight: '700' }}>{row.value}</Text>
            </View>
            {i < arr.length - 1 && <View style={{ height: 1, backgroundColor: colors.surfaceMuted, marginTop: 6 }} />}
          </View>
        ))}
      </View>
    </View>
  )
})

// ── MilestonesTable ────────────────────────────────────────────────────────

const MilestonesTable = React.memo(function MilestonesTable({ points, currentAge, fireAge }: {
  points:     ProjectionPoint[]
  currentAge: number
  fireAge:    number | null
}) {
  const milestones = useMemo(
    () => MILESTONE_AGES
      .filter((age) => age > currentAge && age <= currentAge + 50)
      .map((age)    => points.find((p) => p.age === age))
      .filter((p): p is ProjectionPoint => !!p),
    [points, currentAge],
  )

  if (milestones.length === 0) return null

  return (
    <View style={{ backgroundColor: colors.surfaceMuted, borderRadius: 20, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', backgroundColor: colors.canvas, paddingHorizontal: 16, paddingVertical: 10, gap: 4 }}>
        <Text style={{ color: colors.inkSoft, fontSize: 10, fontWeight: '700', width: 40 }}>IDADE</Text>
        <Text style={{ color: colors.inkSoft, fontSize: 10, fontWeight: '700', flex: 1, textAlign: 'right' }}>INVESTIDO</Text>
        <Text style={{ color: colors.inkSoft, fontSize: 10, fontWeight: '700', flex: 1, textAlign: 'right' }}>TOTAL C/ JUROS</Text>
        <Text style={{ color: colors.inkSoft, fontSize: 10, fontWeight: '700', width: 44, textAlign: 'right' }}>MULT.</Text>
      </View>

      {milestones.map((p, i) => {
        const mult   = p.capitalInvested > 0 ? p.totalValue / p.capitalInvested : 1
        const isFire = fireAge !== null && p.age === fireAge
        const juros  = p.totalValue - p.capitalInvested
        const rowBg  = isFire ? colors.accentSoft : i % 2 === 0 ? colors.surfaceMuted : colors.surfaceMuted

        return (
          <View key={p.age} style={{ backgroundColor: rowBg, borderTopWidth: 1, borderTopColor: colors.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 11, gap: 4 }}>
              <View style={{ width: 40, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ color: isFire ? colors.accent : colors.ink, fontSize: 13, fontWeight: isFire ? '800' : '600' }}>
                  {p.age}
                </Text>
                {isFire && <Text style={{ fontSize: 10 }}>🎯</Text>}
              </View>
              <Text style={{ flex: 1, color: colors.muted, fontSize: 12, textAlign: 'right' }} numberOfLines={1}>
                {fmt(p.capitalInvested)}
              </Text>
              <Text style={{ flex: 1, color: colors.accent, fontSize: 12, fontWeight: '700', textAlign: 'right' }} numberOfLines={1}>
                {fmt(p.totalValue)}
              </Text>
              <Text style={{ width: 44, color: mult >= 2 ? colors.accent : colors.subtle, fontSize: 12, fontWeight: '700', textAlign: 'right' }}>
                ×{mult.toFixed(1)}
              </Text>
            </View>
            {juros > 0 && (
              <View style={{ height: 2, marginHorizontal: 16, marginBottom: 8, backgroundColor: colors.canvas, borderRadius: 2, flexDirection: 'row', overflow: 'hidden' }}>
                <View style={{ flex: p.capitalInvested / p.totalValue, backgroundColor: colors.track }} />
                <View style={{ flex: juros / p.totalValue, backgroundColor: colors.accent }} />
              </View>
            )}
          </View>
        )
      })}

      <View style={{ paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 10, height: 3, backgroundColor: colors.track, borderRadius: 1 }} />
          <Text style={{ color: colors.inkSoft, fontSize: 10 }}>Capital investido</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 10, height: 3, backgroundColor: colors.accent, borderRadius: 1 }} />
          <Text style={{ color: colors.inkSoft, fontSize: 10 }}>Juros compostos</Text>
        </View>
      </View>
    </View>
  )
})

// ── Componente principal ───────────────────────────────────────────────────

export default function MotorFIRE() {
  const { data, isLoading } = usePortfolio()

  const [aporte,     setAporte]     = useState(400)
  const [idadeAtual, setIdadeAtual] = useState(25)
  const [idadeAlvo,  setIdadeAlvo]  = useState(55)
  const [despesa,    setDespesa]    = useState(1200)

  // Referência estável para evitar falsos disparos do useMemo durante o loading
  const assets         = useMemo(() => data?.assets ?? [], [data])
  const portfolioValue = data?.totalValue ?? 0

  const weightedRate = useMemo(() => calcWeightedRate(assets), [assets])

  const result = useMemo(
    () => projectFIRE(portfolioValue, aporte, weightedRate, despesa, idadeAtual, idadeAlvo),
    [portfolioValue, aporte, weightedRate, despesa, idadeAtual, idadeAlvo],
  )

  return (
    <View style={{ gap: 14 }}>

      {/* ── Snapshot do portfólio ─────────────────────────────────────── */}
      {isLoading ? (
        <ActivityIndicator color={colors.accent} style={{ paddingVertical: 20 }} />
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, backgroundColor: colors.accentSoft, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14 }}>
            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 5 }}>
              Portfólio atual
            </Text>
            <Text style={{ color: colors.accent, fontSize: 18, fontWeight: '800' }} numberOfLines={1} adjustsFontSizeToFit>
              {fmt(portfolioValue)}
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14 }}>
            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 5 }}>
              Taxa ponderada
            </Text>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '800' }}>
              {pct(weightedRate)}
              <Text style={{ color: colors.inkSoft, fontSize: 11, fontWeight: '400' }}> /ano</Text>
            </Text>
            {assets.length === 0 && (
              <Text style={{ color: colors.inkSoft, fontSize: 10, marginTop: 3 }}>padrão (portfólio vazio)</Text>
            )}
          </View>
        </View>
      )}

      {/* ── Steppers ──────────────────────────────────────────────────── */}
      <View style={{ backgroundColor: colors.surfaceMuted, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12 }}>
        <Text style={{ color: colors.inkSoft, fontSize: 10, fontWeight: '600', letterSpacing: 1.5, textTransform: 'uppercase' }}>
          Parâmetros
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StepperInput label="Aporte mensal"   value={aporte}  step={50}  min={0}   max={10000} suffix="€"     onChange={setAporte}  labelUppercase buttonWidth={36} />
          <StepperInput label="Despesa reforma" value={despesa} step={100} min={200} max={10000} suffix="€"     onChange={setDespesa} labelUppercase buttonWidth={36} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StepperInput
            label="Idade atual" value={idadeAtual} step={1} min={18} max={70} suffix=" anos"
            onChange={(v) => { setIdadeAtual(v); if (v >= idadeAlvo) setIdadeAlvo(v + 5) }}
            labelUppercase buttonWidth={36}
          />
          <StepperInput
            label="Idade alvo" value={idadeAlvo} step={1} min={idadeAtual + 1} max={90} suffix=" anos"
            onChange={setIdadeAlvo}
            labelUppercase buttonWidth={36}
          />
        </View>
        <View style={{ backgroundColor: colors.canvas, borderRadius: 10, padding: 10, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.inkSoft, fontSize: 11 }}>Número FIRE</Text>
          <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700' }}>{fmt(result.fireNumber)}</Text>
        </View>
      </View>

      {/* ── VerdictCard ───────────────────────────────────────────────── */}
      <VerdictCard result={result} targetAge={idadeAlvo} despesa={despesa} />

      {/* ── MilestonesTable ───────────────────────────────────────────── */}
      <View>
        <Text style={{ color: colors.inkSoft, fontSize: 10, fontWeight: '600', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 10 }}>
          Marcos da projeção (50 anos)
        </Text>
        <MilestonesTable points={result.points} currentAge={idadeAtual} fireAge={result.fireAge} />
      </View>

      <Text style={{ color: colors.inkSoft, fontSize: 10, lineHeight: 15, textAlign: 'center' }}>
        * Projeção educativa com taxa de retorno estimada. Não constitui aconselhamento financeiro.
      </Text>

    </View>
  )
}
