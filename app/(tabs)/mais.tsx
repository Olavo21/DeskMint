import { ScrollView, View, Text, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import Header from '../../components/ui/Header'
import { FISCAL_SCREEN_ENABLED } from '../../lib/config'
import { colors, sectorColors } from '../../lib/theme'

// Hub dos ecrãs que saíram da barra inferior. Créditos, Comissões, Relatórios,
// Fiscal e Ferramentas continuam a ser separadores (escondidos, href: null),
// por isso mantêm o estado. Definições é um ecrã da Stack da raiz.
type Entry = {
  key: string
  route: string
  icon: React.ComponentProps<typeof Ionicons>['name']
  titleKey: string
  descKey: string
  color: string
}

const ALL_ENTRIES: Entry[] = [
  { key: 'creditos',    route: '/(tabs)/creditos',    icon: 'card-outline',             titleKey: 'navigation.credits',     descKey: 'more.creditsDesc',     color: sectorColors.finance },
  { key: 'comissoes',   route: '/(tabs)/comissoes',   icon: 'checkmark-circle-outline', titleKey: 'navigation.commissions', descKey: 'more.commissionsDesc', color: colors.accent },
  { key: 'relatorios',  route: '/(tabs)/relatorios',  icon: 'bar-chart-outline',        titleKey: 'navigation.reports',     descKey: 'more.reportsDesc',     color: colors.wants },
  { key: 'fiscal',      route: '/(tabs)/fiscal',      icon: 'receipt-outline',          titleKey: 'navigation.tax',         descKey: 'more.taxDesc',         color: colors.warning },
  { key: 'ferramentas', route: '/(tabs)/ferramentas', icon: 'construct-outline',        titleKey: 'navigation.tools',       descKey: 'more.toolsDesc',       color: sectorColors.industrial },
  { key: 'definicoes',  route: '/definicoes',         icon: 'settings-outline',         titleKey: 'navigation.settings',    descKey: 'more.settingsDesc',    color: colors.muted },
]

// O Fiscal só aparece com a flag (ver lib/config.ts): texto por rever.
const ENTRIES = ALL_ENTRIES.filter((e) => e.key !== 'fiscal' || FISCAL_SCREEN_ENABLED)

export default function MaisScreen() {
  const { t } = useTranslation()

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <Header title={t('navigation.more')} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-3">
          {ENTRIES.map((e) => (
            <TouchableOpacity
              key={e.key}
              onPress={() => router.push(e.route as any)}
              accessibilityRole="button"
              accessibilityLabel={t(e.titleKey)}
              className="flex-row items-center gap-4 bg-surface border border-line rounded-2xl p-4"
            >
              <View
                className="w-12 h-12 rounded-2xl items-center justify-center flex-shrink-0"
                style={{ backgroundColor: e.color + '20', borderColor: e.color + '40', borderWidth: 1 }}
              >
                <Ionicons name={e.icon} size={22} color={e.color} />
              </View>
              <View className="flex-1">
                <Text className="text-ink-soft font-semibold">{t(e.titleKey)}</Text>
                <Text className="text-muted text-sm mt-0.5">{t(e.descKey)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.subtle} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
