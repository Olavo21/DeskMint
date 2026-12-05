import { useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { getInvestsAnswer } from '../lib/onboardingAnswers'

export function useTutorial() {
  const session   = useAuthStore((s) => s.session)
  const profile   = useAuthStore((s) => s.profile)
  const setProfile = useAuthStore((s) => s.setProfile)
  const qc        = useQueryClient()
  const uid       = session?.user.id

  const hasTransaction = useQuery({
    queryKey: ['quickstart-has-transaction', uid],
    enabled: !!uid && !profile?.quickstart_completed,
    queryFn: async () => {
      const { count } = await supabase
        .from('dm_expenses')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', uid!)
      return (count ?? 0) > 0
    },
  })

  const hasBucket = useQuery({
    queryKey: ['quickstart-has-bucket', uid],
    enabled: !!uid && !profile?.quickstart_completed,
    queryFn: async () => {
      const { count } = await supabase
        .from('dm_saving_buckets')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', uid!)
      return (count ?? 0) > 0
    },
  })

  // "Investes?" do onboarding: a quem respondeu XTB / Trading 212 / outra
  // aparece o passo "Adiciona os teus investimentos".
  const investsAnswer = useQuery({
    queryKey: ['onboarding-invests'],
    enabled: !!uid && !profile?.quickstart_completed,
    queryFn: getInvestsAnswer,
  })
  const wantsInvestStep = !!investsAnswer.data && investsAnswer.data !== 'no'

  const hasAssets = useQuery({
    queryKey: ['quickstart-has-assets', uid],
    enabled: !!uid && !profile?.quickstart_completed && wantsInvestStep,
    queryFn: async () => {
      const { count } = await supabase
        .from('dm_portfolio_assets')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', uid!)
      return (count ?? 0) > 0
    },
  })

  const complete = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from('dm_profiles')
        .update({ quickstart_completed: true })
        .eq('id', uid!)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      if (profile) setProfile({ ...profile, quickstart_completed: true })
      qc.invalidateQueries({ queryKey: ['quickstart-has-transaction'] })
      qc.invalidateQueries({ queryKey: ['quickstart-has-bucket'] })
      qc.invalidateQueries({ queryKey: ['quickstart-has-assets'] })
    },
  })

  // Auto-complete when all steps are done
  useEffect(() => {
    if (
      !profile?.quickstart_completed &&
      investsAnswer.isFetched &&
      hasTransaction.data === true &&
      hasBucket.data === true &&
      (!wantsInvestStep || hasAssets.data === true) &&
      !complete.isPending
    ) {
      complete.mutate()
    }
  }, [hasTransaction.data, hasBucket.data, hasAssets.data, wantsInvestStep, investsAnswer.isFetched, profile?.quickstart_completed])

  const steps: { key: string; label: string; done: boolean; route: string | null }[] = [
    { key: 'account',     label: 'Cria a tua conta',              done: true,                          route: null },
    { key: 'transaction', label: 'Regista a primeira transação',   done: hasTransaction.data === true,  route: '/(tabs)/orcamento' },
    { key: 'bucket',      label: 'Cria o primeiro objetivo',       done: hasBucket.data === true,       route: '/(tabs)/orcamento' },
    ...(wantsInvestStep
      ? [{ key: 'investments', label: 'Adiciona os teus investimentos', done: hasAssets.data === true, route: '/(tabs)/investimentos' }]
      : []),
  ]

  const completedCount = steps.filter((s) => s.done).length
  const isVisible      = !!uid && !profile?.quickstart_completed

  return { steps, completedCount, total: steps.length, isVisible, complete }
}
