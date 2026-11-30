-- Aplicado a 30 nov 2026. Founder passa a ser atribuído só à mão.
--
-- A versão web (Vercel) é pública: com o trigger, qualquer pessoa que criasse
-- conta lá ficava Founder até se completarem os 10 lugares. Sem ele, as contas
-- novas criadas pela API ficam FREE (trg_0_protect_plan_columns força-o no
-- INSERT e plan tem 'FREE' por omissão). A única forma de dar Founder passa a
-- ser supabase/sql/atribuir_founder.sql (limite de 10, sem contar @deskmint.app).
--
-- A função assign_founder_status fica na base de dados. Para voltar atrás:
--   create trigger trg_assign_founder before insert on public.dm_profiles
--     for each row execute function public.assign_founder_status();

drop trigger if exists trg_assign_founder on public.dm_profiles;
