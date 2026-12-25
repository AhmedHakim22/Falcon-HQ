import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { Tab } from '@/components/Navbar';

/** The phone's back button returns to the home screen first, and only leaves the app from there. */
export function useTab(first?: Tab): [Tab, (next: Tab) => void] {
  const [tab, setTab] = useState<Tab>(() => (history.state?.tab as Tab) ?? 'home');

  const go = useCallback((next: Tab) => {
    const now = (history.state?.tab as Tab) ?? 'home';
    if (next === now) return;
    if (next === 'home') return history.back();
    if (now === 'home') history.pushState({ tab: next }, '');
    else history.replaceState({ tab: next }, '');
    setTab(next);
  }, []);

  useEffect(() => {
    const back = (e: PopStateEvent) => setTab((e.state?.tab as Tab) ?? 'home');
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, []);
  useEffect(() => { if (first) go(first); }, [first, go]);
  useLayoutEffect(() => { scrollTo(0, 0); }, [tab]);
  return [tab, go];
}
