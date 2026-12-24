import { supabase } from './supabaseClient';
import type { MemberName } from './types';

/**
 * People sign in with a username. Supabase needs an e-mail, so the username is
 * mapped to an address on a reserved domain that can never receive mail.
 * Keep in step with scripts/setup.mjs.
 */
const EMAIL_DOMAIN = 'falcon-hq.invalid';
const MEMBER_KEY = 'falcon_member_v1';

export type AuthState = { status: 'loading' } | { status: 'out' } | { status: 'in'; member: MemberName };

export async function signIn(username: string, password: string): Promise<string | null> {
  if (!supabase) return 'الموقع مش متوصل بقاعدة البيانات.';
  const { error } = await supabase.auth.signInWithPassword({
    email: `${username.trim().toLowerCase()}@${EMAIL_DOMAIN}`, password,
  });
  if (!error) return null;
  if (error.status === 429) return 'محاولات كتير ورا بعض. استنى دقيقة وجرب تاني.';
  if (error.status === 400) return 'اسم المستخدم أو الباسورد غلط.';
  return 'مفيش اتصال بالسيرفر. اتأكد من النت وجرب تاني.';
}

/** Who is signed in, or null. Falls back to the remembered name when offline. */
export async function currentMember(): Promise<MemberName | null> {
  if (!supabase) return null;
  const remembered = localStorage.getItem(MEMBER_KEY) as MemberName | null;
  const { data, error } = await supabase.auth.getSession();
  if (!data.session) return error && error.name === 'AuthRetryableFetchError' ? remembered : null;
  const res = await supabase.from('team_members').select('display_name').eq('user_id', data.session.user.id).maybeSingle();
  if (res.error) return remembered;
  if (!res.data) {
    await supabase.auth.signOut(); // a real account, but not on the team
    localStorage.removeItem(MEMBER_KEY);
    return null;
  }
  localStorage.setItem(MEMBER_KEY, res.data.display_name);
  return res.data.display_name as MemberName;
}

export async function signOut() {
  Object.keys(localStorage).filter((k) => k.startsWith('falcon_') && k !== 'falcon_theme_v1').forEach((k) => localStorage.removeItem(k));
  await supabase?.auth.signOut({ scope: 'local' });
}
