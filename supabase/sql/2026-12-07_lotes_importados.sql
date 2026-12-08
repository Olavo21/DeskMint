-- 1.10.0, passo 1: lotes criados pela importação da XTB (7 dez 2026). APLICADO a 8 dez 2026 (testado antes numa transação revertida: DELETE de importado recusado, órfão fechado visível ao dono, apagar a conta → 0 lotes).
--
-- Cada linha "BUY" das posições abertas da XTB passa a ser um lote, com o ID da
-- posição da XTB em external_id. Reimportar faz upsert por (user_id, source,
-- external_id): não duplica.
--
-- Regra (decidida a 7 dez 2026): um lote importado NUNCA é apagado. O relatório
-- de posições abertas só mostra o que ainda se tem; quando uma compra deixa de
-- vir no ficheiro (vendida), o lote fica com closed_at preenchido e mantém a
-- data, a quantidade e o preço de compra, que são o que o IRS precisa. Se a
-- compra voltar a aparecer num export posterior, o lote reabre (closed_at nulo).
--
-- Lotes fechados não contam para as unidades atuais nem para "Faltam lotes"
-- (a app filtra closed_at is null).
--
-- Venda parcial: quantity passa a ser a quantidade ainda aberta;
-- opened_quantity guarda a maior quantidade alguma vez vista para essa compra
-- e nunca desce. A diferença é a parte vendida (as mais-valias realizadas vêm
-- depois, da folha "Posições fechadas", em backlog).
--
-- Os lotes manuais ficam com source = 'manual' e external_id nulo: a restrição
-- única não os apanha (em Postgres os NULL não colidem) e a importação nunca
-- lhes toca.
--
-- Estado verificado a 7 dez 2026 (só leitura): colunas id, user_id, asset_id,
-- ticker, quantity (> 0), unit_price, purchase_date, broker (default ''),
-- created_at, updated_at; política "users manage own lots" (ALL); 1 lote na
-- tester@. Os lotes existentes ficam todos 'manual' (o default), o que é
-- verdade: até hoje só se criavam à mão.

begin;

alter table public.dm_portfolio_lots
  add column if not exists source          text not null default 'manual',
  add column if not exists external_id     text,
  add column if not exists closed_at       timestamptz,
  add column if not exists opened_quantity numeric;

alter table public.dm_portfolio_lots
  add constraint dm_portfolio_lots_source_check
  check (source in ('manual', 'xtb', 't212'));

-- Um lote importado tem sempre ID externo; um manual nunca tem.
alter table public.dm_portfolio_lots
  add constraint dm_portfolio_lots_external_id_check
  check ((source = 'manual') = (external_id is null));

-- A quantidade original nunca fica abaixo da aberta.
alter table public.dm_portfolio_lots
  add constraint dm_portfolio_lots_opened_quantity_check
  check (opened_quantity is null or opened_quantity >= quantity);

-- Constraint (e não índice parcial) para o upsert do supabase-js poder usar
-- onConflict: 'user_id,source,external_id'.
alter table public.dm_portfolio_lots
  add constraint dm_portfolio_lots_external_unique
  unique (user_id, source, external_id);

-- Apagar um ativo (Gerir ativos) já não apaga os lotes importados: o FK passa
-- de ON DELETE CASCADE a SET NULL, e um trigger no ativo fecha os importados e
-- apaga só os manuais (comportamento de sempre para esses). O lote importado
-- guarda o ticker; se o ativo voltar numa importação, volta a ligar-se.
alter table public.dm_portfolio_lots alter column asset_id drop not null;
alter table public.dm_portfolio_lots drop constraint dm_portfolio_lots_asset_id_fkey;
alter table public.dm_portfolio_lots
  add constraint dm_portfolio_lots_asset_id_fkey
  foreign key (asset_id) references public.dm_portfolio_assets(id) on delete set null;

-- SECURITY DEFINER: ao apagar uma conta, a cascata de auth.users corre com o
-- papel do serviço de Auth, que não tem permissões nas tabelas de public. Só
-- toca nos lotes do ativo que está a ser apagado.
create or replace function public.dm_portfolio_assets_close_lots()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.dm_portfolio_lots
   where asset_id = old.id and source = 'manual';
  update public.dm_portfolio_lots
     set closed_at = coalesce(closed_at, now())
   where asset_id = old.id and source <> 'manual';
  return old;
end $$;

revoke all on function public.dm_portfolio_assets_close_lots() from public, anon, authenticated;

drop trigger if exists trg_dm_portfolio_assets_close_lots on public.dm_portfolio_assets;
create trigger trg_dm_portfolio_assets_close_lots
  before delete on public.dm_portfolio_assets
  for each row execute function public.dm_portfolio_assets_close_lots();

-- Proteção na base de dados, além da app: os papéis da API (anon,
-- authenticated) não apagam lotes importados. Apagar a conta (cascata de
-- auth.users, feita pelo serviço de Auth) e a manutenção à mão continuam a
-- poder, porque correm com outro papel.
create or replace function public.dm_portfolio_lots_keep_imported()
returns trigger
language plpgsql
as $$
begin
  if old.source <> 'manual' and current_user in ('anon', 'authenticated') then
    raise exception 'Lotes importados não se apagam: ficam fechados (closed_at).'
      using errcode = '42501';
  end if;
  return old;
end $$;

drop trigger if exists trg_dm_portfolio_lots_keep_imported on public.dm_portfolio_lots;
create trigger trg_dm_portfolio_lots_keep_imported
  before delete on public.dm_portfolio_lots
  for each row execute function public.dm_portfolio_lots_keep_imported();

commit;
