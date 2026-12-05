import { useState } from 'react'
import {
  View, Text, TouchableOpacity, ActivityIndicator,
  Linking, ScrollView,
} from 'react-native'
import { useMarketNews, NEWS_CATEGORIES, type NewsCategory, type NewsItem } from '../../hooks/useMarketNews'
import { isRateLimited, RATE_LIMIT_MESSAGE } from '../../lib/marketData'
import { colors } from '../../lib/theme'

function timeAgo(unix: number) {
  const diff = Math.floor((Date.now() / 1000 - unix) / 60)
  if (diff < 60)   return `${diff}m`
  if (diff < 1440) return `${Math.floor(diff / 60)}h`
  return `${Math.floor(diff / 1440)}d`
}

function NewsCard({ item, categoryLabel, accentColor }: {
  item: NewsItem
  categoryLabel: string
  accentColor: string
}) {
  return (
    <TouchableOpacity
      onPress={() => Linking.openURL(item.url)}
      activeOpacity={0.72}
      style={{
        width: 168,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 14,
        padding: 12,
        justifyContent: 'space-between',
        gap: 8,
      }}
    >
      {/* Category pill */}
      <View style={{
        alignSelf: 'flex-start',
        backgroundColor: accentColor + '18',
        borderWidth: 1,
        borderColor: accentColor + '44',
        borderRadius: 20,
        paddingHorizontal: 8,
        paddingVertical: 3,
      }}>
        <Text style={{ color: accentColor, fontSize: 10, fontWeight: '700' }}>
          {categoryLabel}
        </Text>
      </View>

      {/* Headline */}
      <Text
        style={{ color: colors.ink, fontSize: 12, fontWeight: '600', lineHeight: 17, flex: 1 }}
        numberOfLines={3}
      >
        {item.headline}
      </Text>

      {/* Source + time */}
      <Text style={{ color: colors.muted, fontSize: 10 }} numberOfLines={1}>
        {item.source} · {timeAgo(item.datetime)}
      </Text>
    </TouchableOpacity>
  )
}

function NewsFeed({ category }: { category: NewsCategory }) {
  const { data, isLoading, isError, error, refetch } = useMarketNews(category)

  const cat = NEWS_CATEGORIES.find((c) => c.key === category)
  const accentColor = cat?.color ?? colors.accent
  const categoryLabel = cat?.label ?? category

  if (isLoading) {
    return (
      <View className="py-6 items-center">
        <ActivityIndicator color={colors.accent} size="small" />
      </View>
    )
  }

  if (isError) {
    return (
      <View className="flex-row items-center justify-between py-4">
        <Text className="text-muted text-sm flex-1 mr-3">
          {isRateLimited(error) ? RATE_LIMIT_MESSAGE : 'Erro ao carregar notícias.'}
        </Text>
        <TouchableOpacity onPress={() => refetch()}>
          <Text className="text-accent text-sm font-medium">Tentar novamente</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (!data || data.length === 0) {
    return (
      <View className="py-6 items-center">
        <Text className="text-subtle text-sm">Nenhuma notícia recente</Text>
      </View>
    )
  }

  const seen = new Set<string>()
  const unique = data.filter((item) => {
    if (seen.has(item.url)) return false
    seen.add(item.url)
    return true
  }).slice(0, 10)

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 10, paddingRight: 4 }}
    >
      {unique.map((item, i) => (
        <NewsCard
          key={`${item.url ?? item.id}-${i}`}
          item={item}
          categoryLabel={categoryLabel}
          accentColor={accentColor}
        />
      ))}
    </ScrollView>
  )
}

export default function MarketNews() {
  const [category, setCategory] = useState<NewsCategory>('portfolio')

  return (
    <View>
      {/* Title row */}
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-ink font-bold text-base">Notícias do Mercado</Text>
        <View className="w-2 h-2 rounded-full bg-accent" />
      </View>

      {/* Category chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mb-3"
        contentContainerStyle={{ paddingRight: 8 }}
      >
        <View className="flex-row gap-1.5">
          {NEWS_CATEGORIES.map((cat) => {
            const active = category === cat.key
            return (
              <TouchableOpacity
                key={cat.key}
                onPress={() => setCategory(cat.key)}
                className="flex-row items-center gap-1 rounded-full px-3 py-1.5 border"
                style={{
                  backgroundColor: active ? cat.color + '22' : colors.surface,
                  borderColor:     active ? cat.color + '88' : colors.line,
                }}
              >
                <Text style={{ fontSize: 10 }}>{cat.icon}</Text>
                <Text
                  style={{ color: active ? cat.color : colors.muted, fontSize: 11, fontWeight: active ? '700' : '500' }}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </ScrollView>

      {/* Horizontal card feed */}
      <NewsFeed category={category} />
    </View>
  )
}
