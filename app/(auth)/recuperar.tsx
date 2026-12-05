import { useState, useRef, useEffect } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import type { AuthError } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../stores/authStore'
import { meetsPasswordRule } from '../../lib/passwordRule'
import { isServerError, reportAuthFailure } from '../../lib/authErrors'
import { colors } from '../../lib/theme'

// Recuperação de password por código de 6 dígitos (resetPasswordForEmail →
// verifyOtp type 'recovery' → updateUser). Não usa deep link nem Site URL.
// O routing do fim é do _layout: o updateUser emite USER_UPDATED antes de devolver,
// e o _layout, vendo `recovering` ligado, limpa-o e encaminha. Ver AGENTS.md.

const RESEND_COOLDOWN_S = 60 // igual ao intervalo mínimo por utilizador do Supabase
const MAX_CODE_ATTEMPTS = 8  // generoso: um código novo gasta um dos 2 emails/hora do projeto

type Step = 'email' | 'code'

// O Supabase só aplica o intervalo mínimo por utilizador ("only request this after N
// seconds") a contas que EXISTEM. Mostrá-lo como erro revelava quais emails estão
// registados (bastava cancelar e repetir o pedido, porque o cooldown local é do ecrã
// montado). Por isso é tratado como um envio normal: o código pedido há segundos
// continua válido.
function intervalSeconds(e: AuthError): number | null {
  const m = /after (\d+) seconds?/i.exec(e.message)
  return m ? Number(m[1]) : null
}

// Erros de envio. Não usar o friendlyError do login: diz "aguarda um minuto", e o
// limite de email do Supabase é por hora (2 emails/h para o projeto inteiro). Esse
// limite é igual para todos, por isso a mensagem própria não revela nada da conta.
function sendErrorKey(e: AuthError): string {
  if (e.code === 'over_email_send_rate_limit' || e.status === 429) return 'recovery.errEmailRateLimit'
  if (e.code === 'email_address_invalid') return 'recovery.errEmailInvalid'
  // Durante uma avaria do SMTP o 500 só aparece para contas que existem (para as
  // outras o Supabase devolve sucesso sem enviar), por isso revela o email como
  // registado. Aceite num círculo fechado porque a falha vai para o Sentry.
  if (isServerError(e)) return 'recovery.errServer'
  return 'recovery.errSend'
}

export default function RecuperarScreen() {
  const { t } = useTranslation()
  const setRecovering = useAuthStore((s) => s.setRecovering)

  const [step, setStep]               = useState<Step>('email')
  const [email, setEmail]             = useState('')
  const [code, setCode]               = useState('')
  const [password, setPassword]       = useState('')
  const [confirm, setConfirm]         = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [sending, setSending]         = useState(false)
  // Liga-se no início da submissão e, no caminho feliz, nunca volta a false: o botão
  // fica bloqueado até o _layout navegar (o fetchProfile é assíncrono e o ecrã ainda
  // está montado nesse intervalo). Só um erro o reativa.
  const [submitting, setSubmitting]   = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [info, setInfo]               = useState<string | null>(null)
  const [cooldown, setCooldown]       = useState(0)
  const [attempts, setAttempts]       = useState(0)
  // true depois de um verifyOtp bem-sucedido: o código fica gasto, por isso uma nova
  // tentativa (ex.: password rejeitada) só repete o updateUser.
  const verified = useRef(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const normalizedEmail = email.trim().toLowerCase()

  async function sendCode() {
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) { setError(t('recovery.errEmailInvalid')); return }
    setSending(true); setError(null)
    const { error: e } = await supabase.auth.resetPasswordForEmail(normalizedEmail)
    setSending(false)
    const wait = e ? intervalSeconds(e) : null
    if (e && wait === null) {
      const key = sendErrorKey(e)
      if (key === 'recovery.errServer' || key === 'recovery.errSend') reportAuthFailure('recovery_send', e)
      setError(t(key))
      return
    }
    // Mesma resposta exista ou não a conta, incluindo o caso do intervalo mínimo.
    setInfo(t('recovery.codeSent'))
    setCode('')
    setStep('code')
    // No caso do intervalo não saiu código novo: o contador de tentativas mantém-se,
    // senão repetir o pedido contornava o limite de códigos errados.
    if (wait === null) setAttempts(0)
    setCooldown(wait ?? RESEND_COOLDOWN_S)
  }

  async function submit() {
    if (!/^\d{6}$/.test(code)) { setError(t('recovery.errCodeFormat')); return }
    if (!meetsPasswordRule(password)) { setError(t('recovery.errPasswordRule')); return }
    if (password !== confirm)  { setError(t('recovery.errPasswordMismatch')); return }
    if (attempts >= MAX_CODE_ATTEMPTS && !verified.current) { setError(t('recovery.errTooManyAttempts')); return }

    setSubmitting(true); setError(null)

    if (!verified.current) {
      // Ligar ANTES do verifyOtp: o _layout não pode encaminhar a sessão de recuperação.
      setRecovering(true)
      const { error: e } = await supabase.auth.verifyOtp({ email: normalizedEmail, token: code, type: 'recovery' })
      if (e) {
        setRecovering(false)
        setSubmitting(false)
        const next = attempts + 1
        setAttempts(next)
        if (e.code === 'over_request_rate_limit' || e.status === 429) setError(t('recovery.errVerifyRateLimit'))
        else if (next >= MAX_CODE_ATTEMPTS) setError(t('recovery.errTooManyAttempts'))
        else setError(t('recovery.errInvalidCode'))
        return
      }
      verified.current = true
    }

    // Nunca limpar a flag antes desta chamada: o encaminhamento final depende de ela
    // estar ligada quando o USER_UPDATED chega. No sucesso não se toca em estado.
    const { error: e } = await supabase.auth.updateUser({ password })
    if (e) {
      setSubmitting(false)
      if (e.code === 'same_password') setError(t('recovery.errSamePassword'))
      else if (e.code === 'weak_password') {
        // A regra da app já foi verificada antes: se o servidor recusa, a regra do
        // painel e a de lib/passwordRule.ts divergiram. Texto próprio e Sentry.
        reportAuthFailure('recovery_weak_password', e)
        setError(t('recovery.errWeakPassword'))
      } else {
        reportAuthFailure('recovery_update', e)
        setError(t('recovery.errUpdate'))
      }
    }
  }

  async function cancel() {
    setRecovering(false)
    // Fecha uma eventual sessão de recuperação já criada pelo verifyOtp.
    if (verified.current) await supabase.auth.signOut()
    router.replace('/(auth)/login')
  }

  const inputClass = 'bg-surface rounded-xl px-4 py-3.5 text-base border border-line'
  const canResend = cooldown <= 0 && !sending && !submitting && !verified.current

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }} keyboardShouldPersistTaps="handled">
          <Text style={{ color: colors.ink, fontSize: 22, fontWeight: '800', marginBottom: 8 }}>
            {t('recovery.title')}
          </Text>

          {step === 'email' ? (
            <View className="gap-4">
              <Text className="text-muted text-sm">{t('recovery.emailHint')}</Text>
              <View>
                <Text className="text-muted text-xs mb-1.5 ml-1">{t('recovery.emailLabel')}</Text>
                <TextInput
                  className={inputClass}
                  style={{ color: colors.ink }}
                  placeholder={t('recovery.emailLabel')}
                  placeholderTextColor={colors.subtle}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                />
              </View>
              {error && <ErrorBox text={error} />}
              <PrimaryButton
                label={cooldown > 0 ? t('recovery.resendIn', { s: cooldown }) : t('recovery.sendCode')}
                onPress={sendCode}
                loading={sending}
                disabled={sending || cooldown > 0}
              />
            </View>
          ) : (
            <View className="gap-4">
              {info && (
                <View className="rounded-xl px-4 py-3 border bg-accent-soft border-accent/20">
                  <Text className="text-sm text-accent">{info}</Text>
                </View>
              )}
              <View>
                <Text className="text-muted text-xs mb-1.5 ml-1">{t('recovery.codeLabel')}</Text>
                <TextInput
                  className={inputClass}
                  style={{ color: colors.ink, letterSpacing: 6, fontSize: 20 }}
                  placeholder="000000"
                  placeholderTextColor={colors.subtle}
                  value={code}
                  onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  maxLength={6}
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  editable={!verified.current && !submitting}
                />
              </View>
              <PasswordField
                label={t('recovery.newPasswordLabel')}
                value={password}
                onChange={setPassword}
                visible={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                toggleLabel={showPassword ? t('recovery.hidePassword') : t('recovery.showPassword')}
              />
              <Text className="text-muted text-xs ml-1" style={{ marginTop: -8 }}>{t('recovery.passwordRuleHint')}</Text>
              <PasswordField
                label={t('recovery.confirmPasswordLabel')}
                value={confirm}
                onChange={setConfirm}
                visible={showPassword}
              />
              {error && <ErrorBox text={error} />}
              <PrimaryButton label={t('recovery.save')} onPress={submit} loading={submitting} disabled={submitting} />
              <TouchableOpacity onPress={sendCode} disabled={!canResend} style={{ alignItems: 'center', paddingVertical: 6, opacity: canResend ? 1 : 0.5 }}>
                <Text style={{ color: colors.accent, fontWeight: '600' }}>
                  {cooldown > 0 ? t('recovery.resendIn', { s: cooldown }) : t('recovery.resend')}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity onPress={cancel} disabled={submitting} style={{ alignItems: 'center', paddingVertical: 14, marginTop: 8 }}>
            <Text className="text-ink-soft font-medium text-base">{t('recovery.cancel')}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function ErrorBox({ text }: { text: string }) {
  return (
    <View className="rounded-xl px-4 py-3 border bg-danger-soft border-danger/30">
      <Text className="text-sm text-danger-text">{text}</Text>
    </View>
  )
}

function PrimaryButton({ label, onPress, loading, disabled }: { label: string; onPress: () => void; loading: boolean; disabled: boolean }) {
  return (
    <TouchableOpacity
      className="bg-accent rounded-xl py-4 items-center mt-2"
      onPress={onPress}
      disabled={disabled}
      style={{ opacity: disabled ? 0.6 : 1 }}
    >
      {loading ? <ActivityIndicator color={colors.onBrand} /> : <Text className="text-on-brand font-semibold text-base">{label}</Text>}
    </TouchableOpacity>
  )
}

function PasswordField({ label, value, onChange, visible, onToggle, toggleLabel }: {
  label: string
  value: string
  onChange: (v: string) => void
  visible: boolean
  onToggle?: () => void
  toggleLabel?: string
}) {
  return (
    <View>
      <Text className="text-muted text-xs mb-1.5 ml-1">{label}</Text>
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          className="bg-surface rounded-xl px-4 py-3.5 text-base border border-line"
          style={{ color: colors.ink, paddingRight: onToggle ? 48 : 16 }}
          placeholder={label}
          placeholderTextColor={colors.subtle}
          value={value}
          onChangeText={onChange}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoComplete="password-new"
          textContentType="newPassword"
        />
        {onToggle && (
          <TouchableOpacity
            onPress={onToggle}
            accessibilityRole="button"
            accessibilityLabel={toggleLabel}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={{ position: 'absolute', right: 10, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  )
}
