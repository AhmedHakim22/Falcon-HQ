-- =============================================================================
-- FALCON HQ / 002: lockdown
-- Run ONLY after: 001 ran, `npm run setup` created both accounts, and the new
-- version is live. From this point the old version of the site stops working.
-- =============================================================================
begin;

do $$
begin
  if (select count(*) from public.team_members) < 2 then
    raise exception 'Both accounts must exist before locking (found %). Run: npm run setup',
      (select count(*) from public.team_members);
  end if;
end $$;

do $$
declare t text; p record;
begin
  foreach t in array array['ideas','scripts','business_outcomes','xp_ledger'] loop
    -- Remove every existing policy: a single leftover permissive one keeps the door open.
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "team members only" on public.%I for all to authenticated
      using ((select private.is_team_member())) with check ((select private.is_team_member()))', t);
  end loop;

  -- Unused by the app.
  if to_regclass('public.workspaces') is not null then
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'workspaces' loop
      execute format('drop policy %I on public.workspaces', p.policyname);
    end loop;
    alter table public.workspaces enable row level security;
    revoke all on public.workspaces from anon, authenticated;
  end if;
end $$;

commit;

-- Read this result: every row should say rls = true. Any table that shows
-- rls = false is still open to the internet.
select c.relname as table_name, c.relrowsecurity as rls,
       has_table_privilege('anon', c.oid, 'select') as anon_can_ask
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p')
order by c.relrowsecurity, c.relname;
