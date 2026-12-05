import { View, Text, TouchableOpacity } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { usePlan, PLAN_NAMES, FOUNDER_SLOTS } from '../../hooks/usePlan'
import { SHOW_PRICING } from '../../lib/config'
import { colors } from '../../lib/theme'

interface Props {
  children: React.ReactNode
  feature: string          // descrição da funcionalidade bloqueada
  requiredPlan?: 'PRO' | 'FOUNDER'
  onUpgrade?: () => void
}

const PLAN_RANK = { FREE: 0, PRO: 1, FOUNDER: 2 }

export default function PlanGate({ children, feature, requiredPlan = 'PRO', onUpgrade }: Props) {
  const plan = usePlan()

  // Com SHOW_PRICING desligado (testes) não bloqueia nada nem mostra planos.
  const hasAccess = !SHOW_PRICING || PLAN_RANK[plan.plan] >= PLAN_RANK[requiredPlan]

  if (hasAccess) return <>{children}</>

  return (
    <View className="flex-1 items-center justify-center px-8 py-16">
      <View className="w-16 h-16 bg-surface rounded-2xl items-center justify-center mb-4">
        <Ionicons name="lock-closed" size={28} color={colors.warning} />
      </View>

      <Text className="text-ink text-lg font-bold text-center mb-2">
        Funcionalidade {PLAN_NAMES[requiredPlan]}
      </Text>
      <Text className="text-muted text-sm text-center mb-6 leading-5">
        {feature} está disponível no plano{' '}
        <Text className="text-warning font-semibold">{PLAN_NAMES[requiredPlan]}</Text>
        {' '}ou superior.
      </Text>

      {/* Plano Founder em destaque */}
      <View className="w-full bg-warning-soft border border-warning-line rounded-2xl p-4 mb-4">
        <View className="flex-row items-center gap-2 mb-2">
          <Text className="text-lg">⭐</Text>
          <Text className="text-warning font-bold">Plano Founder</Text>
          <View className="bg-warning rounded-full px-2 py-0.5 ml-auto">
            <Text className="text-on-brand text-xs font-bold">VITALÍCIO</Text>
          </View>
        </View>
        <Text className="text-warning-text text-xs leading-4 mb-3">
          Acesso 100% premium para sempre. Apenas {FOUNDER_SLOTS} vagas disponíveis para os primeiros membros.
        </Text>
        <TouchableOpacity
          className="bg-warning rounded-xl py-3 items-center"
          onPress={onUpgrade}
        >
          <Text className="text-ink font-bold text-sm">Quero ser Founder ⭐</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={onUpgrade} className="py-2">
        <Text className="text-subtle text-xs underline">Ver todos os planos</Text>
      </TouchableOpacity>
    </View>
  )
}
