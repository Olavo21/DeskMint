import { colors } from '../lib/theme'
import { useAuthStore } from '../stores/authStore'
import { SHOW_PRICING } from '../lib/config'

type Plan = 'FREE' | 'PRO' | 'FOUNDER'

export type PlanFeatures = {
  plan:         Plan
  isFounder:    boolean
  founderNumber: number | null
  // Acesso a tudo o que é pago. Com SHOW_PRICING desligado é sempre true
  // (fase de testes). É isto que os bloqueios devem ler, não o `plan`.
  hasFullAccess: boolean
}

const PLAN_FEATURES: Record<Plan, PlanFeatures> = {
  FREE:    { plan: 'FREE',    isFounder: false, founderNumber: null, hasFullAccess: false },
  PRO:     { plan: 'PRO',     isFounder: false, founderNumber: null, hasFullAccess: true },
  FOUNDER: { plan: 'FOUNDER', isFounder: true,  founderNumber: null, hasFullAccess: true },
}

export function usePlan(): PlanFeatures {
  const profile = useAuthStore((s) => s.profile)
  let plan = (profile?.plan ?? 'FREE') as Plan

  // FOUNDER é vitalício (sem expiração). Para os restantes planos pagos,
  // uma subscrição expirada reverte o acesso para FREE.
  if (plan !== 'FOUNDER' && profile?.plan_expires_at && new Date(profile.plan_expires_at) < new Date()) {
    plan = 'FREE'
  }

  const features = PLAN_FEATURES[plan] ?? PLAN_FEATURES.FREE
  return {
    ...features,
    founderNumber: profile?.founder_number ?? null,
    hasFullAccess: !SHOW_PRICING || features.hasFullAccess,
  }
}

export const PLAN_NAMES: Record<Plan, string> = {
  FREE:    'Gratuito',
  PRO:     'Premium',
  FOUNDER: 'Founder',
}

export const PLAN_COLORS: Record<Plan, string> = {
  FREE:    colors.muted,
  PRO:     colors.wants,
  FOUNDER: colors.warning,
}

export const FOUNDER_SLOTS = 10
