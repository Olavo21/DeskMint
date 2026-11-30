-- Atribui Founder a uma conta pelo email. Correr no SQL editor do Supabase
-- (papel postgres), trocando o email. Não é uma migração: corre-se sempre que
-- for preciso. Desde 30 nov 2026 é a ÚNICA forma de dar Founder (o trigger
-- automático foi retirado, ver 2026-11-30_founder_so_manual.sql).
--
-- - Número a seguir ao maior já atribuído. Buracos na numeração são aceites
--   (ex.: o #6, ver AGENTS.md).
-- - Limite de 10 Founders, sem contar as contas @deskmint.app (testes), igual
--   ao assign_founder_status. Uma conta de teste pode receber Founder sem
--   ocupar lugar.
-- - Se a conta já for Founder, não faz nada.

begin;
-- Mesmo lock do assign_founder_status (se o trigger voltar a ser ligado, os dois
-- não atribuem números ao mesmo tempo).
select pg_advisory_xact_lock(hashtext('dm_founder_assign'));

do $$
declare
  v_email   text := 'pessoa@exemplo.com';  -- ← email da conta
  v_limit   int  := 10;                     -- igual a FOUNDER_SLOTS
  v_id      uuid;
  v_is_test boolean;
  v_plan    public.dm_plan;
  v_num     int;
  v_count   int;
  v_next    int;
begin
  select id, lower(email) like '%@deskmint.app' into v_id, v_is_test
  from auth.users where lower(email) = lower(trim(v_email));
  if v_id is null then raise exception 'Não há conta com o email %', v_email; end if;

  select plan, founder_number into v_plan, v_num from public.dm_profiles where id = v_id;
  if not found then raise exception 'A conta % não tem linha em dm_profiles', v_email; end if;
  if v_plan = 'FOUNDER' and v_num is not null then
    raise notice '% já é Founder #%', v_email, v_num;
    return;
  end if;

  if not v_is_test then
    select count(*) into v_count
    from public.dm_profiles p join auth.users u on u.id = p.id
    where p.plan = 'FOUNDER' and p.id <> v_id and lower(u.email) not like '%@deskmint.app';
    if v_count >= v_limit then
      raise exception 'Limite de % Founders atingido (% atribuídos, sem contas de teste)', v_limit, v_count;
    end if;
  end if;

  select coalesce(max(founder_number), 0) + 1 into v_next from public.dm_profiles;

  update public.dm_profiles
     set plan = 'FOUNDER', founder_number = v_next, plan_expires_at = null, plan_updated_at = now()
   where id = v_id;

  -- A sequência do trigger fica à frente deste número, para não o repetir.
  perform setval('public.dm_founder_number_seq',
                 greatest(v_next, (select last_value from public.dm_founder_number_seq)), true);

  raise notice '% passa a Founder #%', v_email, v_next;
end $$;
commit;
