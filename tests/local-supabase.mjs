// A throwaway stand-in for Supabase so the site can be tried without touching real data.
//   npm run db:local      then run the site with
//   NEXT_PUBLIC_SUPABASE_URL=http://localhost:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=anon
// Real Postgres (in memory) with the real migrations, so access rules behave as in production.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { createLegacyDb, migration } from './db.ts';

const PORT = Number(process.env.PORT ?? 54399);
const db = await createLegacyDb();
const users = new Map(); // email -> { id, email, password }
const files = new Map();
const stats = { reads: 0, bytes: 0, writes: 0 };
let down = false;
await db.exec(`grant usage on schema auth to anon; insert into public.scripts (id,title,framework,status,is_deleted,content_json) values
  ('00000000-0000-4000-8000-000000000001','__falcon_system_chat__','AIDA','writing',true,
   '[{"id":"thought-1","sender":"معاذ","text":"رسالة قديمة","createdAt":"2026-11-01T10:00:00Z"},{"id":"${randomUUID()}","sender":"أحمد","audioBase64":"data:audio/webm;codecs=opus;base64,GkXfow==","audioDuration":7,"createdAt":"2026-11-01T11:00:00Z"}]'),
  ('00000000-0000-4000-8000-000000000002','__falcon_system_tasks__','AIDA','writing',true,
   '[{"id":"task-1","title":"مراجعة أوردرات المطبعة","category":"daily_recurring","status":"done","assigneeName":"معاذ","priority":"high","xpReward":15,"createdAt":"2026-11-01T10:00:00Z","completedAt":"2026-11-01T12:00:00Z"}]');
  insert into public.ideas (title,category,creator_name,total_priority_score) select 'فكرة قديمة رقم '||n,'content','أحمد',case when n<4 then 70+n end from generate_series(1,9) n;
  insert into public.ideas (title,category,creator_name,is_deleted) values ('فكرة محذوفة','content','معاذ',true);`);
await db.exec(migration('001_foundation.sql'));

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const session = (u) => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return { access_token: `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: u.id, role: 'authenticated', exp })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: u.id, user: pub(u) };
};
const pub = (u) => ({ id: u.id, email: u.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });
const caller = (req) => {
  const token = (req.headers.authorization ?? '').replace('Bearer ', '') || req.headers.apikey;
  if (token === 'service') return { role: 'service_role', sub: '' };
  try { return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()); } catch { return { role: 'anon', sub: '' }; }
};
const CODE = { 42501: 403, 23505: 409, 23503: 409, '42P01': 404 };
const id = (s) => { if (!/^[a-z_]+$/.test(s)) throw new Error('bad identifier'); return s; };

async function rest(req, url, body) {
  const table = id(url.pathname.split('/').pop());
  const { role, sub } = caller(req);
  const q = url.searchParams, where = [], params = [];
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const m = /^(eq|not\.like)\.(.*)$/.exec(v);
    params.push(m[2]);
    where.push(`${id(k)}::text ${m[1] === 'eq' ? '=' : 'not like'} $${params.length}`);
  }
  const w = where.length ? ` where ${where.join(' and ')}` : '';
  const run = (sql, p) => db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}; set local request.jwt.sub = '${sub}';`);
    return tx.query(sql, p);
  });
  if (req.method === 'GET') {
    const cols = q.get('select') === '*' ? '*' : q.get('select').split(',').map(id).join(',');
    const order = (q.get('order') ?? '').split(',').filter(Boolean).map((o) => `${id(o.split('.')[0])} ${o.includes('desc') ? 'desc' : 'asc'}`).join(',');
    // Let Postgres write the JSON, as PostgREST does: dates and times look exactly like production.
    return (await run(`select coalesce(json_agg(t), '[]'::json) as j from (select ${cols} from public.${table}${w}${order ? ` order by ${order}` : ''}${q.get('limit') ? ` limit ${+q.get('limit')}` : ''}${q.get('offset') ? ` offset ${+q.get('offset')}` : ''}) t`, params)).rows[0].j;
  }
  if (req.method === 'DELETE') return void (await run(`delete from public.${table}${w}`, params));
  for (const row of [].concat(body)) {
    const keys = Object.keys(row).map(id);
    const vals = keys.map((k) => (row[k] !== null && typeof row[k] === 'object' ? JSON.stringify(row[k]) : row[k]));
    const target = q.get('on_conflict') ?? 'id', prefer = String(req.headers.prefer ?? '');
    const conflict = prefer.includes('ignore-duplicates') ? ` on conflict (${id(target)}) do nothing`
      : prefer.includes('merge-duplicates') ? ` on conflict (${id(target)}) do update set ${keys.map((k) => `${k}=excluded.${k}`).join(',')}` : '';
    await run(`insert into public.${table} (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')})${conflict}`, vals);
  }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, prefer, x-client-info, x-upsert, cache-control, accept-profile, content-profile, x-supabase-api-version', 'access-control-allow-methods': '*, DELETE, PUT, PATCH' };
  const send = (status, data) => { const s = data === undefined ? '' : JSON.stringify(data); if (req.method === 'GET') { stats.reads++; stats.bytes += s.length; } res.writeHead(status, { ...cors, 'content-type': 'application/json' }); res.end(s); };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const chunks = []; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks);
  if (url.pathname === '/_test') { // knobs for trying things out
    if (url.searchParams.has('down')) down = url.searchParams.get('down') === '1';
    if (url.searchParams.has('lock')) { try { await db.exec(migration('002_lockdown.sql')); } catch (e) { await db.exec('rollback'); return send(500, { message: e.message }); } }
    const count = async (t) => (await db.query(`select count(*)::int n from public.${t}`)).rows[0].n;
    const out = { ...stats, files: files.size, counts: {} }; for (const t of ['ideas', 'scripts', 'tasks', 'chat_messages', 'business_outcomes', 'xp_ledger', 'team_members', 'team_settings']) out.counts[t] = await count(t);
    if (url.searchParams.has('zero')) Object.assign(stats, { reads: 0, bytes: 0, writes: 0 });
    return send(200, out);
  }
  if (down) return req.socket.destroy();
  try {
    const json = () => JSON.parse(raw.toString() || 'null');
    const p = url.pathname;
    if (p === '/auth/v1/token') {
      const b = json();
      const u = url.searchParams.get('grant_type') === 'password' ? [...users.values()].find((x) => x.email === b.email && x.password === b.password) : [...users.values()].find((x) => x.id === b.refresh_token);
      return u ? send(200, session(u)) : send(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' });
    }
    if (p === '/auth/v1/logout') return send(204);
    if (p === '/auth/v1/user') return send(200, pub([...users.values()].find((u) => u.id === caller(req).sub)));
    if (p.startsWith('/auth/v1/admin/users')) {
      if (caller(req).role !== 'service_role') return send(403, { msg: 'forbidden' });
      if (req.method === 'GET') return send(200, { users: [...users.values()].map(pub), aud: 'x' });
      const b = json();
      if (req.method === 'PUT') { const u = [...users.values()].find((x) => p.endsWith(x.id)); Object.assign(u, b); return send(200, pub(u)); }
      const u = { id: randomUUID(), email: b.email, password: b.password }; users.set(u.email, u);
      await db.query('insert into auth.users values ($1,$2)', [u.id, u.email]);
      return send(200, pub(u));
    }
    if (p.startsWith('/storage/v1/object/')) {
      const rest = p.replace('/storage/v1/object/', '');
      if (rest.startsWith('sign/') && req.method === 'POST') return files.has(rest.slice(5)) ? send(200, { signedURL: `/object/${rest}?token=t` }) : send(400, { message: 'not found', statusCode: '404' });
      if (rest.startsWith('sign/')) { const f = files.get(rest.slice(5)); res.writeHead(200, { ...cors, 'content-type': f.type }); return res.end(f.data); }
      if (req.method === 'DELETE') { for (const n of json().prefixes) files.delete(`${rest}/${n}`); return send(200, []); }
      if (caller(req).role === 'anon') return send(400, { statusCode: '403', message: 'row-level security' });
      const type = String(req.headers['content-type']);
      let data = raw; // browsers send a form, Node sends the bytes
      if (type.startsWith('multipart')) { const f = await new Response(raw, { headers: { 'content-type': type } }).formData(); data = Buffer.from(await [...f.values()].find((v) => typeof v !== 'string').arrayBuffer()); }
      files.set(rest, { type: 'audio/webm', data });
      return send(200, { Key: rest, Id: randomUUID() });
    }
    if (p.startsWith('/rest/v1/')) {
      if (req.method !== 'GET') stats.writes++;
      const out = await rest(req, url, json());
      return String(req.headers.accept).includes('vnd.pgrst.object') ? (out.length ? send(200, out[0]) : send(406, { code: 'PGRST116', message: 'no rows', details: '0 rows' })) : send(req.method === 'GET' ? 200 : 201, out);
    }
    send(404, { message: 'not here' });
  } catch (e) {
    send(CODE[e.code] ?? 400, { code: e.code, message: e.message });
  }
}).listen(PORT, () => console.log(`local supabase on ${PORT}`));
