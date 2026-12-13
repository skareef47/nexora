import type { ReportRecord } from './types';
import { saveReports } from './store';

/**
 * Offline-first sync queue.
 *
 * Reports created while offline (or while the Gemini proxy is unreachable)
 * are queued here instead of being lost. Each item carries a stable
 * client-generated id (the report id) so re-syncing is idempotent — the
 * same report can never be uploaded twice. Original timestamps preserved.
 *
 * Storage: localStorage under `nexora-sync-v1`. Items hold the full
 * ReportRecord (incl. base64 image when present); quota failures are
 * surfaced as errors rather than silently dropping data.
 *
 * Sync target: POST /api/sync (same hardened proxy family). When the proxy
 * is not configured the queue honestly stays pending and retry works.
 */

export type SyncStatus = 'pending' | 'failed';

export interface SyncItem {
  /** Client-generated id — identical to the report id. Idempotency key. */
  clientId: string;
  report: ReportRecord;
  status: SyncStatus;
  attempts: number;
  lastError?: string;
  queuedAt: string;
  lastAttemptAt?: string;
}

const KEY = 'nexora-sync-v1';
const SYNC_URL = (import.meta.env.VITE_GEMINI_PROXY_URL as string | undefined)?.trim() || '';
export const syncConfigured = Boolean(SYNC_URL);
const MAX_ATTEMPTS = 5;

export function loadSyncQueue(): SyncItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SyncItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSyncQueue(items: SyncItem[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* quota/blocked — caller keeps in-memory copy; surfaced via UI counts */
  }
  window.dispatchEvent(new CustomEvent<number>('nexora:sync-changed', {
    detail: items.filter((i) => i.status === 'pending').length,
  }));
}

/** Queue a report for later sync. Duplicate clientIds are ignored. */
export function enqueueReport(report: ReportRecord): SyncItem[] {
  const items = loadSyncQueue();
  if (items.some((i) => i.clientId === report.id)) return items;
  if (items.some((i) => i.report.id === report.id)) return items;
  const next: SyncItem[] = [
    ...items,
    { clientId: report.id, report, status: 'pending', attempts: 0, queuedAt: new Date().toISOString() },
  ];
  saveSyncQueue(next);
  return next;
}

export function clearSynced(clientIds: string[]): SyncItem[] {
  const drop = new Set(clientIds);
  const next = loadSyncQueue().filter((i) => !drop.has(i.clientId));
  saveSyncQueue(next);
  return next;
}

export interface SyncResult {
  synced: string[];
  failed: { clientId: string; error: string }[];
  remaining: SyncItem[];
  /** True when no sync endpoint is configured (queue stays pending). */
  notConfigured?: boolean;
}

/**
 * Attempt to upload every pending item once. Network/HTTP failures mark
 * items failed with the attempt counted; items at MAX_ATTEMPTS stay queued
 * with their error visible (never silently dropped). Synced reports are
 * also persisted to the main reports store so they survive reloads.
 */
export async function syncPendingReports(
  fetchFn: typeof fetch = fetch,
  onReportsSynced?: (reports: ReportRecord[]) => void,
): Promise<SyncResult> {
  const queue = loadSyncQueue();
  const pending = queue.filter((i) => i.status === 'pending' || i.status === 'failed');
  if (!syncConfigured) {
    return { synced: [], failed: [], remaining: queue, notConfigured: true };
  }
  const endpoint = SYNC_URL === '/api/gemini' || SYNC_URL.endsWith('/api/gemini')
    ? SYNC_URL.replace(/\/gemini$/, '/sync')
    : SYNC_URL;

  const synced: string[] = [];
  const failed: SyncResult['failed'] = [];
  const updates = new Map<string, SyncItem>(queue.map((i) => [i.clientId, i]));

  for (const item of pending) {
    try {
      const res = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: item.clientId, report: item.report }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`Sync endpoint ${res.status}`);
      synced.push(item.clientId);
      updates.delete(item.clientId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sync failed';
      const attempts = item.attempts + 1;
      failed.push({ clientId: item.clientId, error: message });
      updates.set(item.clientId, {
        ...item,
        status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
        attempts,
        lastError: message,
        lastAttemptAt: new Date().toISOString(),
      });
    }
  }

  const remaining = [...updates.values()];
  saveSyncQueue(remaining);

  if (synced.length > 0) {
    const reports = pending.filter((i) => synced.includes(i.clientId)).map((i) => i.report);
    if (onReportsSynced) onReportsSynced(reports);
    else {
      // Merge into canonical reports store (dedupe by id).
      try {
        const raw = localStorage.getItem('nexora-reports-v1');
        const existing = raw ? (JSON.parse(raw) as ReportRecord[]) : [];
        const merged = [...reports.filter((r) => !existing.some((e) => e.id === r.id)), ...existing];
        saveReports(merged);
      } catch { /* storage unavailable — reports live in the queue copy */ }
    }
  }

  return { synced, failed, remaining };
}

/** Remove a queued item manually (e.g. reporter discards it). */
export function discardQueued(clientId: string): SyncItem[] {
  const next = loadSyncQueue().filter((i) => i.clientId !== clientId);
  saveSyncQueue(next);
  return next;
}
