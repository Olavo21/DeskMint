import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import type { DmPortfolioLot } from '../types/database'
import type { TablesInsert } from '../types/database'

// A situação fiscal de cada lote depende do tipo de ativo: calcula-se com
// `lotTaxStatus` (lib/irsLots.ts) onde o tipo é conhecido (LotsModal).
export type LotWithIrs = DmPortfolioLot & {
  daysHeld: number
  totalCost: number
}

export function localIsoToday(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function enrichLot(lot: DmPortfolioLot): LotWithIrs {
  // Compara strings ISO → ambas interpretadas como UTC midnight → sem desvio de fuso
  const daysHeld = Math.floor(
    (Date.parse(localIsoToday()) - Date.parse(lot.purchase_date)) / 86_400_000,
  )
  const totalCost = lot.quantity * lot.unit_price
  return { ...lot, daysHeld, totalCost }
}

export function usePortfolioLots(assetId: string | null) {
  const session    = useAuthStore((s) => s.session)
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['portfolio-lots', assetId, session?.user.id],
    enabled: !!session && !!assetId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('dm_portfolio_lots')
        .select('*')
        .eq('user_id', session!.user.id)
        .eq('asset_id', assetId!)
        .order('purchase_date', { ascending: false })

      if (error) throw error
      return (data as DmPortfolioLot[]).map(enrichLot)
    },
  })

  const create = useMutation({
    mutationFn: async (payload: Omit<TablesInsert<'dm_portfolio_lots'>, 'user_id'>) => {
      const { error } = await supabase
        .from('dm_portfolio_lots')
        .insert({ ...payload, user_id: session!.user.id })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-lots', assetId] })
      queryClient.invalidateQueries({ queryKey: ['portfolio', 'lots-all'] })
    },
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('dm_portfolio_lots')
        .delete()
        .eq('id', id)
        .eq('user_id', session!.user.id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-lots', assetId] })
      queryClient.invalidateQueries({ queryKey: ['portfolio', 'lots-all'] })
    },
  })

  return { ...query, create, remove }
}

// Todos os lotes do utilizador (só o necessário para o custo das posições na
// Carteira: lib/portfolioGroups.ts → costBasis). Só lotes abertos.
export function useAllPortfolioLots() {
  const session = useAuthStore((s) => s.session)
  return useQuery({
    queryKey: ['portfolio', 'lots-all', session?.user.id],
    enabled: !!session,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('dm_portfolio_lots')
        .select('asset_id, quantity, unit_price')
        .eq('user_id', session!.user.id)
        .is('closed_at', null) // lotes fechados não contam para as unidades nem para "Faltam lotes"
      if (error) throw error
      return (data ?? []).filter((l): l is typeof l & { asset_id: string } => l.asset_id !== null).map((l) => ({ asset_id: l.asset_id, quantity: Number(l.quantity), unit_price: Number(l.unit_price) }))
    },
  })
}
