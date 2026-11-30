-- Testes da migração 2026-11-30_plano_protegido_e_limite_founder.sql.
-- Correr no SQL editor, um bloco de cada vez, DEPOIS de aplicar a migração.
-- Os blocos 2 a 4 acabam em rollback: não mudam nada (só o bloco 4 gasta números
-- da sequência dm_founder_number_seq, que não volta atrás; buracos são aceites).
-- tester@deskmint.app = df99262c-8b5d-444d-ac1c-5924b34453c5 (Founder #4).

-- ─── 0. As políticas antigas desapareceram ────────────────────────────────
-- Esperado: nenhuma linha com cmd ALL, UPDATE ou DELETE. Exatamente:
--   dm_agent_usage       agent_usage_select_own        SELECT  {authenticated}
--   dm_confirmed_actions confirmed_actions_select_own  SELECT  {authenticated}
--   dm_rate_limits       rate_limits_insert_own        INSERT  {authenticated}
--   dm_rate_limits       rate_limits_select_own        SELECT  {authenticated}
-- (A migração também o verifica e falha se não for assim.)
select tablename, policyname, cmd, roles from pg_policies
where tablename in ('dm_rate_limits', 'dm_agent_usage', 'dm_confirmed_actions')
order by 1, 2;

-- ─── 1. Ordem dos triggers ─────────────────────────────────────────────────
-- Esperado (dm_profiles): trg_0_protect_plan_columns, trg_assign_founder,
-- trg_dm_profiles_updated_at, trg_seed_expense_categories. Nada em auth.users.
-- O protect tem de aparecer antes do assign.
select tgname, tgrelid::regclass, proname, p.prosecdef
from pg_trigger t join pg_proc p on p.oid = t.tgfoid
where tgrelid in ('public.dm_profiles'::regclass, 'auth.users'::regclass)
  and not tgisinternal
order by tgrelid, tgname;

-- ─── 2. O tester@ não consegue mudar o próprio plano ──────────────────────
begin;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"df99262c-8b5d-444d-ac1c-5924b34453c5","role":"authenticated"}', true);
-- Passa: UPDATE 1 (coluna que não é do plano).
update public.dm_profiles set name = name
  where id = 'df99262c-8b5d-444d-ac1c-5924b34453c5';
-- Falha: ERROR 42501 "O plano só pode ser alterado pelo servidor".
update public.dm_profiles set plan = 'PRO'
  where id = 'df99262c-8b5d-444d-ac1c-5924b34453c5';
rollback;

-- ─── 3. O tester@ não consegue apagar nem alterar dm_rate_limits ──────────
-- O tester@ tinha 14 linhas a 30 nov. Sem política de DELETE/UPDATE o RLS
-- devolve 0 linhas, sem erro.
begin;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"df99262c-8b5d-444d-ac1c-5924b34453c5","role":"authenticated"}', true);
select count(*) as antes from public.dm_rate_limits;      -- > 0 (lê as próprias)
delete from public.dm_rate_limits;                         -- DELETE 0
update public.dm_rate_limits set endpoint = 'x';           -- UPDATE 0
delete from public.dm_confirmed_actions;                   -- DELETE 0
select count(*) as depois from public.dm_rate_limits;     -- igual a "antes"
rollback;

-- ─── 4. Founder automático: limite e contas de teste (opcional) ───────────
-- Simula dois registos como o onboarding os faz (papel authenticated, upsert
-- com plan = 'FOUNDER' no pedido, que tem de ser ignorado).
-- Esperado: a conta normal fica FOUNDER com um número novo (hoje há 3 Founders
-- que contam, abaixo de 10); a conta @deskmint.app fica FREE sem número.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'teste-founder@example.com'),
  ('00000000-0000-0000-0000-0000000000a2', 'teste-founder@deskmint.app');
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
insert into public.dm_profiles (id, name, plan, founder_number)
  values ('00000000-0000-0000-0000-0000000000a1', 'teste', 'FOUNDER', 1);
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
insert into public.dm_profiles (id, name, plan, founder_number)
  values ('00000000-0000-0000-0000-0000000000a2', 'teste', 'FOUNDER', 1);
reset role;
select id, plan, founder_number from public.dm_profiles
  where id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2');
rollback;

-- ─── 5. Pela API, como a app (corre o Claude Code depois de aplicada) ─────
-- PATCH /rest/v1/dm_profiles?id=eq.df99262c-8b5d-444d-ac1c-5924b34453c5
--   body {"founder_number": 99}, com o JWT do tester@  → HTTP 403, code 42501.
-- DELETE /rest/v1/dm_rate_limits?user_id=eq.df99…      → 200 com [] (0 linhas).
-- Chamada real à market-data e à stock-fundamentals     → continuam a contar
--   (INSERT em dm_rate_limits com o JWT do utilizador).
