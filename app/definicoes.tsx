import { useState, useEffect } from 'react'
import { ScrollView, View, Text, TouchableOpacity, Alert, ActivityIndicator, TextInput } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
let _AsyncStorage: { getItem: (k: string) => Promise<string | null>; setItem: (k: string, v: string) => Promise<void> } | null = null
try { _AsyncStorage = require('@react-native-async-storage/async-storage').default } catch {}
import { useAuthStore } from '../stores/authStore'
import { appVersion, versionCode, buildChannel } from '../lib/appInfo'
import { usePlan, PLAN_NAMES, PLAN_COLORS } from '../hooks/usePlan'
import { SHOW_PRICING } from '../lib/config'
import { useTranslation } from 'react-i18next'
import { supabase } from '../lib/supabase'
import StepperInput from '../components/ui/StepperInput'
import i18n, { changeAppLanguage } from '../lib/i18n'
import { CURRENCIES, getSavedCurrency, saveUserCurrency, type SupportedCurrency } from '../lib/currencies'
import { usePreferencesStore } from '../stores/preferencesStore'
import { saveTickerBarEnabled } from '../lib/tickerBarPref'
import ThemedSwitch from '../components/ui/ThemedSwitch'
import Header from '../components/ui/Header'
import { colors } from '../lib/theme'

type InvestorType = 'CONSERVATIVE' | 'MODERATE' | 'AGGRESSIVE' | 'SPECULATIVE'
type TimeHorizon  = 'SHORT' | 'MEDIUM' | 'LONG'

const INVESTOR_TYPES: { key: InvestorType; label: string }[] = [
  { key: 'CONSERVATIVE', label: 'Conservador', },
  { key: 'MODERATE',     label: 'Moderado', },
  { key: 'AGGRESSIVE',   label: 'Agressivo', },
  { key: 'SPECULATIVE',  label: 'Especulativo', },
]

const HORIZONS: { key: TimeHorizon; label: string; sub: string }[] = [
  { key: 'SHORT',  label: 'Curto',  sub: '< 3 anos' },
  { key: 'MEDIUM', label: 'Médio',  sub: '3–7 anos' },
  { key: 'LONG',   label: 'Longo',  sub: '> 7 anos' },
]

const LANGUAGES = [
  { code: 'pt' as const, label: 'Português', flag: '🇵🇹' },
  { code: 'en' as const, label: 'English',   flag: '🇬🇧' },
  { code: 'es' as const, label: 'Español',   flag: '🇪🇸' },
]

// O nome vem de countries.<código> nos locales; a bandeira fica aqui.
const COUNTRIES = [
  { code: 'PT', flag: '🇵🇹' },
  { code: 'ES', flag: '🇪🇸' },
  { code: 'GB', flag: '🇬🇧' },
  { code: 'US', flag: '🇺🇸' },
  { code: 'CH', flag: '🇨🇭' },
  { code: 'AO', flag: '🇦🇴' },
  { code: 'BR', flag: '🇧🇷' },
]

const COUNTRY_KEY = '@deskmint_user_country'

// ── Ecrã ────────────────────────────────────────────────────────────────────

export default function DefinicoesScreen() {
  const profile    = useAuthStore((s) => s.profile)
  const setProfile = useAuthStore((s) => s.setProfile)
  const plan       = usePlan()
  const { t }      = useTranslation()

  const [needs,         setNeeds]         = useState(profile?.target_needs   ?? 50)
  const [wants,         setWants]         = useState(profile?.target_wants   ?? 30)
  const [savings,       setSavings]       = useState(profile?.target_savings ?? 20)
  const [investorType,  setInvestorType]  = useState<InvestorType | null>((profile?.investor_type as InvestorType) ?? null)
  const [timeHorizon,   setTimeHorizon]   = useState<TimeHorizon  | null>((profile?.time_horizon  as TimeHorizon)  ?? null)
  const [monthlyInvest, setMonthlyInvest] = useState<string>(
    profile?.monthly_invest != null ? String(profile.monthly_invest) : ''
  )
  const [saving,        setSaving]        = useState(false)
  const [success,       setSuccess]       = useState(false)
  const [currentLang,   setCurrentLang]   = useState<'pt' | 'en' | 'es'>('pt')
  const [currency,      setCurrencyLocal] = useState<SupportedCurrency>('EUR')
  const [country,       setCountry]       = useState('PT')

  const setCurrencyStore  = usePreferencesStore((s) => s.setCurrency)
  const tickerBarEnabled  = usePreferencesStore((s) => s.tickerBarEnabled)
  const setTickerBarStore = usePreferencesStore((s) => s.setTickerBarEnabled)

  async function handleTickerBarToggle(v: boolean) {
    setTickerBarStore(v)
    await saveTickerBarEnabled(v)
  }

  useEffect(() => {
    // Supabase profile é a fonte de verdade cross-device; AsyncStorage é o fallback offline
    const profileLang = (profile as any)?.language as 'pt' | 'en' | 'es' | undefined
    const profileCurrency = (profile as any)?.currency as SupportedCurrency | undefined
    if (profileLang) {
      changeAppLanguage(profileLang)
      setCurrentLang(profileLang)
    } else {
      setCurrentLang((i18n.language as 'pt' | 'en' | 'es') || 'pt')
    }
    if (profileCurrency) {
      saveUserCurrency(profileCurrency)
      setCurrencyLocal(profileCurrency)
      setCurrencyStore(profileCurrency)
    } else {
      getSavedCurrency().then((c) => { setCurrencyLocal(c); setCurrencyStore(c) })
    }
    _AsyncStorage?.getItem(COUNTRY_KEY).then((c) => { if (c) setCountry(c) })
  }, [])

  // O perfil é a fonte de verdade: o _layout e este ecrã reaplicam profile.language
  // a cada arranque, a cada evento de auth e ao abrir as Definições. Se o update não
  // chegar à BD, a língua volta ao valor antigo. (Antes o update não tinha await
  // nem .then() e o supabase-js nunca o enviava — a escolha voltava sempre a 'pt'.)
  async function handleLangChange(lang: 'pt' | 'en' | 'es') {
    await changeAppLanguage(lang)
    setCurrentLang(lang)
    if (profile) {
      const { error } = await supabase.from('dm_profiles').update({ language: lang }).eq('id', profile.id)
      if (error) console.error('guardar língua no perfil falhou', error)
      else setProfile({ ...profile, language: lang } as typeof profile)
    }
  }

  async function handleCurrencyChange(c: SupportedCurrency) {
    await saveUserCurrency(c)
    setCurrencyLocal(c)
    setCurrencyStore(c)
    if (profile) {
      // Mesmo problema da língua: sem await, o update nunca saía.
      const { error } = await supabase.from('dm_profiles').update({ currency: c }).eq('id', profile.id)
      if (error) console.error('guardar moeda no perfil falhou', error)
      else setProfile({ ...profile, currency: c } as typeof profile)
    }
  }

  async function handleCountryChange(code: string) {
    if (_AsyncStorage) await _AsyncStorage.setItem(COUNTRY_KEY, code)
    setCountry(code)
  }

  const soma    = needs + wants + savings
  const somaOk  = soma === 100
  const planColor = PLAN_COLORS[plan.plan as keyof typeof PLAN_COLORS] ?? colors.muted
  const planName  = PLAN_NAMES[plan.plan  as keyof typeof PLAN_NAMES]  ?? plan.plan

  async function guardar() {
    if (!somaOk || !profile) return
    setSaving(true)
    const { data, error } = await supabase
      .from('dm_profiles')
      .update({
        target_needs:   needs,
        target_wants:   wants,
        target_savings: savings,
        investor_type:  investorType,
        time_horizon:   timeHorizon,
        monthly_invest: monthlyInvest.length > 0
          ? Number(monthlyInvest.replace(',', '.'))
          : null,
      })
      .eq('id', profile.id)
      .select()
      .single()
    setSaving(false)
    if (error || !data) {
      Alert.alert('Erro', 'Não foi possível guardar. Tenta novamente.')
      return
    }
    setProfile(data)
    setSuccess(true)
    setTimeout(() => setSuccess(false), 2500)
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Header title={t('navigation.settings')} showBack />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 14 }}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Perfil de Investidor ─────────────────────────────────── */}
        <View style={{ backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 20 }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 }}>
            Perfil de Investidor
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 16 }}>
            Usado para personalizar recomendações e metas
          </Text>

          {/* Tipo de investidor */}
          <Text style={{ color: colors.inkSoft, fontSize: 12, fontWeight: '600', marginBottom: 8 }}>Tipo</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
            {INVESTOR_TYPES.map((t) => {
              const active = investorType === t.key
              return (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => setInvestorType(t.key)}
                  activeOpacity={0.75}
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: 6,
                    paddingHorizontal: 14, paddingVertical: 8,
                    borderRadius: 10, borderWidth: 1.5,
                    borderColor: active ? colors.accent : colors.neutralBar,
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                  }}
                >
                  {active && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent }} />}
                  <Text style={{ color: active ? colors.accent : colors.inkSoft, fontSize: 12, fontWeight: active ? '700' : '500' }}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>

          {/* O "Objetivo" (invest_goal) saiu na 1.9.0: não era usado em lado nenhum. */}
          {/* Horizonte temporal */}
          <Text style={{ color: colors.inkSoft, fontSize: 12, fontWeight: '600', marginBottom: 8 }}>Horizonte Temporal</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {HORIZONS.map((h) => {
              const active = timeHorizon === h.key
              return (
                <TouchableOpacity
                  key={h.key}
                  onPress={() => setTimeHorizon(h.key)}
                  activeOpacity={0.75}
                  style={{
                    flex: 1, alignItems: 'center', paddingVertical: 10,
                    borderRadius: 10, borderWidth: 1.5,
                    borderColor: active ? colors.accent : colors.neutralBar,
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                  }}
                >
                  <Text style={{ color: active ? colors.accent : colors.inkSoft, fontSize: 12, fontWeight: active ? '700' : '500' }}>
                    {h.label}
                  </Text>
                  <Text style={{ color: active ? colors.accent : colors.muted, fontSize: 10, marginTop: 2 }}>
                    {h.sub}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>

          {/* Aporte Mensal */}
          <Text style={{ color: colors.inkSoft, fontSize: 12, fontWeight: '600', marginBottom: 8, marginTop: 18 }}>
            Aporte Mensal
          </Text>
          <View style={{
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: colors.surfaceMuted, borderRadius: 10,
            borderWidth: 1, borderColor: colors.line,
            paddingHorizontal: 14, paddingVertical: 10,
          }}>
            <Text style={{ color: colors.muted, fontSize: 16, fontWeight: '600', marginRight: 6 }}>€</Text>
            <TextInput
              value={monthlyInvest}
              onChangeText={(t) => setMonthlyInvest(t.replace(/[^0-9,.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.subtle}
              style={{ color: colors.ink, fontSize: 16, fontWeight: '600', flex: 1 }}
            />
          </View>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 5 }}>
            Valor que planeias investir mensalmente
          </Text>
        </View>

        {/* ── Regra Orçamental ─────────────────────────────────────── */}
        <View style={{ backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 20 }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 }}>
            Regra Orçamental
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 14 }}>
            Define como distribuir o teu rendimento mensal
          </Text>

          <StepperInput label="Necessidades" value={needs}   step={5} min={5} max={90} suffix="%" onChange={setNeeds}   layout="horizontal" dotColor={colors.expense} valueColor={colors.expense} controlHeight={42} />
          <View style={{ height: 1, backgroundColor: colors.line }} />
          <StepperInput label="Lazer"        value={wants}   step={5} min={5} max={90} suffix="%" onChange={setWants}   layout="horizontal" dotColor={colors.wants} valueColor={colors.wants} controlHeight={42} />
          <View style={{ height: 1, backgroundColor: colors.line }} />
          <StepperInput label="Poupança"     value={savings} step={5} min={5} max={90} suffix="%" onChange={setSavings} layout="horizontal" dotColor={colors.accent} valueColor={colors.accent} controlHeight={42} />

          {/* Barra tricolor */}
          <View style={{ flexDirection: 'row', height: 10, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.track, marginTop: 18 }}>
            <View style={{ flex: needs,   backgroundColor: colors.expense }} />
            <View style={{ flex: wants,   backgroundColor: colors.wants }} />
            <View style={{ flex: savings, backgroundColor: colors.accent }} />
            {soma < 100 && <View style={{ flex: 100 - soma, backgroundColor: colors.neutralBar }} />}
          </View>

          {/* Indicador soma */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Total alocado</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ color: somaOk ? colors.accent : colors.dangerText, fontSize: 14, fontWeight: '700' }}>
                {soma}%
              </Text>
              <Ionicons
                name={somaOk ? 'checkmark-circle' : 'close-circle'}
                size={16}
                color={somaOk ? colors.accent : colors.dangerText}
              />
            </View>
          </View>
          {!somaOk && (
            <Text style={{ color: colors.dangerText, fontSize: 11, marginTop: 4 }}>
              {soma < 100
                ? `A soma tem de ser 100%. Faltam +${100 - soma}%.`
                : `A soma tem de ser 100%. Excede em ${soma - 100}%.`}
            </Text>
          )}
        </View>

        {/* ── Botão Guardar ─────────────────────────────────────────── */}
        <TouchableOpacity
          onPress={guardar}
          disabled={!somaOk || saving}
          style={{
            backgroundColor: !somaOk || saving ? colors.surfaceMuted : colors.accent,
            borderRadius: 16, padding: 16, alignItems: 'center',
            borderWidth: 1,
            borderColor: !somaOk || saving ? colors.line : colors.accent,
          }}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.onBrand} />
          ) : success ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="checkmark-circle" size={18} color={colors.onBrand} />
              <Text style={{ color: colors.onBrand, fontSize: 15, fontWeight: '700' }}>Guardado!</Text>
            </View>
          ) : (
            <Text style={{ color: !somaOk ? colors.muted : colors.onBrand, fontSize: 15, fontWeight: '700' }}>
              Guardar alterações
            </Text>
          )}
        </TouchableOpacity>

        {/* ── Língua & Moeda ─────────────────────────────────────────── */}
        <View style={{ backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 20 }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 14 }}>
            Língua & Moeda
          </Text>

          {/* Idioma */}
          <Text style={{ color: colors.inkSoft, fontSize: 12, fontWeight: '600', marginBottom: 8 }}>Idioma</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 18 }}>
            {LANGUAGES.map((l) => {
              const active = currentLang === l.code
              return (
                <TouchableOpacity
                  key={l.code}
                  onPress={() => handleLangChange(l.code)}
                  activeOpacity={0.75}
                  style={{
                    flex: 1, alignItems: 'center', paddingVertical: 10,
                    borderRadius: 10, borderWidth: 1.5,
                    borderColor: active ? colors.accent : colors.neutralBar,
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                  }}
                >
                  <Text style={{ fontSize: 18, marginBottom: 2 }}>{l.flag}</Text>
                  <Text style={{ color: active ? colors.accent : colors.inkSoft, fontSize: 11, fontWeight: active ? '700' : '500' }}>
                    {l.label}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>

          {/* Moeda */}
          <Text style={{ color: colors.inkSoft, fontSize: 12, fontWeight: '600', marginBottom: 8 }}>Moeda Principal</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
            {Object.values(CURRENCIES).map((c) => {
              const active = currency === c.code
              return (
                <TouchableOpacity
                  key={c.code}
                  onPress={() => handleCurrencyChange(c.code)}
                  activeOpacity={0.75}
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: 6,
                    paddingHorizontal: 12, paddingVertical: 8,
                    borderRadius: 10, borderWidth: 1.5,
                    borderColor: active ? colors.accent : colors.neutralBar,
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                  }}
                >
                  <Text style={{ color: active ? colors.accent : colors.muted, fontSize: 13, fontWeight: '700' }}>
                    {c.symbol}
                  </Text>
                  <Text style={{ color: active ? colors.accent : colors.inkSoft, fontSize: 12, fontWeight: active ? '700' : '500' }}>
                    {c.code}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>

          {/* País */}
          <Text style={{ color: colors.inkSoft, fontSize: 12, fontWeight: '600', marginBottom: 8 }}>{t('settings.country')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {COUNTRIES.map((c) => {
              const active = country === c.code
              return (
                <TouchableOpacity
                  key={c.code}
                  onPress={() => handleCountryChange(c.code)}
                  activeOpacity={0.75}
                  style={{
                    paddingHorizontal: 12, paddingVertical: 8,
                    borderRadius: 10, borderWidth: 1.5,
                    borderColor: active ? colors.accent : colors.neutralBar,
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                  }}
                >
                  <Text style={{ color: active ? colors.accent : colors.inkSoft, fontSize: 12, fontWeight: active ? '700' : '500' }}>
                    {t(`countries.${c.code}`)} {c.flag}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        {/* ── Ecrã ──────────────────────────────────────────────────── */}
        <View style={{ backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase', padding: 16, paddingBottom: 8 }}>
            Ecrã
          </Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, borderTopWidth: 1, borderTopColor: colors.line }}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>Ticker Bar</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                Faixa de cotações a deslizar no topo do Portfolio
              </Text>
            </View>
            <ThemedSwitch
              value={tickerBarEnabled}
              onValueChange={handleTickerBarToggle}
            />
          </View>
        </View>

        {/* ── Conta ─────────────────────────────────────────────────── */}
        <View style={{ backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase', padding: 16, paddingBottom: 8 }}>
            Conta
          </Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, borderTopWidth: 1, borderTopColor: colors.line }}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>Nome</Text>
            <Text style={{ color: colors.ink, fontSize: 13 }}>{profile?.name ?? '—'}</Text>
          </View>

          {/* Com preços: o plano de cada um. Sem preços (testes): só o selo de
              Founder, para quem o é; os outros não veem linha de plano. */}
          {SHOW_PRICING ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Text style={{ color: colors.muted, fontSize: 13 }}>Plano</Text>
              <View style={{ backgroundColor: planColor + '20', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: planColor + '40' }}>
                <Text style={{ color: planColor, fontSize: 12, fontWeight: '700' }}>
                  {plan.isFounder ? `Founder #${plan.founderNumber ?? '?'}` : planName}
                </Text>
              </View>
            </View>
          ) : plan.isFounder ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Text style={{ color: colors.muted, fontSize: 13 }}>{t('settings.founderLabel')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: PLAN_COLORS.FOUNDER + '20', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: PLAN_COLORS.FOUNDER + '40' }}>
                <Text style={{ fontSize: 11 }}>⭐</Text>
                <Text style={{ color: PLAN_COLORS.FOUNDER, fontSize: 12, fontWeight: '700' }}>
                  {plan.founderNumber != null
                    ? t('settings.founderBadge', { number: plan.founderNumber })
                    : t('settings.founderBadgeNoNumber')}
                </Text>
              </View>
            </View>
          ) : null}

          <TouchableOpacity
            onPress={() => supabase.auth.signOut()}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.line }}
          >
            <Text style={{ color: colors.dangerText, fontSize: 13, fontWeight: '600' }}>Terminar sessão</Text>
            <Ionicons name="log-out-outline" size={18} color={colors.dangerText} />
          </TouchableOpacity>
        </View>

        <Text style={{ color: colors.subtle, fontSize: 10, textAlign: 'center', lineHeight: 15 }}>
          DeskMint · Finanças pessoais
        </Text>
        {/* Identifica o binário instalado: já se testou o build errado sem dar por isso
            (13 contra 14, 15 contra 16), e o APK preview contra o da Play. */}
        <Text style={{ color: colors.subtle, fontSize: 10, textAlign: 'center', lineHeight: 15 }}>
          {appVersion} ({versionCode ?? '?'}) · {buildChannel}
        </Text>

      </ScrollView>
    </SafeAreaView>
  )
}
