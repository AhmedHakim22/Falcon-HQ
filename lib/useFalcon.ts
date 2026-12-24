'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { supabase } from './supabaseClient';
import { idbBlobs } from './sync/blobStore';
import { clearLegacy, readLegacy } from './sync/legacy';
import { TABLES, TableName } from './sync/mappers';
import { EMPTY_STATE, FalconStore, uuid } from './sync/store';
import { SupabaseBackend } from './sync/supabaseBackend';
import type { MemberName } from './types';

const IDLE_REFRESH_MS = 60_000; // only while live updates are down and the page is visible

export interface Falcon {
  store: FalconStore;
  voiceUrl: (path: string) => Promise<string>;
}

export function useFalcon(member: MemberName | null) {
  const [falcon, setFalcon] = useState<Falcon | null>(null);

  useEffect(() => {
    if (!member || !supabase) return;
    const backend = new SupabaseBackend(supabase);
    const store = new FalconStore(backend, localStorage, idbBlobs, member);
    let live = false;
    let wasLive = false;
    let last = 0;
    const dirty = new Set<TableName>();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refreshAll = () => {
      last = Date.now();
      return store.refresh();
    };
    // Bursts of events become one small read of only the tables that changed.
    const onChange = (t: TableName) => {
      dirty.add(t);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const tables = [...dirty];
        dirty.clear();
        void store.refresh(tables);
      }, 400);
    };
    const unwatch = backend.watch(onChange, (on) => {
      if (on && !live && wasLive) void refreshAll(); // reconnected: catch up on what was missed
      live = on;
      wasLive ||= on;
    });

    void refreshAll().then(() => {
      if (!TABLES.every(store.hasLoaded)) return;
      const count = store.importRows(readLegacy(localStorage, uuid));
      clearLegacy(localStorage);
      if (count) console.info(`[Falcon] rescued ${count} records kept only on this device`);
    });
    void store.flush();

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      void store.flush();
      if (!live || Date.now() - last > 5 * IDLE_REFRESH_MS) void refreshAll();
    };
    const onOnline = () => {
      void store.flush();
      void refreshAll();
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') void store.flush();
    };
    const idle = setInterval(() => {
      if (!live && document.visibilityState === 'visible') void refreshAll();
    }, IDLE_REFRESH_MS);
    document.addEventListener('visibilitychange', onVisible);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('online', onOnline);

    setFalcon({
      store,
      voiceUrl: async (path) => {
        const local = await store.pendingVoice(path).catch(() => undefined);
        return local ? URL.createObjectURL(local) : backend.voiceUrl(path);
      },
    });
    return () => {
      store.stop();
      unwatch();
      clearInterval(idle);
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('online', onOnline);
      setFalcon(null);
    };
  }, [member]);

  const noop = () => () => {};
  const get = () => falcon?.store.getState() ?? EMPTY_STATE;
  const state = useSyncExternalStore(falcon?.store.subscribe ?? noop, get, () => EMPTY_STATE);
  return { falcon, state };
}
