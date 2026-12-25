'use client';

import React, { useState } from 'react';
import { EllipsisVertical, Share, Smartphone, SquarePlus, X } from 'lucide-react';
import { promptInstall, useInstallWay } from '@/lib/install';
import { Dialog } from './ui';

const HIDE_KEY = 'falcon_install_hidden_v1';
const STEPS: Record<'ios' | 'android', { icon: typeof Share; text: string }[]> = {
  ios: [
    { icon: Share, text: 'دوس زرار المشاركة في المتصفح. لو مش ظاهر، دوس على التلات نقط الأول.' },
    { icon: SquarePlus, text: 'انزل في القايمة واختار «إضافة إلى الشاشة الرئيسية».' },
    { icon: Smartphone, text: 'دوس «إضافة»، وبعدها افتح Falcon HQ من الشاشة الرئيسية وادخل بحسابك.' },
  ],
  android: [
    { icon: EllipsisVertical, text: 'افتح قايمة المتصفح.' },
    { icon: SquarePlus, text: 'اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».' },
    { icon: Smartphone, text: 'وافق، وبعدها افتح Falcon HQ من الشاشة الرئيسية.' },
  ],
};

/** One tap where the browser allows it, the exact steps where it does not. Renders nothing once installed. */
export function InstallApp({ children }: { children: (install: () => void) => React.ReactNode }) {
  const way = useInstallWay();
  const [open, setOpen] = useState(false);
  if (!way) return null;
  return (
    <>
      {children(() => (way === 'prompt' ? void promptInstall() : setOpen(true)))}
      {way !== 'prompt' && (
        <Dialog open={open} onClose={() => setOpen(false)} title="نزّل التطبيق">
          <ol className="space-y-5">
            {STEPS[way].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4 text-base">
                <span className="grid place-items-center w-12 h-12 shrink-0 rounded-lg bg-sunk"><Icon className="w-6 h-6" /></span>{text}
              </li>
            ))}
          </ol>
          <p className="mt-6 text-soft">لو فاتح الموقع من جوه واتساب أو إنستجرام، افتحه في {way === 'ios' ? 'Safari' : 'Chrome'} الأول.</p>
        </Dialog>
      )}
    </>
  );
}

export function InstallCard() {
  const way = useInstallWay();
  const [hidden, setHidden] = useState(() => !!localStorage.getItem(HIDE_KEY));
  if (hidden || !way) return null;
  return (
    <section className="card flex items-center gap-3 p-3 ps-4 mouse:hidden">
      <p className="flex-1 min-w-0"><span className="block font-medium">Falcon HQ كتطبيق على جهازك</span><span className="text-soft">بيفتح أسرع، ومن غير شريط المتصفح.</span></p>
      <InstallApp>{(install) => <button onClick={install} className="btn-primary">نزّله</button>}</InstallApp>
      <button onClick={() => { localStorage.setItem(HIDE_KEY, '1'); setHidden(true); }} aria-label="اخفي" className="btn-icon -ms-2"><X className="w-4 h-4" /></button>
    </section>
  );
}
