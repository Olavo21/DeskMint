import { useState, useRef, useEffect } from 'react'
import {
  Modal, View, Text, TextInput, TouchableOpacity,
  ScrollView, KeyboardAvoidingView, Platform,
  ActivityIndicator, Pressable,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useInvestmentChat, type InvestMessage, type PendingAction } from '../../hooks/useInvestmentChat'
import { usePortfolioResults } from '../../hooks/usePortfolioResults'
import { useTranslation } from 'react-i18next'
import { useFmt, usePct } from '../../utils/format'
import { colors } from '../../lib/theme'

const QUICK_ACTIONS = [
  { label: 'VWCE subiu 1,5% hoje',              icon: 'trending-up-outline'        },
  { label: 'IS3R caiu 0,8%',                    icon: 'trending-down-outline'      },
  { label: 'Comprei 200 € de VWCE',             icon: 'add-circle-outline'         },
  { label: 'Analisa a minha diversificação',    icon: 'pie-chart-outline'          },
] as const

interface Props {
  visible: boolean
  onClose: () => void
  // true: desenha a conversa dentro do ecrã, sem modal nem botão de fechar.
  inline?: boolean
}

export default function InvestmentChatSheet({ visible, onClose, inline = false }: Props) {
  const insets = useSafeAreaInsets()
  const { messages, isLoading, send, clearChat, confirmAction, rejectAction, confirmingId } = useInvestmentChat()
  const { t } = useTranslation()
  const results = usePortfolioResults()
  const portfolio = results.portfolio.data
  const [input, setInput] = useState('')
  const scrollRef = useRef<ScrollView>(null)

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80)
    }
  }, [messages.length])

  function handleSend() {
    if (!input.trim()) return
    send(input.trim())
    setInput('')
  }

  const fmt = useFmt()
  const pctFmt = usePct()

  // Regra única do resultado (lib/portfolioGroups.ts): "—" quando desconhecido.
  const { result: totalPL, resultPct: totalPLPct, partial } = results.summary
  const plPos = (totalPL ?? 0) >= 0
  const plColor = totalPL === null ? colors.muted : plPos ? colors.accent : colors.dangerText

  const panel = (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={0}
          >

            {/* ── Header ── */}
            <View style={{
              flexDirection: 'row', alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10,
              borderBottomWidth: 1, borderBottomColor: colors.line,
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{
                  width: 34, height: 34, borderRadius: 17,
                  backgroundColor: colors.surface,
                  borderWidth: 1, borderColor: colors.accent,
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  <Ionicons name="trending-up" size={17} color={colors.accent} />
                </View>
                <View>
                  <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 14 }}>
                    Assistente de Portefólio
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                    Actualizações por linguagem natural · DeskMint
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {messages.length > 0 && (
                  <TouchableOpacity onPress={clearChat} hitSlop={8} style={{ padding: 4 }}>
                    <Ionicons name="trash-outline" size={17} color={colors.muted} />
                  </TouchableOpacity>
                )}
                {!inline && (
                  <TouchableOpacity onPress={onClose} hitSlop={8} style={{ padding: 4 }}>
                    <Ionicons name="close" size={20} color={colors.muted} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* ── Portfolio mini-summary ── */}
            {portfolio != null && (
              <View style={{
                flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                marginHorizontal: 14, marginTop: 10, marginBottom: 2,
                backgroundColor: colors.surface,
                borderRadius: 12, borderWidth: 1, borderColor: colors.line,
                paddingHorizontal: 14, paddingVertical: 9,
              }}>
                <View>
                  <Text style={{ color: colors.muted, fontSize: 10, marginBottom: 2 }}>
                    Portefólio actual
                  </Text>
                  <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 16 }}>
                    {fmt(portfolio.totalValue)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: colors.muted, fontSize: 10, marginBottom: 2 }}>P/L Total</Text>
                  <Text style={{ fontWeight: '700', fontSize: 13, color: plColor }}>
                    {totalPL === null ? '—' : `${plPos ? '+' : ''}${fmt(totalPL)}`}
                  </Text>
                  <Text style={{ fontSize: 11, color: plColor }}>
                    {totalPLPct === null ? '' : `${plPos ? '+' : ''}${pctFmt(totalPLPct, 2)}`}
                    {partial ? `${totalPLPct === null ? '' : ' · '}${t('investments.partialShort')}` : ''}
                  </Text>
                </View>
              </View>
            )}

            {/* ── Messages ── */}
            <ScrollView
              ref={scrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 14, paddingBottom: 8 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Empty state — quick action suggestions */}
              {messages.length === 0 && (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <Text style={{ color: colors.subtle, fontSize: 12, marginBottom: 2 }}>
                    Sugestões rápidas:
                  </Text>
                  {QUICK_ACTIONS.map((q) => (
                    <TouchableOpacity
                      key={q.label}
                      onPress={() => send(q.label)}
                      style={{
                        flexDirection: 'row', alignItems: 'center', gap: 10,
                        padding: 11, borderRadius: 12,
                        backgroundColor: colors.surface,
                        borderWidth: 1, borderColor: colors.line,
                      }}
                    >
                      <Ionicons name={q.icon} size={15} color={colors.accent} />
                      <Text style={{ color: colors.muted, fontSize: 13, flex: 1 }}>{q.label}</Text>
                      <Ionicons name="arrow-forward" size={12} color={colors.subtle} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Message bubbles */}
              {messages.map((m) => (
                <Bubble
                  key={m.id}
                  message={m}
                  onConfirm={(action) => confirmAction(m.id, action)}
                  onReject={() => rejectAction(m.id)}
                  isConfirming={confirmingId === m.id}
                />
              ))}

              {/* Loading indicator */}
              {isLoading && (
                <View style={{
                  alignSelf: 'flex-start',
                  backgroundColor: colors.surface,
                  borderRadius: 16, borderTopLeftRadius: 4,
                  padding: 13, marginBottom: 10,
                  borderWidth: 1, borderColor: colors.line,
                }}>
                  <ActivityIndicator size="small" color={colors.accent} />
                </View>
              )}
            </ScrollView>

            {/* ── Input bar ── */}
            <View style={{
              flexDirection: 'row', alignItems: 'flex-end', gap: 8,
              paddingHorizontal: 12, paddingTop: 10,
              paddingBottom: 12 + insets.bottom,
              borderTopWidth: 1, borderTopColor: colors.line,
              backgroundColor: colors.canvas,
            }}>
              <TextInput
                value={input}
                onChangeText={setInput}
                onSubmitEditing={handleSend}
                placeholder="ex: VWCE caiu 2%, comprei 150 € de IS3R…"
                placeholderTextColor={colors.subtle}
                multiline
                returnKeyType="send"
                style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: input.trim() ? colors.accent : colors.line,
                  borderRadius: 20,
                  paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10,
                  color: colors.ink, fontSize: 13,
                  maxHeight: 100,
                }}
              />
              <TouchableOpacity
                onPress={handleSend}
                disabled={!input.trim() || isLoading}
                style={{
                  width: 40, height: 40, borderRadius: 20,
                  alignItems: 'center', justifyContent: 'center',
                  backgroundColor: input.trim() && !isLoading ? colors.accent : colors.surfaceMuted,
                }}
              >
                <Ionicons
                  name="arrow-up"
                  size={18}
                  color={input.trim() && !isLoading ? colors.onBrand : colors.subtle}
                />
              </TouchableOpacity>
            </View>

          </KeyboardAvoidingView>
  )

  // Embutido: o separador Assistente abre direto na conversa (sem modal).
  if (inline) {
    return <View style={{ flex: 1, backgroundColor: colors.canvas }}>{panel}</View>
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* Overlay — tap to close */}
      <Pressable
        style={{ flex: 1, backgroundColor: colors.scrim }}
        onPress={onClose}
      >
        {/* Sheet — stop propagation */}
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            bottom: 0, left: 0, right: 0,
            height: '72%',
            backgroundColor: colors.canvas,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            overflow: 'hidden',
            borderTopWidth: 1,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderColor: colors.accentSoft,
          }}
        >
          {panel}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

// ── Message bubble ──────────────────────────────────────────────────────────

function Bubble({
  message, onConfirm, onReject, isConfirming,
}: {
  message: InvestMessage
  onConfirm: (action: PendingAction) => void
  onReject: () => void
  isConfirming: boolean
}) {
  const isUser = message.role === 'user'
  const hasPending = (message.pendingActions?.length ?? 0) > 0 && !message.actionsResolved

  return (
    <View style={{
      marginBottom: 10,
      maxWidth: '88%',
      alignSelf: isUser ? 'flex-end' : 'flex-start',
    }}>
      {!isUser && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 3 }}>
          <Ionicons name="trending-up" size={11} color={colors.accent} />
          <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '600' }}>
            {message.isAction ? 'Portefólio actualizado' : 'Assistente'}
          </Text>
        </View>
      )}
      <View style={{
        borderRadius: 16,
        borderTopRightRadius: isUser ? 4 : 16,
        borderTopLeftRadius:  isUser ? 16 : 4,
        paddingHorizontal: 13,
        paddingVertical: 9,
        backgroundColor: isUser
          ? colors.accent
          : message.isAction
          ? colors.accentSoft
          : colors.surfaceMuted,
        borderWidth: message.isAction ? 1 : 0,
        borderColor: message.isAction ? colors.accentSoft : 'transparent',
      }}>
        <Text style={{
          color: isUser ? colors.onBrand : colors.ink,
          fontSize: 13, lineHeight: 19,
        }}>
          {message.text}
        </Text>
      </View>

      {hasPending && message.pendingActions!.map((action, i) => (
        <PendingActionCard
          key={i}
          action={action}
          isConfirming={isConfirming}
          onConfirm={() => onConfirm(action)}
          onReject={onReject}
        />
      ))}
    </View>
  )
}

// ── Cartão de confirmação — nada foi escrito até o utilizador tocar aqui ────

function PendingActionCard({
  action, onConfirm, onReject, isConfirming,
}: {
  action: PendingAction
  onConfirm: () => void
  onReject: () => void
  isConfirming: boolean
}) {
  const fmt = useFmt()

  const summary = action.kind === 'update_asset_value'
    ? `${action.ativo}: ${fmt(action.valorAtual)} → ${fmt(action.novoValor)}`
    : `Aporte ${fmt(action.payload.amount_invested_eur)} em ${action.ativo}` +
      (action.unidadesCompradas ? ` (+${action.unidadesCompradas} unid.)` : '')

  return (
    <View style={{
      marginTop: 8,
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.expense,
      padding: 11,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <Ionicons name="alert-circle-outline" size={13} color={colors.expense} />
        <Text style={{ color: colors.expense, fontSize: 10, fontWeight: '700' }}>
          POR CONFIRMAR
        </Text>
      </View>
      <Text style={{ color: colors.ink, fontSize: 13, marginBottom: 10 }}>
        {summary}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TouchableOpacity
          onPress={onReject}
          disabled={isConfirming}
          style={{
            flex: 1, paddingVertical: 8, borderRadius: 10,
            alignItems: 'center', backgroundColor: colors.surfaceMuted,
            borderWidth: 1, borderColor: colors.line,
            opacity: isConfirming ? 0.5 : 1,
          }}
        >
          <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600' }}>Cancelar</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onConfirm}
          disabled={isConfirming}
          style={{
            flex: 1, paddingVertical: 8, borderRadius: 10,
            alignItems: 'center', backgroundColor: colors.accent,
            opacity: isConfirming ? 0.7 : 1,
          }}
        >
          {isConfirming
            ? <ActivityIndicator size="small" color={colors.onBrand} />
            : <Text style={{ color: colors.onBrand, fontSize: 12, fontWeight: '700' }}>Confirmar</Text>}
        </TouchableOpacity>
      </View>
    </View>
  )
}
