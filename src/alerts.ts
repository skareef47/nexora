/**
 * Geo-targeted public alerts — local domain logic.
 *
 * Honest delivery model for this local-first app: alerts are stored on this
 * device and shown in-app to users whose (consented) location falls inside
 * the target radius. Web Push / SMS / email need server credentials that
 * this deployment does not have, so delivery status reports only what is
 * actually known — in-app display — and never claims external delivery.
 */

export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low';

export type AlertCategory =
  | 'Flood Warning'
  | 'Fire Warning'
  | 'Cyclone Warning'
  | 'Medical Emergency'
  | 'Road Closure'
  | 'Evacuation Advisory'
  | 'Missing Person Advisory'
  | 'General Public Safety';

export const ALERT_CATEGORIES: readonly AlertCategory[] = [
  'Flood Warning',
  'Fire Warning',
  'Cyclone Warning',
  'Medical Emergency',
  'Road Closure',
  'Evacuation Advisory',
  'Missing Person Advisory',
  'General Public Safety',
];

export type AlertStatus = 'draft' | 'active' | 'cancelled' | 'expired';

export interface PublicAlert {
  id: string;
  title: string;
  category: AlertCategory;
  description: string;
  severity: AlertSeverity;
  /** Target centre. Shown at coarse precision publicly. */
  lat: number;
  lng: number;
  areaLabel: string;
  radiusKm: number;
  safetyInstructions: string[];
  issuingAuthority: string;
  status: AlertStatus;
  issuedAt: string;
  expiresAt: string;
  createdAt: string;
}

export interface AlertAuditEntry {
  alertId: string;
  action: 'created' | 'published' | 'updated' | 'cancelled' | 'expired';
  at: string;
  by: string;
}

const KEY = 'nexora-alerts-v1';
const AUDIT_KEY = 'nexora-alerts-audit-v1';
export const ALERT_OPTIN_KEY = 'nexora-alert-optin-v1';

export function makeAlertId(): string {
  return `ALT-${Date.now().toString(36).toUpperCase()}`;
}

export function loadAlerts(): PublicAlert[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as PublicAlert[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAlerts(alerts: PublicAlert[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(alerts));
  } catch { /* storage unavailable */ }
}

export function loadAuditLog(): AlertAuditEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    const parsed = raw ? (JSON.parse(raw) as AlertAuditEntry[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAudit(entry: AlertAuditEntry): AlertAuditEntry[] {
  const log = [entry, ...loadAuditLog()].slice(0, 200);
  try {
    localStorage.setItem(AUDIT_KEY, JSON.stringify(log));
  } catch { /* storage unavailable */ }
  return log;
}

/** Haversine distance in metres (same formula as the incident engine). */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2
    + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, s)));
}

/** Is a point inside an alert's target radius? */
export function isWithinAlert(alert: PublicAlert, lat: number, lng: number): boolean {
  return distanceMeters(alert.lat, alert.lng, lat, lng) <= alert.radiusKm * 1000;
}

/** Expire alerts past their expiry (status flip + audit). Pure-ish: returns new list + expired ids. */
export function expireAlerts(alerts: PublicAlert[], now = new Date()): { alerts: PublicAlert[]; expired: string[] } {
  const expired: string[] = [];
  const next = alerts.map((a) => {
    if (a.status === 'active' && new Date(a.expiresAt).getTime() <= now.getTime()) {
      expired.push(a.id);
      return { ...a, status: 'expired' as AlertStatus };
    }
    return a;
  });
  return { alerts: next, expired };
}

/** Alerts relevant to a consented user location right now. */
export function alertsForLocation(
  alerts: PublicAlert[],
  loc: { lat: number; lng: number } | null,
  now = new Date(),
): PublicAlert[] {
  if (!loc) return [];
  return alerts.filter(
    (a) => a.status === 'active'
      && new Date(a.expiresAt).getTime() > now.getTime()
      && isWithinAlert(a, loc.lat, loc.lng),
  );
}

export function getLocationOptIn(): boolean {
  try {
    return localStorage.getItem(ALERT_OPTIN_KEY) === '1';
  } catch {
    return false;
  }
}

export function setLocationOptIn(on: boolean): void {
  try {
    if (on) localStorage.setItem(ALERT_OPTIN_KEY, '1');
    else localStorage.removeItem(ALERT_OPTIN_KEY);
  } catch { /* storage unavailable */ }
}

/**
 * Validates alert creation input. Returns an error string or null.
 * (UI strings stay in the dictionaries; these messages are technical.)
 */
export function validateAlertInput(input: {
  title: string;
  description: string;
  lat: number;
  lng: number;
  radiusKm: number;
  expiresAt: string;
}): string | null {
  if (!input.title.trim()) return 'Title is required.';
  if (!input.description.trim()) return 'Description is required.';
  if (!Number.isFinite(input.lat) || input.lat < -90 || input.lat > 90) return 'Latitude must be between -90 and 90.';
  if (!Number.isFinite(input.lng) || input.lng < -180 || input.lng > 180) return 'Longitude must be between -180 and 180.';
  if (!Number.isFinite(input.radiusKm) || input.radiusKm <= 0 || input.radiusKm > 500) return 'Radius must be between 0 and 500 km.';
  const exp = new Date(input.expiresAt).getTime();
  if (!Number.isFinite(exp) || exp <= Date.now()) return 'Expiry must be in the future.';
  return null;
}
