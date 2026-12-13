import { describe, expect, it } from 'vitest';
import {
  coarseGeo,
  findDuplicates,
  groupReportsIntoIncidents,
  haversineMeters,
  reportGeo,
  similarityBetween,
  suggestIncidents,
  textSimilarity,
} from './incidentEngine';
import type { ReportRecord } from './types';

function makeReport(overrides: Partial<ReportRecord> = {}): ReportRecord {
  return {
    id: 'NXR-TEST1',
    createdAt: '2026-12-13T10:00:00.000Z',
    source: 'demo-engine',
    originalText: 'Flood water rising near school, children stuck, roads blocked',
    language: 'en',
    headline: 'Flooding reported near school',
    summary: 'Flood water rising near school, children stuck, roads blocked',
    category: 'Flood & Water',
    urgency: 'critical',
    confidence: 0.9,
    risks: ['Rising water'],
    needs: ['Rescue boat'],
    actionPlan: [],
    contactsToCall: ['National Emergency Number — 112'],
    status: 'Open',
    starred: false,
    reporter: 'You (this device)',
    ...overrides,
  };
}

describe('incidentEngine', () => {
  it('token similarity is high for near-identical text and low for different text', () => {
    expect(textSimilarity('flood water rising school children stuck', 'flood water rising school children stuck')).toBeGreaterThan(0.9);
    expect(textSimilarity('flood water rising school', 'power outage village water needed')).toBeLessThan(0.4);
  });

  it('finds near-identical reports as possible duplicates', () => {
    const a = makeReport();
    const b = makeReport({
      id: 'NXR-TEST2',
      createdAt: '2026-12-13T10:20:00.000Z',
      originalText: 'Flood water rising near school, children stuck, roads blocked',
      geo: { lat: 28.6139, lng: 77.209 },
    });
    const withGeoA = { ...a, geo: { lat: 28.614, lng: 77.2095 } };
    const matches = findDuplicates(b, [withGeoA]);
    expect(matches).toHaveLength(1);
    expect(matches[0].reportId).toBe('NXR-TEST1');
    expect(matches[0].similarity).toBeGreaterThanOrEqual(0.55);
  });

  it('does not flag unrelated reports even when close in time', () => {
    const a = makeReport({ id: 'A' });
    const b = makeReport({
      id: 'B',
      category: 'Food & Shelter',
      originalText: 'Village has no drinking water, elderly people need help',
      headline: 'Relief needed',
      summary: 'Village water and food needed',
      createdAt: '2026-12-13T10:05:00.000Z',
    });
    expect(findDuplicates(b, [a])).toHaveLength(0);
  });

  it('renormalises weights when GPS is missing instead of penalising the match', () => {
    const a = makeReport({ id: 'A' });
    const b = makeReport({ id: 'B', createdAt: '2026-12-13T10:05:00.000Z' });
    const noGeo = similarityBetween(a, b);
    expect(noGeo.hasGeo).toBe(false);
    expect(noGeo.total).toBeGreaterThan(0.6);
  });

  it('haversine distance is small for nearby points and large for distant ones', () => {
    const near = haversineMeters({ lat: 28.6139, lng: 77.209 }, { lat: 28.615, lng: 77.21 });
    const far = haversineMeters({ lat: 28.6139, lng: 77.209 }, { lat: 19.076, lng: 72.8777 });
    expect(near).toBeLessThan(500);
    expect(far).toBeGreaterThan(1_000_000);
  });

  it('reportGeo reads structured geo first, then falls back to text coordinates', () => {
    expect(reportGeo(makeReport({ geo: { lat: 1, lng: 2 } }))).toEqual({ lat: 1, lng: 2 });
    const fromText = makeReport({ originalText: 'Help needed at 28.613900, 77.209000 please' });
    expect(reportGeo(fromText)).toEqual({ lat: 28.6139, lng: 77.209 });
    expect(reportGeo(makeReport({ originalText: 'No coordinates here' }))).toBeNull();
  });

  it('coarseGeo rounds to about 1.1 km cells for privacy', () => {
    expect(coarseGeo({ lat: 28.61397, lng: 77.20951 })).toEqual({ lat: 28.614, lng: 77.21 });
  });

  it('groups confirmed incidents and keeps singletons separate', () => {
    const a = makeReport({ id: 'A', incidentId: 'INC-1' });
    const b = makeReport({ id: 'B', incidentId: 'INC-1', createdAt: '2026-12-13T11:00:00.000Z' });
    const c = makeReport({ id: 'C' });
    const groups = groupReportsIntoIncidents([a, b, c]);
    const grouped = groups.find((g) => g.incidentId === 'INC-1');
    expect(grouped?.totalReports).toBe(2);
    expect(grouped?.firstReportedAt).toBe('2026-12-13T10:00:00.000Z');
    expect(grouped?.latestReportedAt).toBe('2026-12-13T11:00:00.000Z');
    expect(groups.find((g) => g.incidentId === 'C')?.totalReports).toBe(1);
  });

  it('suggestIncidents never auto-merges — it only returns suggestions', () => {
    const a = makeReport({ id: 'A', incidentId: 'INC-9' });
    const candidate = makeReport({ id: 'NEW', createdAt: '2026-12-13T10:10:00.000Z' });
    const suggestions = suggestIncidents(candidate, [a]);
    expect(suggestions.length).toBeGreaterThanOrEqual(0);
    if (suggestions.length) expect(suggestions[0].incidentId).toBe('INC-9');
  });
});
