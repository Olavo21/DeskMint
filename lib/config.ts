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
// Ecrã Fiscal. Desligado até um contabilista rever o texto
// (notes/04-Revisao/frases-fiscais-para-contabilista.md). Desligado: sai a
// entrada do "Mais" (o único caminho para o ecrã) e, aberto por endereço, o
// ecrã mostra só um aviso. Para o ver localmente: EXPO_PUBLIC_ENABLE_FISCAL=true.
// Não ligar nos perfis do EAS nem no Vercel antes da revisão.
export const FISCAL_SCREEN_ENABLED = process.env.EXPO_PUBLIC_ENABLE_FISCAL === 'true'

export const ASSISTANT_CHAT_ENABLED = process.env.EXPO_PUBLIC_ENABLE_ASSISTANT === 'true'
