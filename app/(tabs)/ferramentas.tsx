import Header from '../../components/ui/Header'
import { useState, useCallback } from 'react'
import { ScrollView, View, Text, TouchableOpacity, BackHandler } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import CalculadoraETF from '../../components/ferramentas/CalculadoraETF'
import QuizInvestidor from '../../components/ferramentas/QuizInvestidor'
import PesquisaAtivos from '../../components/ferramentas/PesquisaAtivos'
import SimuladorFIRE from '../../components/ferramentas/SimuladorFIRE'
import OtimizadorDebito from '../../components/ferramentas/OtimizadorDebito'
import MotorFIRE from '../../components/ferramentas/MotorFIRE'
import TrianguloFinanceiro from '../../components/ferramentas/TrianguloFinanceiro'
import { colors } from '../../lib/theme'

type Ferramenta = 'etf' | 'ativos' | 'quiz' | 'fire' | 'debito' | 'motor-fire' | 'triangulo'

const FERRAMENTAS: { key: Ferramenta; label: string; icon: string; desc: string; cor: string }[] = [
  {
    key:   'triangulo',
    label: 'Triângulo Financeiro',
    icon:  'triangle-outline',
    desc:  'Liquidez · Emergência · Investimento — rebalanceia em 3 passos',
    cor:   colors.accent,
  },
  {
    key:   'motor-fire',
    label: 'Motor FIRE',
    icon:  'flame-outline',
    desc:  'Projeção FIRE a 50 anos com taxa ponderada do teu portfólio real',
    cor:   colors.expense,
  },
  {
    key:   'fire',
    label: 'Simulador FIRE',
    icon:  'trending-up-outline',
    desc:  'Calcula em quantos anos atinges a tua Independência Financeira',
    cor:   colors.warning,
  },
  {
    key:   'debito',
    label: 'Otimizador de Débito',
    icon:  'git-compare-outline',
    desc:  'Amortizar ou investir o capital extra? A matemática decide.',
    cor:   colors.wants,
  },
  {
    key:   'etf',
    label: 'Calculadora ETF',
    icon:  'trending-up-outline',
    desc:  'Juros compostos, aportes mensais e evolução do portfólio',
    cor:   colors.accent,
  },
  {
    key:   'ativos',
    label: 'Pesquisa de Ativos',
    icon:  'search-outline',
    desc:  '37 ETFs e ações com histórico simulado e métricas',
    cor:   colors.wants,
  },
  {
    key:   'quiz',
    label: 'Quiz do Investidor',
    icon:  'shield-checkmark-outline',
    desc:  '5 perguntas para descobrir o teu perfil de risco',
    cor:   colors.warning,
  },
]

export default function FerramentasScreen() {
  const [ativa, setAtiva] = useState<Ferramenta | null>(null)

  const ferramenta = FERRAMENTAS.find((f) => f.key === ativa)

  // Botão de voltar do Android: com uma ferramenta aberta, volta à lista (como a
  // seta do cabeçalho), em vez de sair das Ferramentas. Só enquanto o ecrã está
  // focado, para não apanhar o voltar de outros separadores.
  useFocusEffect(
    useCallback(() => {
      if (!ativa) return
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setAtiva(null)
        return true
      })
      return () => sub.remove()
    }, [ativa]),
  )

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <Header title={ferramenta?.label ?? 'Ferramentas'} showBack onBack={ativa ? () => setAtiva(null) : undefined} />

      {/* Dentro de uma ferramenta, a seta do cabeçalho volta à lista. */}

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {!ativa && (
          <>
            <Text className="text-muted text-sm mb-4">
              Ferramentas de análise e simulação para os teus investimentos.
            </Text>

            <View className="gap-3">
              {FERRAMENTAS.map((f) => (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => setAtiva(f.key)}
                  className="flex-row items-center gap-4 bg-surface border border-line rounded-2xl p-4"
                >
                  <View
                    className="w-12 h-12 rounded-2xl items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: f.cor + '20', borderColor: f.cor + '40', borderWidth: 1 }}
                  >
                    <Ionicons name={f.icon as 'search-outline'} size={22} color={f.cor} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-ink-soft font-semibold">{f.label}</Text>
                    <Text className="text-muted text-sm mt-0.5">{f.desc}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.inkSoft} />
                </TouchableOpacity>
              ))}
            </View>

            <View className="mt-6 bg-surface/50 border border-line/50 rounded-xl p-4">
              <View className="flex-row items-center gap-2 mb-2">
                <Ionicons name="information-circle-outline" size={14} color={colors.inkSoft} />
                <Text className="text-subtle text-xs font-semibold">Aviso</Text>
              </View>
              <Text className="text-subtle text-xs leading-5">
                Estas ferramentas são meramente educativas e informativas. Não constituem aconselhamento financeiro profissional. Consulta sempre um especialista antes de tomar decisões de investimento.
              </Text>
            </View>
          </>
        )}

        {ativa === 'triangulo'   && <TrianguloFinanceiro />}
        {ativa === 'motor-fire' && <MotorFIRE />}
        {ativa === 'fire'       && <SimuladorFIRE />}
        {ativa === 'debito'     && <OtimizadorDebito />}
        {ativa === 'etf'      && <CalculadoraETF />}
        {ativa === 'ativos'   && <PesquisaAtivos />}
        {ativa === 'quiz'     && <QuizInvestidor />}
      </ScrollView>
    </SafeAreaView>
  )
}
