import { useQuery } from '@tanstack/react-query'
import { getCompanyNews } from '../lib/newsApi'
import { isRateLimited } from '../lib/marketData'

export function useCompanyNews(symbol: string | null) {
  return useQuery({
    queryKey: ['company-news', symbol],
    enabled: !!symbol,
    staleTime: 5 * 60_000,
    retry: (count, err) => !isRateLimited(err) && count < 1,
    queryFn: () => getCompanyNews(symbol!),
  })
}
