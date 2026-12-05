import { View, Text, TouchableOpacity } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../stores/authStore'
import { useNotifications } from '../../hooks/useNotifications'
import { appLocale } from '../../utils/format'
import { colors } from '../../lib/theme'

// Cabeçalho compacto do Início: data, saudação e notificações. As Definições
// estão no "Mais", por isso aqui não há roda dentada. Os outros ecrãs continuam
// com o Header até ao passo do cabeçalho compacto.
export default function HomeHeader() {
  const { t, i18n } = useTranslation()
  const profile = useAuthStore((s) => s.profile)
  const { unreadCount } = useNotifications()

  const raw = new Intl.DateTimeFormat(appLocale(i18n.language), {
    weekday: 'long', day: 'numeric', month: 'long',
  }).format(new Date())
  const today = raw.charAt(0).toUpperCase() + raw.slice(1)
  // Sem nome, ou com o email no lugar do nome (quem não preencheu o nome no
  // registo), mostra só "Olá".
  const rawName = profile?.name?.trim() ?? ''
  const firstName = rawName && !rawName.includes('@') ? rawName.split(' ')[0] : null

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, paddingBottom: 4, paddingHorizontal: 4 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 13, color: colors.muted }}>{today}</Text>
        <Text style={{ fontSize: 24, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 }} numberOfLines={1}>
          {firstName ? t('dashboard.greeting', { name: firstName }) : t('dashboard.greetingNoName')}
        </Text>
      </View>
      <TouchableOpacity
        onPress={() => router.push('/notificacoes' as any)}
        accessibilityRole="button"
        accessibilityLabel={t('dashboard.notifications')}
        style={{
          width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line,
          backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Ionicons name="notifications-outline" size={20} color={colors.ink} />
        {unreadCount > 0 && (
          <View style={{
            position: 'absolute', top: 6, right: 6, minWidth: 16, height: 16, borderRadius: 8,
            backgroundColor: colors.danger, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center',
            borderWidth: 1.5, borderColor: colors.surface,
          }}>
            <Text style={{ color: colors.onBrand, fontSize: 9, fontWeight: '700' }}>{unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  )
}
