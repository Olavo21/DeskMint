import { useQuery } from '@tanstack/react-query'
import {
  getMarketNews, getSectorNews, getPortfolioNews,
  type NewsItem,
} from '../lib/newsApi'
import { supabase } from '../lib/supabase'
import { isRateLimited } from '../lib/marketData'
import { useAuthStore } from '../stores/authStore'
import { newsColors } from '../lib/theme'

export type NewsCategory =
  | 'portfolio'
  | 'geral'
  | 'tech'
  | 'semi'
  | 'finance'
  | 'health'
  | 'energy'
  | 'consumer'
  | 'industry'

export const NEWS_CATEGORIES: { key: NewsCategory; label: string; icon: string; color: string }[] = [
  { key: 'portfolio', label: 'Portfolio',      icon: '⭐', color: newsColors.portfolio },
  { key: 'geral',    label: 'Mercado',         icon: '🌍', color: newsColors.geral },
  { key: 'tech',     label: 'Tecnologia',      icon: '💻', color: newsColors.tech },
  { key: 'semi',     label: 'Semicondutores',  icon: '🔬', color: newsColors.semi },
  { key: 'finance',  label: 'Financeiro',      icon: '🏦', color: newsColors.finance },
  { key: 'health',   label: 'Saúde',           icon: '💊', color: newsColors.health },
  { key: 'energy',   label: 'Energia',         icon: '⚡', color: newsColors.energy },
  { key: 'consumer', label: 'Consumo',         icon: '🛒', color: newsColors.consumer },
  { key: 'industry', label: 'Industrial',      icon: '🏭', color: newsColors.industry },
]

const FETCHERS: Record<Exclude<NewsCategory, 'portfolio'>, () => Promise<NewsItem[]>> = {
  geral:    () => getMarketNews('general'),
  tech:     getSectorNews.tech,
  semi:     getSectorNews.semi,
  finance:  getSectorNews.finance,
  health:   getSectorNews.health,
  energy:   getSectorNews.energy,
  consumer: getSectorNews.consumer,
  industry: getSectorNews.industry,
}

export function useMarketNews(category: NewsCategory) {
  const session = useAuthStore((s) => s.session)

  return useQuery({
    queryKey: ['market-news', category, session?.user.id],
    staleTime: 1000 * 60 * 30, // cache 30 min — poupa chamadas à API
    retry: (count, err) => !isRateLimited(err) && count < 1,
    queryFn: async () => {
      if (category === 'portfolio') {
        // Buscar tickers do portfolio do utilizador
        const { data } = await supabase
          .from('dm_portfolio_assets')
          .select('ticker')
          .eq('user_id', session!.user.id)
        const tickers = (data ?? []).map((a: { ticker: string }) => a.ticker)
        return getPortfolioNews(tickers)
      }
      return FETCHERS[category]()
    },
  })
}

export type { NewsItem }
