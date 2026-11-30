import { useState } from 'react'
import { View, Text, Image, TouchableOpacity } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../stores/authStore'
import { supabase } from '../../lib/supabase'
import { usePlan } from '../../hooks/usePlan'
import { useNotifications } from '../../hooks/useNotifications'
import PlansModal from './PlansModal'
import { SHOW_PRICING } from '../../lib/config'

// eslint-disable-next-line @typescript-eslint/no-var-requires
const logoIcon = require('../../assets/logo-icon.png')

interface Props {
  title?: string
  subtitle?: string
  showSignOut?: boolean
  rightElement?: React.ReactNode
  // Seta de voltar à esquerda do logo (ecrãs abertos a partir de "Mais").
  showBack?: boolean
  // Substitui o comportamento por omissão (voltar ao ecrã anterior).
  onBack?: () => void
}

// Sem histórico (ex.: app aberta diretamente num destes ecrãs), vai para "Mais".
function goBack() {
  if (router.canGoBack()) router.back()
  else router.navigate('/(tabs)/mais' as any)
}

export default function Header({ title, subtitle, showSignOut = false, rightElement, showBack = false, onBack }: Props) {
  const { t } = useTranslation()
  const profile = useAuthStore((s) => s.profile)
  const plan = usePlan()
  const [showPlans, setShowPlans] = useState(false)
  const { unreadCount } = useNotifications()

  return (
    <>
    {SHOW_PRICING && <PlansModal visible={showPlans} onClose={() => setShowPlans(false)} />}
    <View
      className="flex-row items-center justify-between px-4 pt-2 pb-3"
      style={{ borderBottomWidth: 1, borderBottomColor: '#0f766e', backgroundColor: '#115e59' }}
    >
      {/* Logo + nome */}
      <View className="flex-row items-center gap-2.5">
        {showBack && (
          <TouchableOpacity
            onPress={onBack ?? goBack}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('navigation.back')}
          >
            <Ionicons name="arrow-back" size={20} color="#ccfbef" />
          </TouchableOpacity>
        )}
        {logoIcon ? (
          <Image source={logoIcon} style={{ width: 36, height: 36 }} resizeMode="contain" />
        ) : (
          <View className="w-9 h-9 rounded-xl items-center justify-center" style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}>
            <Text className="text-white font-bold text-base">D</Text>
          </View>
        )}
        <View>
          <Text className="text-white font-bold text-base leading-5">DeskMint</Text>
          {(subtitle || profile?.name) && (
            <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 12, lineHeight: 16 }}>
              {subtitle ?? `Olá, ${profile?.name?.split(' ')[0]}`}
            </Text>
          )}
        </View>
      </View>

      {/* Direita — notificações + plano + sair */}
      <View className="flex-row items-center gap-2">
        {rightElement}
        {/* Definições */}
        <TouchableOpacity
          onPress={() => router.push('/definicoes' as any)}
          className="w-8 h-8 rounded-full items-center justify-center"
          style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' }}
        >
          <Ionicons name="settings-outline" size={16} color="#ccfbef" />
        </TouchableOpacity>

        {/* Sino de notificações inteligentes */}
        <TouchableOpacity
          onPress={() => router.push('/notificacoes' as any)}
          className="w-8 h-8 rounded-full items-center justify-center"
          style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' }}
        >
          <Ionicons name="notifications-outline" size={16} color="#ccfbef" />
          {unreadCount > 0 && (
            <View
              className="absolute items-center justify-center"
              style={{
                top: -2, right: -2, minWidth: 16, height: 16, borderRadius: 8,
                backgroundColor: '#ef4444', paddingHorizontal: 3,
                borderWidth: 1.5, borderColor: '#115e59',
              }}
            >
              <Text style={{ color: 'white', fontSize: 9, fontWeight: '700' }}>{unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
        {/* Badge de plano: abre o PlansModal, por isso só com SHOW_PRICING.
            O selo Founder fica nas Definições. */}
        {SHOW_PRICING && (
        <TouchableOpacity
          onPress={() => setShowPlans(true)}
          className="rounded-full px-2.5 py-1 flex-row items-center gap-1"
          style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }}
        >
          {plan.isFounder && <Text style={{ fontSize: 10 }}>⭐</Text>}
          <Text style={{ color: '#ccfbef', fontSize: 10, fontWeight: '700' }}>
            {plan.isFounder ? `Founder #${plan.founderNumber ?? '?'}` : plan.plan}
          </Text>
        </TouchableOpacity>
        )}
        {showSignOut && (
          <TouchableOpacity
            onPress={() => supabase.auth.signOut()}
            className="w-8 h-8 rounded-full items-center justify-center"
            style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' }}
          >
            <Ionicons name="log-out-outline" size={16} color="#ccfbef" />
          </TouchableOpacity>
        )}
      </View>
    </View>
    </>
  )
}
