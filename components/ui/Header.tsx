import { useState } from 'react'
import { View, Text, TouchableOpacity } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { supabase } from '../../lib/supabase'
import { usePlan } from '../../hooks/usePlan'
import { useNotifications } from '../../hooks/useNotifications'
import { colors } from '../../lib/theme'
import PlansModal from './PlansModal'
import { SHOW_PRICING } from '../../lib/config'

// Cabeçalho compacto da 1.9.0 (mesmo desenho do Início e do Investir): título
// do ecrã, subtítulo opcional por cima, e o sino das notificações. Sem logo nem
// "Olá, nome" (a saudação está só no Início) e sem roda dentada: as Definições
// estão no "Mais".
interface Props {
  title: string
  subtitle?: string
  showSignOut?: boolean
  rightElement?: React.ReactNode
  // Seta de voltar (ecrãs abertos a partir de "Mais").
  showBack?: boolean
  // Substitui o comportamento por omissão (voltar ao ecrã anterior).
  onBack?: () => void
}

// Sem histórico (ex.: app aberta diretamente num destes ecrãs), vai para "Mais".
function goBack() {
  if (router.canGoBack()) router.back()
  else router.navigate('/(tabs)/mais' as any)
}

const ROUND = {
  width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line,
  backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
} as const

export default function Header({ title, subtitle, showSignOut = false, rightElement, showBack = false, onBack }: Props) {
  const { t } = useTranslation()
  const plan = usePlan()
  const [showPlans, setShowPlans] = useState(false)
  const { unreadCount } = useNotifications()

  return (
    <>
      {SHOW_PRICING && <PlansModal visible={showPlans} onClose={() => setShowPlans(false)} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, backgroundColor: colors.canvas }}>
        {showBack && (
          <TouchableOpacity
            onPress={onBack ?? goBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('navigation.back')}
            style={ROUND}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
          </TouchableOpacity>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          {subtitle ? <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{subtitle}</Text> : null}
          <Text style={{ color: colors.ink, fontSize: 24, fontWeight: '700', letterSpacing: -0.4 }} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        </View>

        {rightElement}

        {SHOW_PRICING && (
          <TouchableOpacity
            onPress={() => setShowPlans(true)}
            style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: colors.accentSoft }}
          >
            <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700' }}>
              {plan.isFounder ? `Founder #${plan.founderNumber ?? '?'}` : plan.plan}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={() => router.push('/notificacoes' as any)}
          accessibilityRole="button"
          accessibilityLabel={t('dashboard.notifications')}
          style={ROUND}
        >
          <Ionicons name="notifications-outline" size={18} color={colors.ink} />
          {unreadCount > 0 && (
            <View style={{
              position: 'absolute', top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8,
              backgroundColor: colors.danger, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center',
              borderWidth: 1.5, borderColor: colors.surface,
            }}>
              <Text style={{ color: colors.onBrand, fontSize: 9, fontWeight: '700' }}>{unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>

        {showSignOut && (
          <TouchableOpacity onPress={() => supabase.auth.signOut()} accessibilityRole="button" style={ROUND}>
            <Ionicons name="log-out-outline" size={18} color={colors.ink} />
          </TouchableOpacity>
        )}
      </View>
    </>
  )
}

// Ação principal do ecrã, à direita do título (ex.: "Nova" no Orçamento).
export function HeaderAction({ label, onPress, icon = 'add', disabled = false }: {
  label: string; onPress: () => void; icon?: React.ComponentProps<typeof Ionicons>['name']; disabled?: boolean
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, opacity: disabled ? 0.5 : 1 }}
    >
      <Ionicons name={icon} size={16} color={colors.onBrand} />
      <Text style={{ color: colors.onBrand, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </TouchableOpacity>
  )
}
