/** Shared test fixture: a valid report record with overridable fields. */
import type { ReportRecord } from './types';

export function makeReport(over: Partial<ReportRecord> = {}): ReportRecord {
  return {
    id: 'NXR-TEST1',
    createdAt: new Date().toISOString(),
    source: 'demo-engine',
    originalText: 'children stuck near school',
    language: 'en',
    headline: 'Flooding reported — rescue needed',
    summary: 'Water rising near the school.',
    category: 'Flood & Water',
    urgency: 'critical',
    confidence: 0.85,
    risks: ['drowning'],
    needs: ['rescue boat'],
    actionPlan: [{ title: 'Call 112', detail: 'Now', owner: 'Reporter', eta: 'now' }],
    contactsToCall: ['National Emergency Number — 112'],
    status: 'Open',
    starred: false,
    reporter: 'You (this device)',
    ...over,
  };
}

/** The verified public numbers every dialled link must belong to (digits only). */
export const VERIFIED_PHONE_DIGITS = new Set([
  '112',
  '100',
  '101',
  '108',
  '1078',
  '181',
  '1098',
  '14567',
  '18001801104',
  '1033',
  '01123711551',
  '08322428802',
]);
