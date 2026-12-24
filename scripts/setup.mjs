// Creates the two accounts and moves old chat/tasks/voice notes to their new home.
//   npm run setup                        first run (asks for both passwords)
//   npm run setup                        again right after deploying: picks up late changes
//   npm run setup -- --password ahmed    change one password
// Reads SUPABASE_SERVICE_ROLE_KEY from .env.local. That key never leaves this computer.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import readline from 'node:readline';

const EMAIL_DOMAIN = 'falcon-hq.invalid'; // keep in step with lib/auth.ts
const PEOPLE = [{ username: 'ahmed', name: 'أحمد' }, { username: 'moaz', name: 'معاذ' }];
const CHAT_ROW = '00000000-0000-4000-8000-000000000001';
const TASKS_ROW = '00000000-0000-4000-8000-000000000002';
const TOO_EASY = ['12345678', '123456789', '1234567890', '11111111', '00000000', 'password', 'qwertyui', 'qwerty123', 'falcon123', 'falconhq'];

const env = { ...process.env };
if (existsSync('.env.local'))
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && !(m[1] in process.env)) env[m[1]] = m[2];
  }
const url = env.NEXT_PUBLIC_SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) stop('ناقص NEXT_PUBLIC_SUPABASE_URL أو SUPABASE_SERVICE_ROLE_KEY في ملف .env.local');
const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

/** Node on Windows crashes if it exits while a connection is still closing. */
async function finish() { rl.close(); await new Promise((r) => setTimeout(r, 300)); process.exit(0); }
function stop(message) { console.error(`\n❌ ${message}`); process.exit(1); }
function must({ data, error }, what) { if (error) stop(`${what}: ${error.message}`); return data; }

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();
async function askHidden(question) {
  process.stdout.write(question);
  rl._writeToOutput = () => {};
  const { value, done } = await lines.next();
  process.stdout.write('\n');
  if (done) stop('اتقفل قبل ما تكتب الباسورد.');
  return value.trim();
}
async function askPassword({ username, name }) {
  for (;;) {
    const p = await askHidden(`باسورد ${name} (${username}) - 8 حروف أو أكتر، ومش هيظهر وانت بتكتب: `);
    if (p.length < 8) { console.log('  قصير. جرب كلمتين ورقم، زي اسم أكلة وسنة.'); continue; }
    if (TOO_EASY.includes(p.toLowerCase()) || p.toLowerCase().includes(username)) { console.log('  ده أول حاجة أي حد هيجربها. اختار غيره.'); continue; }
    if ((await askHidden('اكتبه تاني للتأكيد: ')) === p) return p;
    console.log('  مش زي بعض. نعيد.');
  }
}
async function findUser(email) {
  for (let page = 1; ; page++) {
    const { users } = must(await sb.auth.admin.listUsers({ page, perPage: 200 }), 'قراءة الحسابات');
    const hit = users.find((u) => u.email === email);
    if (hit || users.length < 200) return hit;
  }
}

const probe = await sb.from('team_members').select('username');
if (probe.error) stop(`شغّل ملف supabase/migrations/001_foundation.sql في Supabase الأول. (${probe.error.message})`);

const flag = process.argv.indexOf('--password');
if (flag !== -1) {
  const person = PEOPLE.find((p) => p.username === process.argv[flag + 1]);
  if (!person) stop('اكتب ahmed أو moaz بعد --password');
  const user = await findUser(`${person.username}@${EMAIL_DOMAIN}`);
  if (!user) stop('الحساب ده لسه متعملش.');
  must(await sb.auth.admin.updateUserById(user.id, { password: await askPassword(person) }), 'تغيير الباسورد');
  console.log(`✅ باسورد ${person.name} اتغير.`);
  await finish();
}

// 1. Backup before touching anything.
const backup = {};
for (const t of ['ideas', 'scripts', 'business_outcomes', 'xp_ledger']) backup[t] = must(await sb.from(t).select('*'), `نسخة احتياطية ${t}`);
mkdirSync('backups', { recursive: true });
const file = `backups/before-upgrade-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
writeFileSync(file, JSON.stringify(backup));
console.log(`✅ نسخة احتياطية: ${file}`);

// 2. Accounts.
const done = new Set(probe.data.map((m) => m.username));
for (const person of PEOPLE) {
  if (done.has(person.username)) { console.log(`✅ حساب ${person.name} موجود.`); continue; }
  const email = `${person.username}@${EMAIL_DOMAIN}`;
  const password = await askPassword(person);
  const existing = await findUser(email);
  const { user } = must(existing
    ? await sb.auth.admin.updateUserById(existing.id, { password, email_confirm: true })
    : await sb.auth.admin.createUser({ email, password, email_confirm: true }), `حساب ${person.name}`);
  must(await sb.from('team_members').insert({ user_id: user.id, username: person.username, display_name: person.name }), 'إضافة للفريق');
  console.log(`✅ حساب ${person.name} جاهز. اسم المستخدم: ${person.username}`);
}

// 3. Old tasks. The database keeps whichever version is newer, so re-running is safe.
const row = (id) => backup.scripts.find((s) => s.id === id);
const oldTasks = row(TASKS_ROW);
if (Array.isArray(oldTasks?.content_json) && oldTasks.content_json.length) {
  must(await sb.from('tasks').upsert(oldTasks.content_json.map((t) => ({
    id: String(t.id), title: t.title, category: t.category, status: t.status, assignee_name: t.assigneeName, priority: t.priority,
    xp_reward: t.xpReward ?? 15, notes: t.notes ?? null, target_week: t.targetWeek ?? null, scheduled_date: t.scheduledDate ?? null,
    scheduled_day: t.scheduledDay ?? null, is_delayed: !!t.isDelayed, completed_at: t.completedAt ?? null, is_deleted: !!t.isDeleted,
    deleted_at: t.deletedAt ?? null, created_at: t.createdAt, updated_at: oldTasks.updated_at,
  }))), 'نقل المهام');
  console.log(`✅ المهام: ${oldTasks.content_json.length}`);
}

// 4. Old chat. Recordings become files in the private bucket.
const oldChat = row(CHAT_ROW);
if (Array.isArray(oldChat?.content_json) && oldChat.content_json.length) {
  const have = new Set(must(await sb.from('chat_messages').select('id'), 'قراءة الشات').map((m) => m.id));
  let voices = 0;
  const fresh = [];
  for (const m of oldChat.content_json) {
    if (have.has(String(m.id))) continue;
    let voice_path = null;
    const audio = /^data:([^,]*?);base64,(.+)$/s.exec(m.audioBase64 ?? '');
    if (audio) {
      const type = audio[1].split(';')[0];
      voice_path = `chat/${randomUUID()}.${type.includes('mp4') ? 'm4a' : type.includes('aac') ? 'aac' : type.includes('ogg') ? 'ogg' : 'webm'}`;
      must(await sb.storage.from('voice-notes').upload(voice_path, Buffer.from(audio[2], 'base64'), { contentType: type, cacheControl: '31536000' }), 'رفع فويس');
      voices++;
    }
    fresh.push({
      id: String(m.id), sender: m.sender, body: m.text ?? null, voice_path, voice_duration: m.audioDuration ?? null,
      converted_to: m.convertedTo ?? null, created_at: m.createdAt, updated_at: oldChat.updated_at,
    });
  }
  if (fresh.length) must(await sb.from('chat_messages').insert(fresh), 'نقل الشات');
  console.log(`✅ الشات: ${fresh.length} رسالة جديدة، منها ${voices} فويس`);
}

console.log('\n✅ خلصنا. كمّل الخطوات من ملف docs/LAUNCH.md');
await finish();
