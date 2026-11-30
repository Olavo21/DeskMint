// Interruptores de produto que mudam o que a app mostra, sem apagar código.

// Planos e preços. Desligado enquanto a app está em testes: não há como pagar,
// por isso não se mostram preços nem o PlansModal, e todos os utilizadores têm
// acesso completo (os bloqueios de plano não bloqueiam nada). O plano real
// (dm_profiles.plan) continua a ser lido: o selo "Founder #N" das Definições
// depende dele.
// Para voltar a ligar: true, e rever os limites do plano gratuito em
// hooks/useSubscription.ts antes de publicar.
export const SHOW_PRICING = false
