-- Por aplicar (30 nov 2026). Rever antes de correr no SQL editor do Supabase.
-- Registado aqui como histórico: o projeto não usa supabase/migrations.
--
-- 1. O utilizador deixa de poder mudar o próprio plano (dm_profiles).
-- 2. assign_founder_status: no máximo 10 Founders, sem contar @deskmint.app,
--    mesmo com app_launched = false.
-- 3. dm_rate_limits (leitura e inserção), dm_agent_usage e dm_confirmed_actions
--    (só leitura): o utilizador deixa de poder apagar ou alterar.
-- 4. Sem TRUNCATE para anon e authenticated.
--
-- Verificado a 30 nov 2026 antes de escrever isto (só leitura):
--   - Triggers de dm_profiles: trg_assign_founder (assign_founder_status),
--     trg_dm_profiles_updated_at, trg_seed_expense_categories. Nenhum trigger
--     em auth.users: o perfil é criado pela app (upsert no onboarding), com o
--     papel authenticated.
--   - Os triggers BEFORE correm por ordem alfabética do nome:
--     "trg_0_protect_plan_columns" < "trg_assign_founder" ('0' vem antes de 'a').
--     O protect põe FREE primeiro e o assign decide depois. Na ordem inversa,
--     o protect apagaria o Founder acabado de atribuir, sem erro nenhum.
--   - Todas as tabelas de public pertencem a postgres.
--
-- Escolha para o ponto 1: trigger, não privilégios por coluna.
--   - A app cria o perfil com upsert: o INSERT também tem de ser protegido, e o
--     trigger trata INSERT e UPDATE no mesmo sítio.
--   - Com privilégios por coluna, cada coluna nova editável pela app teria de
--     entrar no GRANT, senão a app falhava com "permission denied".
--   - O erro é explícito (42501, mensagem própria).
--   O papel vem de current_user e não de auth.role(): no SQL editor e no Prisma
--   não há JWT e auth.role() é null. Só se bloqueiam os papéis da API
--   (authenticated, anon). service_role (Edge Functions), postgres (Prisma, SQL
--   editor) e funções SECURITY DEFINER continuam a escrever.

begin;

-- ─── 1. Colunas do plano fechadas aos utilizadores ──────────────────────────
-- SECURITY INVOKER de propósito: current_user tem de ser o papel de quem fez o
-- pedido (numa função SECURITY DEFINER seria o dono da função).
create or replace function public.protect_plan_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- O plano de um perfil novo é decidido só pelo assign_founder_status,
    -- que corre a seguir (ver a ordem dos triggers no cabeçalho).
    new.plan            := 'FREE';
    new.founder_number  := null;
    new.plan_expires_at := null;
    new.plan_updated_at := now();
    return new;
  end if;

  if new.plan            is distinct from old.plan
  or new.founder_number  is distinct from old.founder_number
  or new.plan_expires_at is distinct from old.plan_expires_at
  or new.plan_updated_at is distinct from old.plan_updated_at then
    raise exception 'O plano só pode ser alterado pelo servidor'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_0_protect_plan_columns on public.dm_profiles;
create trigger trg_0_protect_plan_columns
  before insert or update on public.dm_profiles
  for each row execute function public.protect_plan_columns();

-- ─── 2. Founder automático até 10, sem contas de teste ─────────────────────
-- SECURITY DEFINER: precisa de ler auth.users (email) e de contar os Founders
-- de todas as contas. A versão anterior era SECURITY INVOKER: o RLS só lhe
-- mostrava a linha do próprio utilizador, e o UPDATE ao contador em
-- dm_system_settings era bloqueado sem erro (o limite pós-lançamento nunca
-- chegava a ser aplicado).
create or replace function public.assign_founder_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit constant int := 10;  -- igual a FOUNDER_SLOTS em hooks/usePlan.ts
  v_count int;
begin
  -- trg_assign_founder é só BEFORE INSERT (verificado a 30 nov 2026). A guarda
  -- evita que, ligado também ao UPDATE, promova quem só muda o nome: o protect
  -- não vê alteração ao plano e deixaria passar.
  if tg_op <> 'INSERT' then
    return new;
  end if;

  -- Um perfil criado pelo servidor já com Founder fica como está.
  if new.plan = 'FOUNDER' and new.founder_number is not null then
    return new;
  end if;

  -- Contas de teste nunca recebem Founder automático.
  if exists (select 1 from auth.users u
             where u.id = new.id and lower(u.email) like '%@deskmint.app') then
    new.plan := 'FREE';
    new.founder_number := null;
    return new;
  end if;

  -- Dois registos ao mesmo tempo não podem ambos ver 9. O script manual
  -- (supabase/sql/atribuir_founder.sql) usa o mesmo lock.
  perform pg_advisory_xact_lock(hashtext('dm_founder_assign'));

  select count(*) into v_count
  from public.dm_profiles p
  join auth.users u on u.id = p.id
  where p.plan = 'FOUNDER'
    and lower(u.email) not like '%@deskmint.app';

  if v_count < v_limit then
    new.plan           := 'FOUNDER';
    new.founder_number := nextval('public.dm_founder_number_seq');
  else
    new.plan           := 'FREE';
    new.founder_number := null;
  end if;

  return new;
end;
$$;
-- trg_assign_founder (BEFORE INSERT) já existe e passa a usar esta versão.
-- app_launched, post_launch_founder_count e post_launch_founder_limit deixam de
-- ser lidos; as linhas ficam em dm_system_settings.
-- Sem revoke execute: uma função que devolve "trigger" não se pode chamar
-- diretamente, nem pela API (/rpc) nem em SQL.

-- ─── 3. Tabelas de servidor: o utilizador deixa de apagar e alterar ────────
-- Quem escreve (verificado no código a 30 nov 2026):
--   dm_rate_limits       SELECT + INSERT com o JWT do utilizador (stock-fundamentals,
--                        market-data); DELETE da limpeza da market-data e tudo o
--                        do investment-chat com service_role.
--   dm_agent_usage       só investment-chat, com service_role.
--   dm_confirmed_actions só as funções confirm_*, executáveis só por service_role.
-- A app (app/, components/, hooks/, lib/) não toca em nenhuma das três.
-- service_role ignora o RLS, por isso as Edge Functions não são afetadas.
-- Antes: uma política ALL por tabela. Apagar linhas de dm_rate_limits repunha os
-- limites (o do investment-chat é custo direto na Anthropic), e apagar linhas de
-- dm_confirmed_actions anulava a idempotência das confirmações.
--
-- dm_rate_limits: leitura e inserção. As Edge Functions contam e inserem com o
--   JWT do utilizador; inserir linhas a mais só prejudica o próprio.
-- dm_agent_usage e dm_confirmed_actions: só leitura. Só o service_role escreve.
--   O limite do Sr. Mint conta linhas de dm_rate_limits e não lê dm_agent_usage,
--   mas uma linha de custo inserida pelo utilizador (ex.: negativa) estragaria
--   qualquer limite ou relatório que um dia some essa coluna.

drop policy if exists rate_limits_own on public.dm_rate_limits;
create policy rate_limits_select_own on public.dm_rate_limits
  for select to authenticated using (auth.uid() = user_id);
create policy rate_limits_insert_own on public.dm_rate_limits
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists dm_agent_usage_own on public.dm_agent_usage;
create policy agent_usage_select_own on public.dm_agent_usage
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists dm_confirmed_actions_own on public.dm_confirmed_actions;
create policy confirmed_actions_select_own on public.dm_confirmed_actions
  for select to authenticated using (auth.uid() = user_id);

-- "drop policy if exists" não dá erro se o nome estiver errado, e nesse caso a
-- política ALL antiga ficaria. Falhar aqui desfaz a migração inteira.
do $$
declare v_bad text;
begin
  select string_agg(tablename || '.' || policyname || ' (' || cmd || ')', ', ') into v_bad
  from pg_policies
  where schemaname = 'public'
    and tablename in ('dm_rate_limits', 'dm_agent_usage', 'dm_confirmed_actions')
    and cmd in ('ALL', 'UPDATE', 'DELETE');
  if v_bad is not null then
    raise exception 'Ficaram políticas que deixam apagar ou alterar: %', v_bad;
  end if;
end $$;

-- ─── 4. Sem TRUNCATE para os papéis da API ─────────────────────────────────
-- O TRUNCATE ignora o RLS. A API (PostgREST) não o expõe, mas o privilégio não
-- tem uso nenhum para estes papéis.
revoke truncate on all tables in schema public from anon, authenticated;
-- Tabelas criadas daqui para a frente por postgres (SQL editor, dono de todas
-- as tabelas atuais).
alter default privileges for role postgres in schema public
  revoke truncate on tables from anon, authenticated;

commit;
