-- Por aplicar (22 nov 2026). Registado aqui como histórico: o projeto não usa
-- supabase/migrations, e este ficheiro não é aplicado por nenhuma ferramenta.
--
-- Cache partilhada da edge function market-data (proxy da Finnhub, 1.7.0).
-- Cotações, pesquisa e notícias são dados públicos e não do utilizador, por isso
-- uma linha serve todos os utilizadores. A chave é a operação + os parâmetros
-- normalizados (ex.: 'quote:NVDA', 'company-news:AAPL:7', 'search:apple').
-- O TTL é decidido pela função ao ler; aqui só se guarda quando foi obtido.
-- Regra de sempre: só se guardam respostas ok (ver dm_fundamentals_cache).

create table public.dm_market_cache (
  key        text primary key check (char_length(key) between 1 and 200),
  payload    jsonb not null,
  fetched_at timestamptz not null default now()
);

create index dm_market_cache_fetched_at_idx on public.dm_market_cache (fetched_at);

-- RLS ligado e sem políticas: anon e authenticated não leem nem escrevem.
-- Só a edge function, com a service_role, toca nesta tabela.
alter table public.dm_market_cache enable row level security;
