import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { AHMED, MOAZ, STRANGER, addMembers, as, createLegacyDb, migration } from './db.ts';

const IDEA = '11111111-1111-4111-8111-111111111111';
const SCRIPT = '22222222-2222-4222-8222-222222222222';
const TABLES = ['ideas', 'scripts', 'business_outcomes', 'xp_ledger', 'tasks', 'chat_messages', 'team_settings'];
let db: PGlite;

beforeAll(async () => {
  db = await createLegacyDb();
  await db.exec(`insert into public.ideas (id,title,category) values ('${IDEA}','secret idea','content');
    insert into public.scripts (id,idea_id,title,framework,content_json) values ('${SCRIPT}','${IDEA}','s','AIDA','[]');`);
  await db.exec(migration('001_foundation.sql'));
  await db.exec(migration('001_foundation.sql')); // idempotent
});

describe('001 foundation', () => {
  it('keeps the old deployed site working', async () => {
    expect((await as(db, 'anon', '', 'select * from public.ideas')).rows).toHaveLength(1);
    await as(db, 'anon', '', `update public.ideas set notes='x' where id='${IDEA}'`);
  });
  it('new tables are closed to anonymous visitors from birth', async () => {
    for (const t of ['tasks', 'chat_messages', 'team_settings', 'team_members'])
      await expect(as(db, 'anon', '', `select * from public.${t}`)).rejects.toThrow(/permission denied/);
  });
  it('refuses to lock before both accounts exist', async () => {
    await expect(db.exec(migration('002_lockdown.sql'))).rejects.toThrow(/Both accounts/);
    await db.exec('rollback');
  });
});

describe('002 lockdown', () => {
  beforeAll(async () => {
    await addMembers(db);
    await db.exec(migration('002_lockdown.sql'));
    await db.exec(migration('002_lockdown.sql'));
    await db.exec(`insert into public.tasks (id,title) values ('t1','x'); insert into public.chat_messages (id,sender) values ('c1','أحمد');
      insert into public.team_settings (id) values ('main'); insert into public.xp_ledger (event_type,xp_amount,source_key) values ('task_completed',5,'k1');
      insert into public.business_outcomes (script_id,idea_title) values ('${SCRIPT}','v');
      insert into storage.objects (bucket_id,name) values ('voice-notes','a.webm');`);
  });

  it('blocks anonymous visitors from every table', async () => {
    for (const t of TABLES) {
      await expect(as(db, 'anon', '', `select * from public.${t}`)).rejects.toThrow(/permission denied/);
      await expect(as(db, 'anon', '', `delete from public.${t}`)).rejects.toThrow(/permission denied/);
    }
    expect((await as(db, 'anon', '', 'select * from storage.objects')).rows).toHaveLength(0);
  });

  it('a stranger who signed up sees nothing and changes nothing', async () => {
    for (const t of [...TABLES, 'team_members'])
      expect((await as(db, 'authenticated', STRANGER, `select * from public.${t}`)).rows, t).toHaveLength(0);
    for (const t of TABLES) expect((await as(db, 'authenticated', STRANGER, `delete from public.${t}`)).affectedRows, t).toBe(0);
    await expect(as(db, 'authenticated', STRANGER, `insert into public.tasks (id,title) values ('h','h')`)).rejects.toThrow(/row-level security/);
    await expect(as(db, 'authenticated', STRANGER, `insert into storage.objects (bucket_id,name) values ('voice-notes','h')`)).rejects.toThrow(/row-level security/);
    expect((await as(db, 'authenticated', STRANGER, 'select * from storage.objects')).rows).toHaveLength(0);
  });

  it('nobody can add themselves to the team', async () => {
    for (const who of [STRANGER, AHMED])
      await expect(as(db, 'authenticated', who, `insert into public.team_members values ('${STRANGER}','evil','أحمد')`)).rejects.toThrow(/permission denied/);
  });

  it('both members can read and write everything', async () => {
    for (const who of [AHMED, MOAZ]) {
      for (const t of TABLES) expect((await as(db, 'authenticated', who, `select * from public.${t}`)).rows.length, t).toBeGreaterThan(0);
      await as(db, 'authenticated', who, `insert into public.tasks (id,title) values ('n-${who}','n')`);
    }
  });

  it('an older edit never overwrites a newer one', async () => {
    const set = (title: string, at: string) => as(db, 'authenticated', AHMED,
      `insert into public.tasks (id,title,updated_at) values ('lww',$1,$2)
       on conflict (id) do update set title=excluded.title, updated_at=excluded.updated_at`, [title, at]);
    await set('new', '2030-01-02'); await set('stale', '2030-01-01');
    expect((await db.query<any>(`select title from public.tasks where id='lww'`)).rows[0].title).toBe('new');
  });

  it('the same achievement is paid once', async () => {
    await as(db, 'authenticated', MOAZ, `insert into public.xp_ledger (event_type,xp_amount,source_key) values ('task_completed',5,'k1') on conflict (source_key) do nothing`);
    expect((await db.query<any>(`select count(*)::int n from public.xp_ledger where source_key='k1'`)).rows[0].n).toBe(1);
  });

  it('deleting a script keeps its sales results; new statuses are accepted', async () => {
    await as(db, 'authenticated', AHMED, `delete from public.scripts where id='${SCRIPT}'`);
    expect((await db.query<any>('select script_id from public.business_outcomes')).rows).toEqual([{ script_id: null }]);
    await as(db, 'authenticated', AHMED, `update public.ideas set status='filmed', updated_at=now() where id='${IDEA}'`);
  });
});

it('leftovers of the first design cannot block results or points', async () => {
  const db = await createLegacyDb();
  await db.exec(migration('001_foundation.sql'));
  await db.exec(migration('001_foundation.sql')); // running it twice is harmless
  await addMembers(db);
  await db.exec(migration('002_lockdown.sql'));
  await as(db, 'authenticated', AHMED, `insert into public.business_outcomes (idea_title, orders_attributed) values ('ريل', 5)`);
  for (const key of ['a', 'b'])
    await as(db, 'authenticated', AHMED, `insert into public.xp_ledger (event_type, xp_amount, source_key) values ('idea_created', 5, '${key}')`);
  await expect(as(db, 'authenticated', AHMED, `insert into public.xp_ledger (event_type, xp_amount, source_key) values ('idea_created', 5, 'a')`)).rejects.toThrow();
  expect((await as(db, 'authenticated', MOAZ, 'select 1 from public.xp_ledger')).rows).toHaveLength(2);
});
