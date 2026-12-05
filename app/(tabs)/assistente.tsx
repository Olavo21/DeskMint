import { View, Text, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import Header from '../../components/ui/Header'
import InvestmentChatSheet from '../../components/investments/InvestmentChatSheet'
import { ASSISTANT_CHAT_ENABLED } from '../../lib/config'
import { colors } from '../../lib/theme'

// Assistente = conversa com o Sr. Mint, atrás de EXPO_PUBLIC_ENABLE_ASSISTANT.
// As estatísticas do portfólio que aqui estavam (Total, Tops, Alocação,
// Projeção, Imposto, Objetivo) passaram para o Investir (PortfolioInsights).
// Com a flag desligada o separador nem aparece na barra (app/(tabs)/_layout.tsx);
// este ecrã só é alcançável por endereço direto, e então aponta para o Investir.
export default function AssistenteScreen() {
  const { t } = useTranslation()

  if (!ASSISTANT_CHAT_ENABLED) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
        <Header title={t('navigation.assistant')} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
          <Text style={{ fontSize: 15, color: colors.inkSoft, textAlign: 'center' }}>{t('assistant.unavailable')}</Text>
          <TouchableOpacity
            onPress={() => router.navigate('/(tabs)/investimentos' as any)}
            accessibilityRole="button"
            style={{ backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 }}
          >
            <Text style={{ color: colors.onBrand, fontWeight: '600' }}>{t('assistant.goToInvest')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Header title={t('navigation.assistant')} />
      <InvestmentChatSheet inline visible onClose={() => {}} />
    </SafeAreaView>
  )
}
