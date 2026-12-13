import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DisasterMap from './components/DisasterMap';
import type { ReportRecord } from './types';

function makeReport(overrides: Partial<ReportRecord> = {}): ReportRecord {
  return {
    id: 'NXR-MAP1',
    createdAt: '2026-12-13T10:00:00.000Z',
    source: 'demo-engine',
    originalText: 'Flood near school',
    language: 'en',
    headline: 'Flooding near school',
    summary: 'Water rising',
    category: 'Flood & Water',
    urgency: 'critical',
    confidence: 0.9,
    risks: [],
    needs: [],
    actionPlan: [],
    contactsToCall: [],
    status: 'Open',
    starred: false,
    reporter: 'You',
    geo: { lat: 28.6139, lng: 77.209 },
    ...overrides,
  };
}

describe('DisasterMap', () => {
  beforeEach(() => localStorage.clear());

  it('renders incidents with GPS and counts reports without GPS honestly', () => {
    const reports = [
      makeReport(),
      makeReport({ id: 'NXR-MAP2', headline: 'No GPS report', geo: undefined, originalText: 'Help needed somewhere' }),
    ];
    render(<DisasterMap reports={reports} onOpenReport={vi.fn()} />);
    expect(screen.getByText(/Disaster heatmap/i)).toBeTruthy();
    expect(screen.getByText(/NXR-MAP1/)).toBeTruthy();
    expect(screen.getByText(/1 reports have no GPS/i)).toBeTruthy();
  });

  it('shows the empty state when nothing has GPS', () => {
    render(<DisasterMap reports={[makeReport({ geo: undefined, originalText: 'No coords' })]} onOpenReport={vi.fn()} />);
    expect(screen.getByText(/No incidents on the map yet/i)).toBeTruthy();
  });
});
