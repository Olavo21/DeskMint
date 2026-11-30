// market-data: proxy da Finnhub para a app (1.7.0). A chave da Finnhub existe
// só aqui (Deno.env FINNHUB_KEY); a app chama esta função com o JWT do
// utilizador. Lista fechada de operações — nunca um proxy genérico de caminhos.
// Spec: notes/02-Features/finnhub-proxy.md.
//
// POST { op: "quotes",       assets: [{ ticker, assetType }] }   (1–30)
// POST { op: "search",       q }                                  (1–40 caracteres)
// POST { op: "market-news",  category: "general"|"forex"|"merger" }
// POST { op: "company-news", tickers: [..], daysBack? }           (1–10, 1–30 dias)
//
// Resposta: { status, data }. status = "ok" | "sem_cobertura" | "limite_pedidos" | "erro".
// Os problemas da Finnhub vêm com HTTP 200 e o status no corpo; os códigos HTTP
// de erro ficam para pedidos inválidos (400), sem sessão (401) e para o limite
// por utilizador desta função (429, também com status "limite_pedidos").

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import type { Database, Json } from "../../../types/database.ts";
import { type FinnhubFailure, reportFinnhubFailures, reportToSentry } from "../_shared/sentry.ts";
import { corsHeaders } from "../_shared/cors.ts";
import {
  type Asset,
  baseSymbol,
  type Fetched,
  fetchCompanyNews,
  fetchMarketNews,
  fetchQuote,
  fetchSearch,
  MARKET_NEWS_CATEGORIES,
  type MarketNewsCategory,
  mergeNews,
  type NewsItem,
  type Quote,
  quoteSymbol,
} from "./finnhub.ts";

const FINNHUB_KEY = Deno.env.get("FINNHUB_KEY") ?? "";
const ENDPOINT_NAME = "market-data";

// CORS: deskmint.app e www.deskmint.app (ver _shared/cors.ts). Os cabeçalhos
// dependem da Origin do pedido, por isso são postos no Deno.serve, não aqui.
const SECURITY_HEADERS = { "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" };

// TTL por operação. Dados públicos: a cache é partilhada por todos os utilizadores.
const TTL_MS = {
  quote: 60_000,
  search: 24 * 60 * 60_000,
  news: 5 * 60_000,
} as const;

// Limite por utilizador. Uma ida à app com o TickerBar visível gasta ~60/h
// (um pedido em lote por minuto); notícias e pesquisa somam pouco. Pedidos que
// falham do lado da Finnhub não contam (mesma regra da stock-fundamentals).
const RATE_LIMIT_MAX = 300;
const RATE_LIMIT_WINDOW_MS = 60 * 60_000;

// Finnhub grátis: 30 pedidos/s. Nunca mais de 8 em paralelo por pedido.
const MAX_PARALLEL = 8;

type Status = "ok" | "sem_cobertura" | "limite_pedidos" | "erro";
type SB = ReturnType<typeof createClient<Database>>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...SECURITY_HEADERS, "Content-Type": "application/json" },
  });
}

class BadRequest extends Error {}

function statusFrom(failures: FinnhubFailure[], hasData: boolean): Status {
  if (failures.some((f) => f.kind === "rate_limit")) return "limite_pedidos";
  if (failures.length > 0 && !hasData) return "erro";
  return hasData ? "ok" : "sem_cobertura";
}

async function pool<T, R>(items: T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
}

// ─── Cache partilhada ─────────────────────────────────────────────────────
// Lê várias chaves de uma vez; devolve só as que ainda estão dentro do TTL.
async function readCache(admin: SB, keys: string[], ttlMs: number): Promise<Map<string, Json>> {
  const hits = new Map<string, Json>();
  if (keys.length === 0) return hits;
  const { data, error } = await admin
    .from("dm_market_cache")
    .select("key, payload, fetched_at")
    .in("key", keys);
  if (error) {
    // Uma cache em baixo não pode parar a função: segue para a Finnhub.
    console.error("market_cache read error:", error.message);
    return hits;
  }
  const now = Date.now();
  for (const row of data ?? []) {
    if (now - new Date(row.fetched_at).getTime() < ttlMs) hits.set(row.key, row.payload);
  }
  return hits;
}

// Só respostas ok entram na cache (03-Decisoes/cache-nao-guarda-falhas).
async function writeCache(admin: SB, rows: { key: string; payload: Json }[]): Promise<void> {
  if (rows.length === 0) return;
  const fetched_at = new Date().toISOString();
  const { error } = await admin
    .from("dm_market_cache")
    .upsert(rows.map((r) => ({ ...r, fetched_at })), { onConflict: "key" });
  if (error) console.error("market_cache upsert error:", error.message);
}

// Uma vez em cada ~100 pedidos, apaga o que já não serve a ninguém: entradas
// da cache com mais de 2 dias e contadores do limite com mais de 1 dia.
async function maybeCleanup(admin: SB): Promise<void> {
  if (Math.random() > 0.01) return;
  const day = 24 * 60 * 60_000;
  const [cache, rl] = await Promise.all([
    admin.from("dm_market_cache").delete().lt("fetched_at", new Date(Date.now() - 2 * day).toISOString()),
    admin.from("dm_rate_limits").delete()
      .eq("endpoint", ENDPOINT_NAME)
      .lt("created_at", new Date(Date.now() - day).toISOString()),
  ]);
  if (cache.error) console.error("market_cache cleanup error:", cache.error.message);
  if (rl.error) console.error("rate_limits cleanup error:", rl.error.message);
}

// ─── Operações ────────────────────────────────────────────────────────────
type OpResult = { status: Status; data: unknown; failures: FinnhubFailure[] };

async function opQuotes(admin: SB, body: Record<string, unknown>): Promise<OpResult> {
  const raw = body.assets;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 30) throw new BadRequest("assets");

  // ticker original → símbolo da Finnhub. Ativos com ticker inválido ficam de fora.
  const assets = raw.map((a) => {
    const asset: Asset = {
      ticker: String((a as Asset)?.ticker ?? ""),
      assetType: typeof (a as Asset)?.assetType === "string" ? (a as Asset).assetType : undefined,
    };
    return { ticker: asset.ticker, symbol: quoteSymbol(asset) };
  }).filter((a): a is { ticker: string; symbol: string } => a.symbol !== null);

  const symbols = [...new Set(assets.map((a) => a.symbol))];
  const cached = await readCache(admin, symbols.map((s) => `quote:${s}`), TTL_MS.quote);

  const failures: FinnhubFailure[] = [];
  const fresh: { key: string; payload: Json }[] = [];
  const bySymbol = new Map<string, { price: number; changePct: number } | null>();

  for (const s of symbols) {
    const hit = cached.get(`quote:${s}`) as { price?: number; changePct?: number } | undefined;
    if (hit) bySymbol.set(s, typeof hit.price === "number" ? { price: hit.price, changePct: hit.changePct ?? 0 } : null);
  }
  const misses = symbols.filter((s) => !bySymbol.has(s));
  const results = await pool(misses, (s) => fetchQuote(FINNHUB_KEY, s));
  misses.forEach((s, i) => {
    const r = results[i];
    if (!r.ok) { failures.push(r.failure); return; }
    bySymbol.set(s, r.data);
    // "Sem cobertura" não é uma falha: guarda-se para não perguntar outra vez.
    fresh.push({ key: `quote:${s}`, payload: r.data ?? { none: true } });
  });
  await writeCache(admin, fresh);

  const quotes: Quote[] = [];
  for (const a of assets) {
    const q = bySymbol.get(a.symbol);
    if (q) quotes.push({ ticker: a.ticker, price: q.price, changePct: q.changePct });
  }
  return { status: statusFrom(failures, quotes.length > 0), data: quotes, failures };
}

async function opSearch(admin: SB, body: Record<string, unknown>): Promise<OpResult> {
  const q = typeof body.q === "string" ? body.q.trim() : "";
  if (q.length < 1 || q.length > 40) throw new BadRequest("q");
  const key = `search:${q.toLowerCase()}`;

  const hit = (await readCache(admin, [key], TTL_MS.search)).get(key);
  if (hit) return { status: (hit as unknown[]).length ? "ok" : "sem_cobertura", data: hit, failures: [] };

  const r = await fetchSearch(FINNHUB_KEY, q);
  if (!r.ok) return { status: statusFrom([r.failure], false), data: [], failures: [r.failure] };
  await writeCache(admin, [{ key, payload: r.data as unknown as Json }]);
  return { status: r.data.length ? "ok" : "sem_cobertura", data: r.data, failures: [] };
}

async function opMarketNews(admin: SB, body: Record<string, unknown>): Promise<OpResult> {
  const category = body.category as MarketNewsCategory;
  if (!MARKET_NEWS_CATEGORIES.includes(category)) throw new BadRequest("category");
  const key = `news:${category}`;

  const hit = (await readCache(admin, [key], TTL_MS.news)).get(key);
  if (hit) return { status: (hit as unknown[]).length ? "ok" : "sem_cobertura", data: hit, failures: [] };

  const r = await fetchMarketNews(FINNHUB_KEY, category);
  if (!r.ok) return { status: statusFrom([r.failure], false), data: [], failures: [r.failure] };
  await writeCache(admin, [{ key, payload: r.data as unknown as Json }]);
  return { status: r.data.length ? "ok" : "sem_cobertura", data: r.data, failures: [] };
}

async function opCompanyNews(admin: SB, body: Record<string, unknown>): Promise<OpResult> {
  const raw = body.tickers;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 10) throw new BadRequest("tickers");
  const daysBack = body.daysBack === undefined ? 7 : Number(body.daysBack);
  if (!Number.isInteger(daysBack) || daysBack < 1 || daysBack > 30) throw new BadRequest("daysBack");

  const symbols = [...new Set(raw.map((t) => baseSymbol(String(t))).filter((s): s is string => s !== null))];
  const keyOf = (s: string) => `company-news:${s}:${daysBack}`;
  const cached = await readCache(admin, symbols.map(keyOf), TTL_MS.news);

  const failures: FinnhubFailure[] = [];
  const fresh: { key: string; payload: Json }[] = [];
  const lists = new Map<string, NewsItem[]>();
  for (const s of symbols) {
    const hit = cached.get(keyOf(s));
    if (hit) lists.set(s, hit as unknown as NewsItem[]);
  }
  const misses = symbols.filter((s) => !lists.has(s));
  const results: Fetched<NewsItem[]>[] = await pool(misses, (s) => fetchCompanyNews(FINNHUB_KEY, s, daysBack));
  misses.forEach((s, i) => {
    const r = results[i];
    if (!r.ok) { failures.push(r.failure); return; }
    lists.set(s, r.data);
    fresh.push({ key: keyOf(s), payload: r.data as unknown as Json });
  });
  await writeCache(admin, fresh);

  // Um símbolo: a lista dele, tal como vem (StockDetailModal). Vários: juntas.
  const news = symbols.length === 1 ? (lists.get(symbols[0]) ?? []) : mergeNews([...lists.values()]);
  return { status: statusFrom(failures, news.length > 0), data: news, failures };
}

const OPS: Record<string, (admin: SB, body: Record<string, unknown>) => Promise<OpResult>> = {
  "quotes": opQuotes,
  "search": opSearch,
  "market-news": opMarketNews,
  "company-news": opCompanyNews,
};

// ─── Handler ──────────────────────────────────────────────────────────────
// Todas as respostas, incluindo as de erro, levam os cabeçalhos de CORS.
Deno.serve(async (req) => {
  const res = await handle(req);
  for (const [k, v] of Object.entries(corsHeaders(req))) res.headers.set(k, v);
  return res;
});

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: SECURITY_HEADERS });
  if (req.method !== "POST") return json({ status: "erro", error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const sb = createClient<Database>(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ status: "erro", error: "Unauthorized" }, 401);

  // service_role só para a cache partilhada (RLS sem políticas) e a limpeza.
  // Nunca para dados do utilizador.
  const admin = createClient<Database>(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
    if (!body || typeof body !== "object") throw new Error();
  } catch {
    return json({ status: "erro", error: "Invalid body" }, 400);
  }
  const op = OPS[String(body.op)];
  if (!op) return json({ status: "erro", error: "Unknown op" }, 400);

  try {
    const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
    const { count, error: countError } = await sb
      .from("dm_rate_limits")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("endpoint", ENDPOINT_NAME)
      .gte("created_at", windowStart);
    if (countError) console.error("rate_limits count error:", countError.message);
    if ((count ?? 0) >= RATE_LIMIT_MAX) {
      return json({ status: "limite_pedidos", data: null }, 429);
    }

    const result = await op(admin, body);

    const counts = result.status === "ok" || result.status === "sem_cobertura";
    const [rl] = await Promise.all([
      counts ? sb.from("dm_rate_limits").insert({ user_id: user.id, endpoint: ENDPOINT_NAME }) : null,
      result.failures.length ? reportFinnhubFailures(ENDPOINT_NAME, user.id, result.failures) : null,
      maybeCleanup(admin),
    ]);
    if (rl?.error) console.error("rate_limits insert error:", rl.error.message);

    return json({ status: result.status, data: result.data });
  } catch (err) {
    if (err instanceof BadRequest) return json({ status: "erro", error: `Invalid ${err.message}` }, 400);
    // Nunca devolver o erro real ao cliente: só o servidor o vê.
    console.error("market-data error:", err instanceof Error ? err.message : err);
    await reportToSentry(err, { fn: ENDPOINT_NAME, userId: user.id, extra: { op: body.op } });
    return json({ status: "erro", data: null }, 500);
  }
}
