// Interruptores de produto que mudam o que a app mostra, sem apagar código.

// Planos e preços. Desligado enquanto a app está em testes: não há como pagar,
// por isso não se mostram preços nem o PlansModal, e todos os utilizadores têm
// acesso completo (os bloqueios de plano não bloqueiam nada). O plano real
// (dm_profiles.plan) continua a ser lido: o selo "Founder #N" das Definições
// depende dele.
// Para voltar a ligar: true, e rever os limites do plano gratuito em
// hooks/useSubscription.ts antes de publicar.
export const SHOW_PRICING = false

// Conversa com o Sr. Mint (investment-chat, custo na Anthropic). Desligada em
// production até haver limite diário por utilizador e decisão sobre o modelo.
// Desligada: o separador Assistente não aparece (4 separadores) e as
// estatísticas do portfólio estão no Investir. Ligada: o Assistente abre na conversa.
export const ASSISTANT_CHAT_ENABLED = process.env.EXPO_PUBLIC_ENABLE_ASSISTANT === 'true'
