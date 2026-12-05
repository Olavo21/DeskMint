import { View, Text, type ColorValue } from 'react-native'
import { Tabs, useSegments } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { colors } from '../../lib/theme'
import { ASSISTANT_CHAT_ENABLED } from '../../lib/config'

const TAB_COLOR_ACTIVE   = colors.accent
const TAB_COLOR_INACTIVE = colors.subtle
const TAB_BG             = colors.surface
const TAB_LABEL_SIZE     = 11

// Ecrãs que saíram da barra e se abrem a partir de "Mais". Continuam dentro das
// Tabs (href: null): mantêm o estado quando se muda de separador, e os URLs
// (/(tabs)/creditos, …) não mudaram.
const MORE_SCREENS = ['creditos', 'comissoes', 'relatorios', 'fiscal', 'ferramentas'] as const

// Num destes ecrãs nenhum separador visível está ativo: o "Mais" fica aceso,
// porque é de lá que se chega a eles.
function useOnMoreScreen(): boolean {
  const segments = useSegments() as string[]
  const last = segments[segments.length - 1]
  return (MORE_SCREENS as readonly string[]).includes(last)
}

function MoreIcon({ color }: { color: ColorValue }) {
  const active = useOnMoreScreen()
  return <Ionicons name="ellipsis-horizontal-circle-outline" size={22} color={active ? TAB_COLOR_ACTIVE : color} />
}

function MoreLabel({ color, label }: { color: ColorValue; label: string }) {
  const active = useOnMoreScreen()
  return (
    <Text style={{ color: active ? TAB_COLOR_ACTIVE : color, fontSize: TAB_LABEL_SIZE, marginTop: -2 }}>
      {label}
    </Text>
  )
}

export default function TabsLayout() {
  const { t } = useTranslation()

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        // "Voltar" (Android e o botão do cabeçalho) regressa ao ecrã anterior,
        // por exemplo de Créditos para Mais, e não para o Início.
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: TAB_BG,
            borderTopColor: colors.line,
            borderTopWidth: 1,
            paddingBottom: 6,
            height: 62,
            shadowColor: colors.ink,
            shadowOpacity: 0.08,
            shadowRadius: 12,
            elevation: 8,
          },
          tabBarActiveTintColor: TAB_COLOR_ACTIVE,
          tabBarInactiveTintColor: TAB_COLOR_INACTIVE,
          tabBarLabelStyle: { fontSize: TAB_LABEL_SIZE, marginTop: -2 },
          tabBarIconStyle: { marginBottom: -2 },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('navigation.dashboard'),
            tabBarIcon: ({ color }) => <Ionicons name="grid-outline" size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="orcamento"
          options={{
            title: t('navigation.budget'),
            tabBarIcon: ({ color }) => <Ionicons name="wallet-outline" size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="investimentos"
          options={{
            title: t('navigation.investments'),
            // "Investimentos" não cabe na barra a 11px (visto no build 23).
            tabBarLabel: t('navigation.investmentsTab'),
            tabBarIcon: ({ color }) => <Ionicons name="trending-up-outline" size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="assistente"
          options={{
            // Sem a conversa com o Sr. Mint (flag desligada) o separador não
            // aparece: ficam 4. As estatísticas que lá estavam estão no Investir.
            href: ASSISTANT_CHAT_ENABLED ? undefined : null,
            title: t('navigation.assistant'),
            tabBarIcon: ({ color }) => <Ionicons name="sparkles-outline" size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="mais"
          options={{
            title: t('navigation.more'),
            tabBarIcon: ({ color }) => <MoreIcon color={color} />,
            tabBarLabel: ({ color }) => <MoreLabel color={color} label={t('navigation.more')} />,
          }}
        />

        {/* Fora da barra; abrem-se a partir de "Mais". */}
        <Tabs.Screen name="creditos"    options={{ href: null, title: t('navigation.credits') }} />
        <Tabs.Screen name="comissoes"   options={{ href: null, title: t('navigation.commissions') }} />
        <Tabs.Screen name="relatorios"  options={{ href: null, title: t('navigation.reports') }} />
        <Tabs.Screen name="fiscal"      options={{ href: null, title: t('navigation.tax') }} />
        <Tabs.Screen name="ferramentas" options={{ href: null, title: t('navigation.tools') }} />
      </Tabs>
    </View>
  )
}
