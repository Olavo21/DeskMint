import { useState } from 'react'
import { View, Text, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Image, KeyboardAvoidingView, Platform } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../stores/authStore'
import { colors } from '../../lib/theme'
import { setInvestsAnswer, type InvestsAnswer } from '../../lib/onboardingAnswers'

// eslint-disable-next-line @typescript-eslint/no-var-requires
const logoSource = require('../../assets/logo-icon.png')

// Onboarding num só ecrã (1.9.0): nome, rendimento líquido mensal e "Investes?".
// O rendimento é o número que dá sentido ao Início (Este mês, regra, taxa de
// poupança); antes não se perguntava. Saíram o objetivo (invest_goal não era
// usado), o perfil de investidor e o horizonte: ficam com os valores que os
// passos antigos traziam pré-selecionados (Moderado, > 10 anos) e mudam-se nas
// Definições.
const DEFAULT_INVESTOR_TYPE = 'MODERATE'
const DEFAULT_HORIZON       = 'LONG'
// Metas 50/30/20 da coorte Moderado (as mesmas do onboarding antigo).
const DEFAULT_TARGETS       = { needs: 0.50, wants: 0.30, savings: 0.20 }

const MAX_INCOME = 1_000_000

const INVESTS_OPTIONS: { key: InvestsAnswer; labelKey: string }[] = [
  { key: 'xtb',   labelKey: 'onboarding.investsXtb'   },
  { key: 't212',  labelKey: 'onboarding.investsT212'  },
  { key: 'other', labelKey: 'onboarding.investsOther' },
  { key: 'no',    labelKey: 'onboarding.investsNo'    },
]

function parseAmount(s: string): number {
  return parseFloat(s.replace(/\s/g, '').replace(',', '.'))
}

export default function OnboardingScreen() {
  const { t } = useTranslation()
  const session    = useAuthStore((s) => s.session)
  const setProfile = useAuthStore((s) => s.setProfile)
  const qc = useQueryClient()
  const [name, setName]       = useState('')
  const [income, setIncome]   = useState('')
  const [invests, setInvests] = useState<InvestsAnswer | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)

  const incomeVal   = income.trim() ? parseAmount(income) : 0
  const incomeValid = !income.trim() || (!isNaN(incomeVal) && incomeVal >= 0 && incomeVal <= MAX_INCOME)

  async function handleFinish() {
    if (!incomeValid) { setError(t('onboarding.incomeInvalid')); return }
    setError(null)
    setLoading(true)
    const userId = session!.user.id
    const now    = new Date()
    const month  = now.getMonth() + 1
    const year   = now.getFullYear()

    try {
      // ── a) Perfil ───────────────────────────────────────────────────────
      const { data: profileData, error: profileError } = await supabase
        .from('dm_profiles')
        .upsert({
          id:              userId,
          name:            name.trim() || session!.user.email!.split('@')[0],
          currency:        'EUR',
          investor_type:   DEFAULT_INVESTOR_TYPE,
          time_horizon:    DEFAULT_HORIZON,
          monthly_invest:  0,
          onboarding_done: true,
          target_needs:    Math.round(DEFAULT_TARGETS.needs   * 100),
          target_wants:    Math.round(DEFAULT_TARGETS.wants   * 100),
          target_savings:  Math.round(DEFAULT_TARGETS.savings * 100),
        })
        .select()
        .single()

      if (profileError) throw profileError
      if (profileData) setProfile(profileData as any)

      // ── b) Rendimento do mês (igual ao lápis do Início: upsertIncome) ────
      if (incomeVal > 0) {
        await supabase.from('dm_income').upsert({
          user_id:     userId,
          month,
          year,
          base_salary: incomeVal,
          total_net:   incomeVal,
        }, { onConflict: 'user_id,month,year' })
      }

      // ── c) Regra orçamental semente para o mês corrente ─────────────────
      await supabase
        .from('dm_budget_rules')
        .upsert(
          {
            user_id:      userId,
            month,
            year,
            total_income: 0,
            needs_pct:    DEFAULT_TARGETS.needs,
            wants_pct:    DEFAULT_TARGETS.wants,
            savings_pct:  DEFAULT_TARGETS.savings,
            needs_amt:    0,
            wants_amt:    0,
            savings_amt:  0,
          },
          { onConflict: 'user_id,month,year' },
        )

      // ── d) "Investes?" → passo extra na lista do Início ─────────────────
      if (invests) await setInvestsAnswer(invests)

      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['income'] })
      qc.invalidateQueries({ queryKey: ['fixed-budget'] })
      qc.invalidateQueries({ queryKey: ['expenses'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
      qc.invalidateQueries({ queryKey: ['onboarding-invests'] })

      router.replace('/(tabs)')

    } catch (err) {
      console.error('[onboarding] handleFinish:', err)
      // Falha parcial: não quebra a app.
      // Se onboarding_done ficou false, a pessoa fica na app mesmo assim. O _layout
      // só volta a mandá-la para o onboarding no arranque seguinte da app
      // (INITIAL_SESSION) — não há redirecionamento imediato.
      router.replace('/(tabs)')
    } finally {
      setLoading(false)
    }
  }

  const inputStyle = (filled: boolean, invalid = false) => ({
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 17,
    fontWeight: '500' as const,
    color: colors.ink,
    borderWidth: 1.5,
    borderColor: invalid ? colors.danger : filled ? colors.accent : colors.line,
  })

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ alignItems: 'center' }}>
            <Image source={logoSource} style={{ width: 56, height: 56 }} resizeMode="contain" />
          </View>

          <Text style={{ color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.5, marginTop: 20 }}>
            {t('onboarding.title')}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 14, marginTop: 6, lineHeight: 20 }}>
            {t('onboarding.subtitle')}
          </Text>

          {/* Nome */}
          <Text style={{ color: colors.inkSoft, fontSize: 13, fontWeight: '600', marginTop: 28, marginBottom: 8 }}>
            {t('onboarding.nameLabel')}
          </Text>
          <TextInput
            style={inputStyle(name.length > 0)}
            placeholder={t('onboarding.namePlaceholder')}
            placeholderTextColor={colors.subtle}
            value={name}
            onChangeText={setName}
            autoCorrect={false}
            autoComplete="off"
            importantForAutofill="no"
            maxLength={60}
            accessibilityLabel={t('onboarding.nameLabel')}
          />

          {/* Rendimento */}
          <Text style={{ color: colors.inkSoft, fontSize: 13, fontWeight: '600', marginTop: 22, marginBottom: 8 }}>
            {t('onboarding.incomeLabel')}
          </Text>
          <View style={{ position: 'relative', justifyContent: 'center' }}>
            <TextInput
              style={{ ...inputStyle(income.length > 0, !incomeValid), paddingRight: 40 }}
              placeholder={t('onboarding.incomePlaceholder')}
              placeholderTextColor={colors.subtle}
              value={income}
              onChangeText={(v) => { setIncome(v); setError(null) }}
              keyboardType="decimal-pad"
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
              accessibilityLabel={t('onboarding.incomeLabel')}
            />
            <Text style={{ position: 'absolute', right: 16, color: colors.muted, fontSize: 16 }}>€</Text>
          </View>
          <Text style={{ color: incomeValid ? colors.subtle : colors.danger, fontSize: 12, marginTop: 6 }}>
            {incomeValid ? t('onboarding.incomeHint') : t('onboarding.incomeInvalid')}
          </Text>

          {/* Investes? */}
          <Text style={{ color: colors.inkSoft, fontSize: 13, fontWeight: '600', marginTop: 22, marginBottom: 8 }}>
            {t('onboarding.investsLabel')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {INVESTS_OPTIONS.map((o) => {
              const active = invests === o.key
              return (
                <TouchableOpacity
                  key={o.key}
                  onPress={() => setInvests(active ? null : o.key)}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: 6,
                    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor:     active ? colors.accent : colors.line,
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                  }}
                >
                  {active && <Ionicons name="checkmark" size={14} color={colors.accent} />}
                  <Text style={{ color: active ? colors.accent : colors.ink, fontSize: 14, fontWeight: '600' }}>
                    {t(o.labelKey)}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
          {invests && invests !== 'no' && (
            <Text style={{ color: colors.subtle, fontSize: 12, marginTop: 8 }}>
              {t('onboarding.investsHint')}
            </Text>
          )}

          {error && (
            <Text style={{ color: colors.danger, fontSize: 13, marginTop: 16 }}>{error}</Text>
          )}
        </ScrollView>

        {/* Botão fixo na base */}
        <View style={{ paddingHorizontal: 24, paddingBottom: 28, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.canvas }}>
          <TouchableOpacity
            onPress={handleFinish}
            activeOpacity={0.85}
            disabled={loading}
            style={{
              backgroundColor: colors.accent,
              borderRadius: 14,
              paddingVertical: 16,
              alignItems: 'center',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading
              ? <ActivityIndicator color={colors.onBrand} />
              : <Text style={{ color: colors.onBrand, fontWeight: '700', fontSize: 16 }}>{t('onboarding.finish')}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
