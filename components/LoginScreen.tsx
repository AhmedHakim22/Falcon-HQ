'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Smartphone } from 'lucide-react';
import { signIn } from '@/lib/auth';
import { InstallApp } from './InstallApp';

export function LoginScreen({ onSignedIn }: { onSignedIn: () => Promise<boolean> }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const problem = await signIn(username, password);
    if (problem) setError(problem);
    else if (!(await onSignedIn())) setError('الحساب ده مش من فريق فالكون.');
    setBusy(false);
  };

  return (
    <main className="relative overflow-hidden min-h-dvh grid place-content-center justify-items-center gap-5 p-4">
      <span aria-hidden className="falcon-mark absolute -top-40 -end-40 w-[52rem] h-[52rem] bg-black/10 -scale-x-100" />
      <form onSubmit={submit} className="relative w-[calc(100vw-2rem)] max-w-sm bg-card rounded-case p-7 space-y-5">
        <h1 className="flex items-center gap-2 text-xl font-bold" dir="ltr"><span aria-hidden className="falcon-mark w-12 h-12 bg-brand" />Falcon HQ</h1>
        <div>
          <label htmlFor="username" className="label">اسم المستخدم</label>
          <input id="username" dir="ltr" required autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false}
            value={username} onChange={(e) => setUsername(e.target.value)} className="field" />
        </div>
        <div>
          <label htmlFor="password" className="label">الباسورد</label>
          <div className="relative" dir="ltr">
            <input id="password" type={show ? 'text' : 'password'} required autoComplete="current-password"
              value={password} onChange={(e) => setPassword(e.target.value)} className="field pr-12" />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'إخفاء الباسورد' : 'إظهار الباسورد'} className="btn-icon absolute right-0 top-1/2 -translate-y-1/2">
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-brand-ink">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full h-12 text-base">{busy && <Loader2 className="w-4 h-4 animate-spin" />}دخول</button>
      </form>
      {/* Before signing in: on an iPhone the installed app keeps its own sign-in. */}
      <InstallApp>{(install) => <button onClick={install} className="on-frame btn-outline relative mouse:hidden"><Smartphone className="w-4 h-4" />نزّل التطبيق</button>}</InstallApp>
    </main>
  );
}
