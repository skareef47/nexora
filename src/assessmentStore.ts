import type { DamageAssessment } from './damage';
import type { ReportRecord } from './types';

/**
 * Persistence for damage assessments + incident grouping decisions.
 * Assessments live under `nexora-damage-v1`; the link back to a report is
 * `reportId`. Incident confirmation writes `incidentId` onto reports
 * (canonical store) — originals are never deleted or rewritten.
 */

const DAMAGE_KEY = 'nexora-damage-v1';
const MAX_ASSESSMENTS = 60;

export function loadDamageAssessments(): DamageAssessment[] {
  try {
    const raw = localStorage.getItem(DAMAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as DamageAssessment[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDamageAssessments(list: DamageAssessment[]): void {
  try {
    localStorage.setItem(DAMAGE_KEY, JSON.stringify(list.slice(0, MAX_ASSESSMENTS)));
  } catch {
    /* storage full — assessments still shown this session */
  }
}

export function addDamageAssessment(list: DamageAssessment[], item: DamageAssessment): DamageAssessment[] {
  const next = [item, ...list.filter((a) => a.id !== item.id)].slice(0, MAX_ASSESSMENTS);
  saveDamageAssessments(next);
  return next;
}

export function removeDamageAssessment(list: DamageAssessment[], id: string): DamageAssessment[] {
  const next = list.filter((a) => a.id !== id);
  saveDamageAssessments(next);
  return next;
}

/** Confirm two reports belong to one incident: stamp the shared incidentId. */
export function confirmIncidentGroup(reports: ReportRecord[], reportIds: string[], incidentId: string): ReportRecord[] {
  const ids = new Set(reportIds);
  return reports.map((r) => (ids.has(r.id) ? { ...r, incidentId } : r));
}

/** Detach a report from its incident (back to a singleton). */
export function detachFromIncident(reports: ReportRecord[], reportId: string): ReportRecord[] {
  return reports.map((r) => (r.id === reportId ? { ...r, incidentId: undefined } : r));
}

export function makeIncidentId(): string {
  return `INC-${Date.now().toString(36).toUpperCase()}`;
}
