'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronsUpDown, Clapperboard, Download, FileText, House, Lightbulb, ListChecks, LogOut, Menu, MessageSquare, Moon, Plus,
  Smartphone, Sun, Target, Trash2, TrendingUp, Upload,
} from 'lucide-react';
import { InstallApp } from './InstallApp';
import { Dialog } from './ui';

export type Tab = 'home' | 'ideas' | 'pipeline' | 'scripts' | 'tasks' | 'scratchpad' | 'results' | 'gamification';

const TABS = [
  { id: 'home', label: 'الرئيسية', icon: House },
  { id: 'ideas', label: 'الأفكار', icon: Lightbulb },
  { id: 'pipeline', label: 'خط الإنتاج', icon: Clapperboard },
  { id: 'scripts', label: 'السكريبتات', icon: FileText },
  { id: 'tasks', label: 'المهام', icon: ListChecks },
  { id: 'scratchpad', label: 'الشات', icon: MessageSquare },
  { id: 'results', label: 'النتائج', icon: TrendingUp },
  { id: 'gamification', label: 'التحفيز', icon: Target },
] as const;
const ON_PHONE: Tab[] = ['home', 'ideas', 'pipeline', 'tasks', 'scratchpad'];

interface NavbarProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  currentUser: string;
  onSignOut: () => void;
  sync: React.ReactNode;
  onOpenQuickCapture: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onDownloadBackup: () => void;
  onRestoreBackup: (file: File) => void;
  onOpenTrashBin: () => void;
  deletedCount: number;
}

const row = 'w-full flex items-center gap-3 px-3 min-h-11 rounded-md text-sm text-start text-ink hover:bg-sunk cursor-pointer';

function AccountItems({ done, ...p }: NavbarProps & { done: () => void }) {
  const run = (f: () => void) => () => { done(); f(); };
  return (
    <>
      <InstallApp>{(install) => <button className={row} onClick={install}><Smartphone className="w-4 h-4" />نزّل التطبيق</button>}</InstallApp>
      <button className={row} onClick={p.onToggleTheme}>
        {p.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}{p.theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الليلي'}
      </button>
      <button className={row} onClick={run(p.onOpenTrashBin)}>
        <Trash2 className="w-4 h-4" />السلة{p.deletedCount > 0 && <span className="ms-auto text-soft tabular-nums">{p.deletedCount}</span>}
      </button>
      <button className={row} onClick={run(p.onDownloadBackup)}><Download className="w-4 h-4" />حمّل نسخة احتياطية</button>
      <label className={`${row} focus-within:bg-sunk`}>
        <Upload className="w-4 h-4" />رجّع من نسخة احتياطية
        <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          done();
          if (f) p.onRestoreBackup(f);
        }} />
      </label>
      <button className={row} onClick={run(p.onSignOut)}><LogOut className="w-4 h-4" />خروج</button>
    </>
  );
}

export function Navbar(props: NavbarProps) {
  const { activeTab, setActiveTab, currentUser, sync, onOpenQuickCapture } = props;
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const account = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !account.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', away);
    };
  }, [menu]);

  const brand = (
    <button onClick={() => setActiveTab('home')} className="flex items-center gap-2 font-display font-bold text-lg text-white" dir="ltr" aria-label="Falcon HQ، الرئيسية">
      <span className="falcon-mark block w-10 h-10 bg-white" /><span className="rail:hidden">Falcon HQ</span>
    </button>
  );

  return (
    <>
      {/* Computer and tablet: the side of the case */}
      <aside className="on-frame hidden md:flex sticky top-0 z-30 h-dvh w-[calc(5rem+max(0.5rem,env(safe-area-inset-right)))] xl:w-60 shrink-0 flex-col items-center xl:items-stretch p-2 xl:p-4 pt-[max(1rem,env(safe-area-inset-top))] short:pt-2 ps-[max(0.5rem,env(safe-area-inset-right))] xl:ps-4 text-white">
        <div className="short:hidden">{brand}</div>
        <button onClick={onOpenQuickCapture} className="btn-solid mt-4 short:mt-0 xl:mt-5 h-12 w-full px-2 text-base rail:text-sm rail:gap-1"><Plus className="w-5 h-5" />فكرة<span className="rail:sr-only">جديدة</span></button>
        <nav aria-label="أقسام الموقع" className="mt-3 xl:mt-5 w-full flex-1 min-h-0 overflow-y-auto space-y-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setActiveTab(id)} aria-current={activeTab === id ? 'page' : undefined}
              className={`w-full flex items-center gap-3 h-11 px-3 rounded-md text-base rail:flex-col rail:justify-center rail:gap-1 rail:h-[3.75rem] short:!h-10 rail:px-0 rail:text-xs transition-colors ${activeTab === id ? 'bg-page text-ink font-semibold' : 'hover:bg-white/15'}`}>
              <Icon className={`w-5 h-5 ${activeTab === id ? 'text-brand-ink' : ''}`} strokeWidth={1.75} /><span className="short:sr-only">{label}</span>
            </button>
          ))}
        </nav>
        {sync}
        <div ref={account} className="relative w-full mt-1">
          <button onClick={() => setMenu(!menu)} aria-expanded={menu} className="w-full flex items-center justify-between rail:justify-center gap-1 h-11 px-3 rail:px-0 rounded-md text-base rail:text-sm hover:bg-white/15">
            {currentUser}<ChevronsUpDown className="w-4 h-4" />
          </button>
          {menu && (
            <div className="absolute start-0 bottom-full mb-2 w-60 p-1.5 rounded-lg bg-card border border-line shadow-[0_16px_40px_rgb(0_0_0/0.3)] z-50">
              <AccountItems {...props} done={() => setMenu(false)} />
            </div>
          )}
        </div>
      </aside>

      {/* Phone */}
      <header className="on-frame md:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-4 h-[var(--bar)] pt-[env(safe-area-inset-top)] bg-frame text-white">
        {brand}
        <div className="flex items-center gap-1">
          {sync}
          <button onClick={onOpenQuickCapture} className="btn-solid px-3"><Plus className="w-4 h-4" />فكرة</button>
        </div>
      </header>
      <nav aria-label="أقسام الموقع" className="phone-nav md:hidden fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 bg-card border-t border-line pb-[env(safe-area-inset-bottom)]">
        {TABS.filter((t) => ON_PHONE.includes(t.id)).map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setActiveTab(id)} aria-current={activeTab === id ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 h-16 text-xs ${activeTab === id ? 'text-brand-ink font-semibold' : 'text-soft'}`}>
            <Icon className="w-5 h-5" strokeWidth={activeTab === id ? 2.25 : 1.75} />{id === 'pipeline' ? 'الإنتاج' : label}
          </button>
        ))}
        <button onClick={() => setMore(true)} className={`flex flex-col items-center justify-center gap-0.5 h-16 text-xs ${ON_PHONE.includes(activeTab) ? 'text-soft' : 'text-brand-ink font-semibold'}`}>
          <Menu className="w-5 h-5" strokeWidth={1.75} />المزيد
        </button>
      </nav>
      <Dialog open={more} onClose={() => setMore(false)} title={currentUser}>
        <div className="-m-3">
          {TABS.filter((t) => !ON_PHONE.includes(t.id)).map(({ id, label, icon: Icon }) => (
            <button key={id} className={`${row} ${activeTab === id ? 'font-semibold' : ''}`} onClick={() => { setMore(false); setActiveTab(id); }}>
              <Icon className="w-4 h-4" />{label}
            </button>
          ))}
          <hr className="my-2 border-line" />
          <AccountItems {...props} done={() => setMore(false)} />
        </div>
      </Dialog>
    </>
  );
}
