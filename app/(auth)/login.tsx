import { useState, useRef } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, Image, Linking } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { supabase } from '../../lib/supabase'
import { meetsPasswordRule } from '../../lib/passwordRule'
import { isServerError, reportAuthFailure } from '../../lib/authErrors'
import { colors } from '../../lib/theme'

// eslint-disable-next-line @typescript-eslint/no-var-requires
const logoSource = require('../../assets/logo.png')

function friendlyError(msg: string): string {
  if (msg.includes('Invalid login credentials'))       return 'Email ou password incorretos.'
  if (msg.includes('Email not confirmed'))             return 'Confirma o teu email antes de entrar. Verifica a caixa de entrada.'
  if (msg.includes('only request this after'))        return 'Demasiadas tentativas. Aguarda um minuto e tenta novamente.'
  if (msg.includes('rate limit'))                     return 'Demasiadas tentativas. Aguarda um minuto e tenta novamente.'
  if (msg.includes('User already registered'))        return 'Este email já está registado. Tenta entrar diretamente.'
  if (msg.includes('Password should be at least'))    return 'A password deve ter pelo menos 6 caracteres.'
  return msg
}

export default function LoginScreen() {
  const { t } = useTranslation()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const cooldownTimer           = useRef<ReturnType<typeof setInterval> | null>(null)
  const lastAttempt             = useRef(0)

  function startCooldown(seconds: number) {
    setCooldown(seconds)
    cooldownTimer.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) { clearInterval(cooldownTimer.current!); return 0 }
        return prev - 1
      })
    }, 1000)
  }

  function checkCooldown(): boolean {
    const elapsed = (Date.now() - lastAttempt.current) / 1000
    if (elapsed < 60 && lastAttempt.current > 0 && cooldown > 0) {
      setError(`Aguarda ${cooldown}s antes de tentar novamente.`)
      return false
    }
    return true
  }

  async function handleSignIn() {
    if (!email || !password) { setError('Preenche o email e a password.'); return }
    if (!checkCooldown()) return
    setLoading(true); setError(null)
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) {
      setError(friendlyError(authError.message))
      if (authError.message.includes('only request this after') || authError.message.includes('rate limit')) {
        lastAttempt.current = Date.now()
        startCooldown(60)
      }
    }
    setLoading(false)
  }

  async function handleSignUp() {
    if (!email || !password) { setError('Preenche o email e a password.'); return }
    // Mesma regra do servidor que a recuperação usa: sem isto, o Supabase recusava
    // com a mensagem crua em inglês ("Password should contain at least one…").
    if (!meetsPasswordRule(password)) { setError(t('recovery.errPasswordRule')); return }
    if (!checkCooldown()) return
    setLoading(true); setError(null)
    lastAttempt.current = Date.now()
    const { error: authError } = await supabase.auth.signUp({ email, password })
    if (authError) {
      if (authError.code === 'weak_password') {
        reportAuthFailure('signup_weak_password', authError)
        setError(t('recovery.errWeakPassword'))
      } else if (isServerError(authError)) {
        // O registo também envia email (confirmação): um SMTP em baixo dá 500.
        reportAuthFailure('signup', authError)
        setError(t('recovery.errServer'))
      } else {
        setError(friendlyError(authError.message))
      }
      if (authError.message.includes('only request this after') || authError.message.includes('rate limit')) {
        startCooldown(60)
      }
    } else {
      setError(null)
      // Supabase enviou email de confirmação — mostrar aviso
      setError('📧 Verifica o teu email e clica no link de confirmação.')
    }
    setLoading(false)
  }

  const isDisabled = loading || cooldown > 0

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <KeyboardAvoidingView
        className="flex-1 px-6 justify-center"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Logo */}
        <View className="mb-12 items-center">
          {/* Fundo escuro, não branco: o lettering "Desk" do logo.png é branco
              (luminância média 245/255), por isso numa caixa branca dava 1,05:1
              de contraste e desaparecia. colors.logoBackdrop é a cor para que a marca já foi
              desenhada — é o mesmo adaptiveIcon.backgroundColor do app.json. */}
          <View style={{
            backgroundColor: colors.logoBackdrop,
            borderRadius: 24,
            padding: 20,
            shadowColor: colors.accent,
            shadowOpacity: 0.18,
            shadowRadius: 18,
            elevation: 6,
          }}>
            <Image
              source={logoSource}
              style={{ width: 180, height: 140 }}
              resizeMode="contain"
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 16, alignItems: 'center' }}>
            {(['Orçamento', 'Poupança', 'Investimento'] as const).map((word, i) => (
              <View key={word} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {i > 0 && <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: colors.accent }} />}
                <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '700', letterSpacing: 0.3 }}>
                  {word}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Formulário */}
        <View className="gap-4">
          <View>
            <Text className="text-muted text-xs mb-1.5 ml-1">Email</Text>
            <TextInput
              className="bg-surface rounded-xl px-4 py-3.5 text-base border border-line"
              style={{ color: colors.ink }}
              placeholder="Email"
              placeholderTextColor={colors.subtle}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
          </View>

          <View>
            <Text className="text-muted text-xs mb-1.5 ml-1">Password</Text>
            <View style={{ justifyContent: 'center' }}>
              <TextInput
                className="bg-surface rounded-xl px-4 py-3.5 text-base border border-line"
                style={{ color: colors.ink, paddingRight: 48 }}
                placeholder="Palavra-passe"
                placeholderTextColor={colors.subtle}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoComplete="password"
              />
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={{ position: 'absolute', right: 10, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => router.push('/(auth)/recuperar' as any)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ alignSelf: 'flex-end', marginTop: -6 }}
          >
            <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600' }}>{t('recovery.forgotLink')}</Text>
          </TouchableOpacity>

          {error && (
            <View className={`rounded-xl px-4 py-3 border ${error.startsWith('📧') ? 'bg-accent-soft border-accent/20' : 'bg-danger-soft border-danger/30'}`}>
              <Text className={`text-sm ${error.startsWith('📧') ? 'text-accent' : 'text-danger-text'}`}>{error}</Text>
            </View>
          )}

          <TouchableOpacity
            className="bg-accent rounded-xl py-4 items-center mt-2"
            onPress={handleSignIn}
            disabled={isDisabled}
            style={{ opacity: isDisabled ? 0.6 : 1 }}
          >
            {loading
              ? <ActivityIndicator color={colors.onBrand} />
              : <Text className="text-on-brand font-semibold text-base">
                  {cooldown > 0 ? `Aguarda ${cooldown}s` : 'Entrar'}
                </Text>
            }
          </TouchableOpacity>

          <TouchableOpacity
            className="border border-subtle rounded-xl py-4 items-center mt-2"
            onPress={handleSignUp}
            disabled={isDisabled}
            style={{ opacity: isDisabled ? 0.6 : 1 }}
          >
            <Text className="text-ink-soft font-medium text-base">Criar conta</Text>
          </TouchableOpacity>
        </View>

        {/* Nota legal */}
        <Text style={{
          color: colors.subtle,
          fontSize: 12,
          textAlign: 'center',
          paddingHorizontal: 8,
          marginTop: 20,
          lineHeight: 18,
        }}>
          Ao continuar, confirmas que leste e aceitas os nossos{' '}
          <Text
            onPress={() => Linking.openURL('https://olavo21.github.io/DeskMint/terms.html')}
            style={{ color: colors.accent, fontWeight: '600' }}
          >
            Termos de Serviço
          </Text>
          {' '}e{' '}
          <Text
            onPress={() => Linking.openURL('https://olavo21.github.io/DeskMint/privacy.html')}
            style={{ color: colors.accent, fontWeight: '600' }}
          >
            Política de Privacidade
          </Text>
          .
        </Text>

        <Text className="text-subtle text-xs text-center mt-8">
          DeskMint · Versão Founders
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
