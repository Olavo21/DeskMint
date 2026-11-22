// Chamadas à Finnhub e normalização de símbolos para a market-data.
// Sem Supabase aqui: pode ser testado contra a Finnhub real sem servir a função.

import {
  FINNHUB_TIMEOUT_MS,
  type FinnhubFailure,
  failureFromError,
  failureFromStatus,
} from "../_shared/sentry.ts";

const BASE = "https://finnhub.io/api/v1";

export type Asset = { ticker: string; assetType?: string };

export type Quote = { ticker: string; price: number; changePct: number };

export type SearchResult = {
  symbol: string;
  displaySymbol: string;
  description: string;
  type: string;
};

export type NewsItem = {
  id: number;
  category: string;
  datetime: number;
  headline: string;
  image: string;
  related: string;
  source: string;
  summary: string;
  url: string;
};

// Resultado de uma ida à Finnhub: dados, ou a falha já classificada.
export type Fetched<T> = { ok: true; data: T } | { ok: false; failure: FinnhubFailure };

// ─── Símbolos ─────────────────────────────────────────────────────────────
// Regras que antes estavam no cliente (useTickerBarQuotes):
// - CRYPTO passa a BINANCE:{BASE}USDT. Sem isto, "BTC" sozinho é uma small-cap
//   e não a Bitcoin.
// - Tudo o resto perde o sufixo de bolsa (.US, .DE, .CRYPTO…): a Finnhub não
//   aceita "NVDA.US". As bolsas europeias não existem no plano grátis; sem o
//   sufixo, um ticker europeu ou não é encontrado (sem cobertura) ou pode
//   coincidir com um símbolo americano com o mesmo nome — comportamento igual
//   ao da 1.6.0.
const SYMBOL_RE = /^[A-Z0-9][A-Z0-9.\-]{0,19}$/;

export function baseSymbol(ticker: string): string | null {
  const t = ticker.trim().toUpperCase();
  if (!SYMBOL_RE.test(t)) return null;
  const base = t.split(".")[0];
  return base.length > 0 ? base : null;
}

export function quoteSymbol(asset: Asset): string | null {
  const base = baseSymbol(asset.ticker);
  if (!base) return null;
  return asset.assetType?.toUpperCase() === "CRYPTO" ? `BINANCE:${base}USDT` : base;
}

// ─── HTTP ─────────────────────────────────────────────────────────────────
// Nunca devolver nem logar o URL: leva o token na query string.
async function get<T>(key: string, endpoint: string, path: string, symbol?: string): Promise<Fetched<T>> {
  try {
    const res = await fetch(`${BASE}${path}${path.includes("?") ? "&" : "?"}token=${key}`, {
      signal: AbortSignal.timeout(FINNHUB_TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel();
      return { ok: false, failure: failureFromStatus(endpoint, res.status, symbol) };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch (err) {
    return { ok: false, failure: failureFromError(endpoint, err, symbol) };
  }
}

// `null` = sem cobertura (a Finnhub responde 200 com c = 0 para o que não conhece).
export async function fetchQuote(key: string, symbol: string): Promise<Fetched<{ price: number; changePct: number } | null>> {
  const r = await get<{ c?: unknown; dp?: unknown }>(key, "quote", `/quote?symbol=${encodeURIComponent(symbol)}`, symbol);
  if (!r.ok) return r;
  const { c, dp } = r.data ?? {};
  if (typeof c !== "number" || !Number.isFinite(c) || c === 0) return { ok: true, data: null };
  return { ok: true, data: { price: c, changePct: typeof dp === "number" && Number.isFinite(dp) ? dp : 0 } };
}

export async function fetchSearch(key: string, q: string): Promise<Fetched<SearchResult[]>> {
  const r = await get<{ result?: unknown }>(key, "search", `/search?q=${encodeURIComponent(q)}`);
  if (!r.ok) return r;
  const list = Array.isArray(r.data?.result) ? r.data.result : [];
  return {
    ok: true,
    data: list.slice(0, 8).map((x: Record<string, unknown>) => ({
      symbol: String(x.symbol ?? ""),
      displaySymbol: String(x.displaySymbol ?? ""),
      description: String(x.description ?? ""),
      type: String(x.type ?? ""),
    })),
  };
}

function toNews(list: unknown, max: number): NewsItem[] {
  if (!Array.isArray(list)) return [];
  return list.slice(0, max).map((x: Record<string, unknown>) => ({
    id: Number(x.id ?? 0),
    category: String(x.category ?? ""),
    datetime: Number(x.datetime ?? 0),
    headline: String(x.headline ?? ""),
    image: String(x.image ?? ""),
    related: String(x.related ?? ""),
    source: String(x.source ?? ""),
    summary: String(x.summary ?? ""),
    url: String(x.url ?? ""),
  }));
}

export const MARKET_NEWS_CATEGORIES = ["general", "forex", "merger"] as const;
export type MarketNewsCategory = typeof MARKET_NEWS_CATEGORIES[number];

export async function fetchMarketNews(key: string, category: MarketNewsCategory): Promise<Fetched<NewsItem[]>> {
  const r = await get<unknown>(key, "news", `/news?category=${category}`);
  return r.ok ? { ok: true, data: toNews(r.data, 30) } : r;
}

function dateRange(daysBack: number) {
  const to = new Date();
  const from = new Date(to.getTime() - daysBack * 86_400_000);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

export async function fetchCompanyNews(key: string, symbol: string, daysBack: number): Promise<Fetched<NewsItem[]>> {
  const { from, to } = dateRange(daysBack);
  const r = await get<unknown>(
    key, "company-news", `/company-news?symbol=${encodeURIComponent(symbol)}&from=${from}&to=${to}`, symbol,
  );
  return r.ok ? { ok: true, data: toNews(r.data, 8) } : r;
}

// Junta as notícias de vários símbolos: sem repetidos (por URL), mais
// recentes primeiro, no máximo 25 — igual ao getMultiNews da 1.6.0.
export function mergeNews(lists: NewsItem[][]): NewsItem[] {
  const seen = new Set<string>();
  return lists.flat()
    .filter((n) => (seen.has(n.url) ? false : (seen.add(n.url), true)))
    .sort((a, b) => b.datetime - a.datetime)
    .slice(0, 25);
}
