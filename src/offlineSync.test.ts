import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  discardQueued,
  enqueueReport,
  loadSyncQueue,
  saveSyncQueue,
  syncPendingReports,
} from './offlineSync';
import type { ReportRecord } from './types';

function makeReport(id = 'NXR-OFF1'): ReportRecord {
  return {
    id,
    createdAt: '2026-12-13T09:00:00.000Z',
    source: 'demo-engine',
    originalText: 'Offline test report',
    language: 'en',
    headline: 'Offline test',
    summary: 'Offline test report',
    category: 'General Help',
    urgency: 'medium',
    confidence: 0.6,
    risks: [],
    needs: [],
    actionPlan: [],
    contactsToCall: ['National Emergency Number — 112'],
    status: 'Open',
    starred: false,
    reporter: 'You (this device)',
  };
}

describe('offline sync queue', () => {
  beforeEach(() => localStorage.clear());

  it('enqueue keeps original timestamps and dedupes by client id', () => {
    const report = makeReport();
    enqueueReport(report);
    enqueueReport(report);
    const queue = loadSyncQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0].clientId).toBe('NXR-OFF1');
    expect(queue[0].report.createdAt).toBe('2026-12-13T09:00:00.000Z');
    expect(queue[0].status).toBe('pending');
  });

  it('discard removes the queued item', () => {
    enqueueReport(makeReport());
    const next = discardQueued('NXR-OFF1');
    expect(next).toHaveLength(0);
    expect(loadSyncQueue()).toHaveLength(0);
  });

  it('syncPendingReports honestly reports notConfigured without an endpoint', async () => {
    enqueueReport(makeReport());
    const result = await syncPendingReports(vi.fn() as unknown as typeof fetch);
    expect(result.notConfigured).toBe(true);
    expect(result.remaining).toHaveLength(1);
  });

  it('saveSyncQueue persists items', () => {
    saveSyncQueue([{ clientId: 'X', report: makeReport('X'), status: 'pending', attempts: 0, queuedAt: new Date().toISOString() }]);
    expect(loadSyncQueue()).toHaveLength(1);
  });
});
