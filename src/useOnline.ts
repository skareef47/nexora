import { useEffect, useState } from 'react';

/**
 * Online/offline monitoring (shared by the Offline screen + app shell).
 * Starts from `navigator.onLine`, then follows window online/offline events.
 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  return online;
}

/** Pending-report count broadcast so the header badge stays in sync. */
export function usePendingSyncCount(): number {
  const [count, setCount] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('nexora-sync-v1');
      const items = raw ? (JSON.parse(raw) as unknown[]) : [];
      return Array.isArray(items) ? items.filter((i) => (i as { status?: string })?.status === 'pending').length : 0;
    } catch {
      return 0;
    }
  });
  useEffect(() => {
    const handler = (e: Event) => setCount((e as CustomEvent<number>).detail ?? 0);
    const storage = (e: StorageEvent) => {
      if (e.key !== 'nexora-sync-v1') return;
      try {
        const items = e.newValue ? (JSON.parse(e.newValue) as { status?: string }[]) : [];
        setCount(items.filter((i) => i.status === 'pending').length);
      } catch { /* ignore */ }
    };
    window.addEventListener('nexora:sync-changed', handler);
    window.addEventListener('storage', storage);
    return () => {
      window.removeEventListener('nexora:sync-changed', handler);
      window.removeEventListener('storage', storage);
    };
  }, []);
  return count;
}
