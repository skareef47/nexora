import { beforeEach, describe, expect, it } from 'vitest';
import { loadReports, saveReports } from './store';
import type { ReportRecord } from './types';

const KEYS = ['nexora-reports-v1', 'nexora-seeded-v1'];

function makeReport(over: Partial<ReportRecord> = {}): ReportRecord {
  return {
    id: 'NXR-TEST',
    createdAt: new Date().toISOString(),
    source: 'demo-engine',
    originalText: 'test',
    language: 'en',
    headline: 'Test',
    summary: 'Summary',
    category: 'General Help',
    urgency: 'low',
    confidence: 0.5,
    risks: [],
    needs: [],
    actionPlan: [],
    contactsToCall: ['National Emergency Number — 112'],
    status: 'Open',
    starred: false,
    reporter: 'Tester',
    ...over,
  };
}

describe('store — first-load seeding', () => {
  beforeEach(() => {
    for (const k of KEYS) localStorage.removeItem(k);
  });

  it('seeds the two demo reports on first load and persists them', () => {
    const reports = loadReports();
    expect(reports).toHaveLength(2);
    expect(reports.map((r) => r.id)).toEqual(['NXR-DEMO1', 'NXR-DEMO2']);
    expect(localStorage.getItem('nexora-seeded-v1')).toBe('1');
    const persisted = JSON.parse(localStorage.getItem('nexora-reports-v1') ?? '[]') as ReportRecord[];
    expect(persisted).toHaveLength(2);
  });

  it('does not re-seed after every report has been deleted', () => {
    loadReports(); // seed once
    localStorage.removeItem('nexora-reports-v1');
    expect(loadReports()).toEqual([]);
  });

  it('returns [] when storage was seeded but the reports key is absent', () => {
    localStorage.setItem('nexora-seeded-v1', '1');
    expect(loadReports()).toEqual([]);
  });
});

describe('store — save/load roundtrip', () => {
  beforeEach(() => {
    for (const k of KEYS) localStorage.removeItem(k);
  });

  it('round-trips saved reports exactly', () => {
    const mine = [makeReport({ id: 'NXR-MINE', starred: true, status: 'Resolved' })];
    saveReports(mine);
    expect(loadReports()).toEqual(mine);
  });

  it('persists an empty list as an empty list (no surprise reseed)', () => {
    saveReports([]);
    expect(loadReports()).toEqual([]);
  });
});

describe('store — corrupt storage resilience', () => {
  beforeEach(() => {
    for (const k of KEYS) localStorage.removeItem(k);
  });

  it('falls back to the seed demo reports when stored JSON is corrupt', () => {
    localStorage.setItem('nexora-reports-v1', '{not valid json');
    const reports = loadReports();
    expect(reports).toHaveLength(2);
    expect(reports[0].id).toBe('NXR-DEMO1');
  });
});
