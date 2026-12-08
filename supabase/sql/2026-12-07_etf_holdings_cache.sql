-- 1.10.0, passo 2: composição dos ETF partilhada (7 dez 2026). APLICADO a 8 dez 2026.
--
-- Uma linha por ETF (símbolo Yahoo), igual para todos os utilizadores. Escreve só
-- a Edge Function etf-composition (service_role); os utilizadores só leem.
-- Cache de 30 dias, controlada pela função com fetched_at.
--
-- Nome: dm_etf_composition já existe e é a composição MANUAL por utilizador
-- (user_id, etf_id = id do ativo, company_ticker, weight_pct), que fica como
-- último recurso. Por isso a tabela partilhada tem outro nome. Nome aprovado a 7 dez 2026.
--
-- O símbolo é validado na função (formato, ativo do tipo ETF na carteira de
-- quem pede, quoteType ETF na Yahoo); o check do formato é a segunda barreira.
--
-- Respostas vazias (0 posições e 0 setores) não se guardam: a função devolve
-- "sem_cobertura" e o ecrã mostra o caminho manual.

begin;

create table if not exists public.dm_etf_holdings_cache (
  symbol          text primary key              -- símbolo Yahoo, ex. 'VWCE.DE'
                  check (symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,19}$'),
  holdings        jsonb not null default '[]',  -- [{ ticker, name, weight }] (fração), até 10
  top_weight      numeric,                      -- soma dos pesos do top 10 (ex. 0.25)
  sectors         jsonb not null default '[]',  -- [{ sector, weight }] (fração), cobre o ETF todo
  stock_weight    numeric,
  bond_weight     numeric,
  fund_family     text,
  source          text not null default 'yahoo' check (source in ('yahoo', 'issuer')),
  fetched_at      timestamptz not null default now()
);

alter table public.dm_etf_holdings_cache enable row level security;

create policy etf_holdings_cache_read on public.dm_etf_holdings_cache
  for select to authenticated using (true);

-- Sem políticas de escrita: só a service_role (que ignora o RLS) escreve.
revoke insert, update, delete, truncate on public.dm_etf_holdings_cache from anon, authenticated;

commit;
