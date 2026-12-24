-- =============================================================================
-- FALCON HQ / 001: foundation (ADDITIVE - the currently deployed app keeps working)
-- Run first. Safe to run more than once.
-- =============================================================================
begin;

-- 1. Membership allow-list ----------------------------------------------------
-- Public sign-up may be enabled on the project, so "authenticated" alone proves
-- nothing. Only users listed here can touch data. Rows are written with the
-- service role only (npm run setup).
create table if not exists public.team_members (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  username     text not null unique,
  display_name text not null unique check (display_name in ('أحمد', 'معاذ')),
  created_at   timestamptz not null default now()
);

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.is_team_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_members where user_id = (select auth.uid())
  );
$$;
revoke execute on function private.is_team_member() from public;
grant execute on function private.is_team_member() to authenticated;

-- 2. Widen existing tables ----------------------------------------------------
alter table public.ideas
  add column if not exists voice_note_path      text,
  add column if not exists voice_note_duration  int,
  add column if not exists planned_publish_date date,
  add column if not exists deleted_at           timestamptz;

alter table public.scripts
  add column if not exists deleted_at timestamptz;

alter table public.xp_ledger
  add column if not exists source_key  text,
  add column if not exists member_name text;
-- One reward per real event: the same source can never be paid twice.
create unique index if not exists xp_ledger_source_key_uidx on public.xp_ledger (source_key);

-- Outcomes may describe a video that never had a script.
alter table public.business_outcomes alter column script_id drop not null;

-- Replace CHECK constraints whose allowed values changed, whatever they were named.
do $$
declare c record;
begin
  for c in
    select con.conname, con.conrelid::regclass::text as tbl
    from pg_constraint con
    join pg_attribute a on a.attrelid = con.conrelid and a.attnum = any (con.conkey)
    where con.contype = 'c'
      and ((con.conrelid = 'public.ideas'::regclass     and a.attname = 'status')
        or (con.conrelid = 'public.xp_ledger'::regclass and a.attname = 'event_type'))
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;

  -- Columns from the first design that the app never fills (workspace_id, ...) must not
  -- block saving: a required one without a default rejects every new row.
  for c in
    select a.attname, a.attrelid::regclass::text as tbl
    from pg_attribute a
    where a.attrelid in ('public.ideas'::regclass, 'public.scripts'::regclass,
                         'public.business_outcomes'::regclass, 'public.xp_ledger'::regclass)
      and a.attnum > 0 and not a.attisdropped and a.attnotnull and not a.atthasdef
      and a.attname not in ('id','title','category','framework','event_type','xp_amount')
  loop
    execute format('alter table %s alter column %I drop not null', c.tbl, c.attname);
  end loop;

  -- An older "one reward per event" rule would refuse honest points; source_key does that job now.
  for c in
    select con.conname from pg_constraint con
    where con.contype = 'u' and con.conrelid = 'public.xp_ledger'::regclass
      and not exists (select 1 from pg_attribute a where a.attrelid = con.conrelid
                      and a.attnum = any (con.conkey) and a.attname = 'source_key')
  loop
    execute format('alter table public.xp_ledger drop constraint %I', c.conname);
  end loop;

  -- Deleting a script for good must not delete the sales results linked to it.
  for c in
    select con.conname from pg_constraint con
    where con.contype = 'f'
      and con.conrelid  = 'public.business_outcomes'::regclass
      and con.confrelid = 'public.scripts'::regclass
  loop
    execute format('alter table public.business_outcomes drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.ideas add constraint ideas_status_check check (status in
  ('inbox','evaluating','scripting','action_plan','ready_to_film','filmed','published','archived'));
alter table public.xp_ledger add constraint xp_ledger_event_type_check check (event_type in
  ('idea_created','idea_rated','script_completed','script_approved','video_filmed','video_published',
   'outcome_recorded','task_completed','weekly_quest_finished','manual_adjustment')) not valid;
alter table public.business_outcomes add constraint business_outcomes_script_id_fkey
  foreign key (script_id) references public.scripts (id) on delete set null not valid;

-- 3. New tables ---------------------------------------------------------------
create table if not exists public.tasks (
  id             text primary key,
  title          text not null,
  category       text not null default 'project' check (category in ('daily_recurring','project')),
  status         text not null default 'todo'    check (status in ('todo','in_progress','done')),
  assignee_name  text not null default 'كلاهما',
  priority       text not null default 'medium'  check (priority in ('high','medium','low')),
  xp_reward      int  not null default 15,
  notes          text,
  target_week    text,
  scheduled_date text,
  scheduled_day  text,
  is_delayed     boolean not null default false,
  completed_at   timestamptz,
  is_deleted     boolean not null default false,
  deleted_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id             text primary key,
  sender         text not null,
  body           text,
  voice_path     text,
  voice_duration int,
  converted_to   jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists chat_messages_created_idx on public.chat_messages (created_at);

create table if not exists public.team_settings (
  id               text primary key check (id = 'main'),
  weekly_target_xp int not null default 120,
  egp_per_10_xp    numeric not null default 20,
  last_reset_at    timestamptz,
  streak_override  int,
  updated_at       timestamptz not null default now()
);

-- New tables are born locked, before any policy exists.
alter table public.team_members  enable row level security;
alter table public.tasks         enable row level security;
alter table public.chat_messages enable row level security;
alter table public.team_settings enable row level security;
revoke all on public.team_members, public.tasks, public.chat_messages, public.team_settings from anon;
revoke all on public.team_members from authenticated;
grant select on public.team_members to authenticated;
grant select, insert, update, delete on public.tasks, public.chat_messages, public.team_settings to authenticated;
grant all on public.team_members, public.tasks, public.chat_messages, public.team_settings to service_role;

drop policy if exists "members read team" on public.team_members;
create policy "members read team" on public.team_members
  for select to authenticated using ((select private.is_team_member()));

do $$
declare t text;
begin
  foreach t in array array['tasks','chat_messages','team_settings'] loop
    execute format('drop policy if exists "team members only" on public.%I', t);
    execute format('create policy "team members only" on public.%I for all to authenticated
      using ((select private.is_team_member())) with check ((select private.is_team_member()))', t);
  end loop;
end $$;

-- 4. An old edit (e.g. a phone that was offline) never overwrites a newer one --
create or replace function private.keep_newest()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.updated_at < old.updated_at then
    return null; -- skip this row silently; the client refetches after writing
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['ideas','scripts','tasks','chat_messages','team_settings'] loop
    execute format('drop trigger if exists keep_newest on public.%I', t);
    execute format('create trigger keep_newest before update on public.%I
      for each row execute function private.keep_newest()', t);
  end loop;
end $$;

-- 5. Private bucket for voice notes ------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice-notes', 'voice-notes', false, 15728640,
        array['audio/webm','audio/mp4','audio/aac','audio/ogg','audio/mpeg','audio/wav'])
on conflict (id) do update set public = false;

drop policy if exists "falcon voice notes" on storage.objects;
create policy "falcon voice notes" on storage.objects for all to authenticated
  using      (bucket_id = 'voice-notes' and (select private.is_team_member()))
  with check (bucket_id = 'voice-notes' and (select private.is_team_member()));

-- 6. Realtime -----------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['ideas','scripts','business_outcomes','xp_ledger','tasks','chat_messages','team_settings'] loop
      if not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

commit;
