// In-memory Postgres shaped like the live project BEFORE the migrations.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

export const AHMED = '00000000-0000-4000-8000-0000000000a1';
export const MOAZ = '00000000-0000-4000-8000-0000000000b2';
export const STRANGER = '00000000-0000-4000-8000-0000000000c3';

export const migration = (name: string) => readFileSync(`supabase/migrations/${name}`, 'utf8');

export async function createLegacyDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create schema storage;
    grant usage on schema public, auth, storage to anon, authenticated, service_role;
    create table auth.users (id uuid primary key, email text unique);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated, service_role;
    create publication supabase_realtime;

    create table public.workspaces (id uuid primary key default gen_random_uuid(), name text);
    create table public.ideas (
      id uuid primary key default gen_random_uuid(), workspace_id uuid, title text not null,
      category text not null check (category in ('content','marketing','product','sales','bizdev')),
      status text not null default 'inbox' check (status in ('inbox','evaluating','scripting','action_plan','ready_to_film','published','archived')),
      source_url text, notes text, creator_name text, assignee_name text,
      goal_fit_score int, customer_value_score int, reach_score int, ease_score int, total_priority_score numeric(5,2),
      is_deleted boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
    create table public.scripts (
      id uuid primary key default gen_random_uuid(), idea_id uuid references public.ideas(id) on delete set null, workspace_id uuid,
      title text not null, framework text not null, open_loops_level text not null default 'off', content_json jsonb, open_loops_json jsonb,
      status text not null default 'draft', author_name text, reviewer_name text, estimated_duration_seconds int default 0, word_count int default 0,
      is_deleted boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
    create table public.business_outcomes (
      id uuid primary key default gen_random_uuid(), workspace_id uuid not null, script_id uuid not null references public.scripts(id) on delete cascade,
      idea_title text, published_url text, orders_attributed int, revenue_attributed numeric, inquiries_count int,
      confidence_level text, key_learning text, is_winning_pattern boolean, recorded_at timestamptz default now());
    create table public.xp_ledger (
      id uuid primary key default gen_random_uuid(), workspace_id uuid not null, event_type text not null check (event_type in ('idea_created','idea_rated','script_completed')),
      xp_amount int not null, description text, created_at timestamptz not null default now(),
      constraint unique_event_reward unique (event_type, xp_amount));
    grant all on all tables in schema public to anon, authenticated, service_role;
  `);
  for (const t of ['workspaces', 'ideas', 'scripts', 'business_outcomes', 'xp_ledger']) {
    await db.exec(`alter table public.${t} enable row level security;
      create policy "Allow all" on public.${t} for all using (true) with check (true);`);
  }
  await db.exec(`insert into auth.users values ('${AHMED}','ahmed@x'), ('${MOAZ}','moaz@x'), ('${STRANGER}','evil@x');`);
  return db;
}

export const addMembers = (db: PGlite) =>
  db.exec(`insert into public.team_members (user_id, username, display_name)
    values ('${AHMED}','ahmed','أحمد'), ('${MOAZ}','moaz','معاذ') on conflict do nothing;`);

/** Run one statement as an API caller, the way PostgREST does. */
export async function as(db: PGlite, role: 'anon' | 'authenticated', sub: string, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}; set local request.jwt.sub = '${sub}';`);
    return tx.query<any>(sql, params);
  });
}
