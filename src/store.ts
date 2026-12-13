import type { ReportRecord } from './types';
import { SEED_REPORTS } from './seedData';

const KEY = 'nexora-reports-v1';
const KEY_SEEDED = 'nexora-seeded-v1';

export function loadReports(): ReportRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as ReportRecord[];
    if (!localStorage.getItem(KEY_SEEDED)) {
      localStorage.setItem(KEY, JSON.stringify(SEED_REPORTS));
      localStorage.setItem(KEY_SEEDED, '1');
      return SEED_REPORTS;
    }
    return [];
  } catch {
    return SEED_REPORTS;
  }
}

export function saveReports(reports: ReportRecord[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(reports));
  } catch {
    /* storage full/blocked — app still works in-memory */
  }
}
