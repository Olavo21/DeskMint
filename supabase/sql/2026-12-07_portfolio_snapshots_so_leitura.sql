-- dm_portfolio_snapshots: só leitura para o utilizador (7 dez 2026). APLICADO a 7 dez 2026 (pg_policies: só portfolio_snapshots_select_own, SELECT, authenticated).
--
-- Porquê: a tabela tinha uma política ALL (portfolio_snapshots_own), por isso
-- qualquer utilizador podia inserir, alterar ou apagar o próprio histórico. Com a
-- "Evolução da carteira" (notes/02-Features/evolucao-carteira.md) quem escreve é
-- só o cron (service_role, que ignora o RLS). Mesmo padrão de dm_agent_usage desde
-- 30 nov (2026-11-30_plano_protegido_e_limite_founder.sql).
--
-- Verificado a 7 dez 2026 (só leitura): 0 linhas na conta do dono e na tester@;
-- nenhum código da app, Edge Function, trigger ou cron escreve na tabela; a app
-- deixou de a ler na 1.9.1 (saiu o usePortfolioHistory). Aplicar isto não muda
-- nada para ninguém hoje.
--
-- Os outros ajustes da spec (user_id, ON DELETE SET NULL, units, currency…) ficam
-- para a migração da "Evolução da carteira", quando for implementada.

begin;

drop policy if exists portfolio_snapshots_own on public.dm_portfolio_snapshots;

create policy portfolio_snapshots_select_own on public.dm_portfolio_snapshots
  for select to authenticated
  using (exists (
    select 1 from public.dm_portfolio_assets a
    where a.id = dm_portfolio_snapshots.portfolio_asset_id
      and a.user_id = auth.uid()
  ));

-- Confirmação: nenhuma política de escrita sobra nesta tabela.
do $$
declare v_bad text;
begin
  select string_agg(policyname || ' (' || cmd || ')', ', ') into v_bad
  from pg_policies
  where schemaname = 'public' and tablename = 'dm_portfolio_snapshots'
    and cmd <> 'SELECT';
  if v_bad is not null then
    raise exception 'dm_portfolio_snapshots ainda tem políticas de escrita: %', v_bad;
  end if;
end $$;

commit;
