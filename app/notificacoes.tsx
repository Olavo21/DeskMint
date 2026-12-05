import { useEffect } from 'react'
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useNotifications, type DmNotification } from '../hooks/useNotifications'
import { colors } from '../lib/theme'

const TYPE_COLOR: Record<string, string> = {
  warning: colors.warning,
  info:    colors.wants,
  success: colors.accent,
}

const TYPE_BG: Record<string, string> = {
  warning: colors.warningSoft,
  info:    colors.wantsSoft,
  success: colors.accentSoft,
}

const TYPE_ICON: Record<string, string> = {
  warning: 'warning-outline',
  info:    'information-circle-outline',
  success: 'checkmark-circle-outline',
}

function NotificationCard({ item }: { item: DmNotification }) {
  const color = TYPE_COLOR[item.type] ?? colors.muted
  const bg    = TYPE_BG[item.type]   ?? colors.surface
  const icon  = TYPE_ICON[item.type] ?? 'notifications-outline'
  const date  = new Date(item.created_at)
  const label = date.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })

  return (
    <View
      style={{
        backgroundColor: bg,
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
        borderLeftWidth: 3,
        borderLeftColor: color,
        opacity: item.is_read ? 0.65 : 1,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <Ionicons name={icon as any} size={16} color={color} />
        <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '700', flex: 1 }}>
          {item.title}
        </Text>
        <Text style={{ color: colors.subtle, fontSize: 11 }}>{label}</Text>
      </View>
      <Text style={{ color: colors.inkSoft, fontSize: 12, lineHeight: 18 }}>{item.message}</Text>
    </View>
  )
}

export default function NotificacoesScreen() {
  const { data: notifications = [], isLoading, markAllRead } = useNotifications()

  useEffect(() => {
    markAllRead.mutate()
  }, [])

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* Cabeçalho compacto, como o components/ui/Header (sem o sino: é este ecrã). */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 }}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.navigate('/(tabs)' as any))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="arrow-back" size={18} color={colors.ink} />
        </TouchableOpacity>
        <Text style={{ color: colors.ink, fontSize: 24, fontWeight: '700', letterSpacing: -0.4, flex: 1 }} accessibilityRole="header">
          Notificações
        </Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 60 }} />
      ) : notifications.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, opacity: 0.5 }}>
          <Ionicons name="notifications-off-outline" size={44} color={colors.subtle} />
          <Text style={{ color: colors.muted, fontSize: 14 }}>Sem notificações</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {notifications.map((n) => (
            <NotificationCard key={n.id} item={n} />
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  )
}
