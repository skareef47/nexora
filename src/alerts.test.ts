import { beforeEach, describe, expect, it } from 'vitest';
import {
  alertsForLocation,
  expireAlerts,
  getLocationOptIn,
  isWithinAlert,
  loadAlerts,
  saveAlerts,
  setLocationOptIn,
  validateAlertInput,
  type PublicAlert,
} from './alerts';

function makeAlert(overrides: Partial<PublicAlert> = {}): PublicAlert {
  const now = new Date();
  return {
    id: 'ALT-TEST',
    title: 'Flood warning',
    category: 'Flood Warning',
    description: 'Move to high ground',
    severity: 'critical',
    lat: 28.6139,
    lng: 77.209,
    areaLabel: 'Central district',
    radiusKm: 10,
    safetyInstructions: ['Move to high ground'],
    issuingAuthority: 'District Authority',
    status: 'active',
    issuedAt: now.toISOString(),
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    createdAt: now.toISOString(),
    ...overrides,
  };
}

describe('alerts domain', () => {
  beforeEach(() => localStorage.clear());

  it('matches alerts only inside the radius', () => {
    const alert = makeAlert();
    expect(isWithinAlert(alert, 28.62, 77.215)).toBe(true);
    expect(isWithinAlert(alert, 19.076, 72.8777)).toBe(false);
  });

  it('alertsForLocation returns only active, unexpired, in-radius alerts', () => {
    const inside = makeAlert({ id: 'IN' });
    const draft = makeAlert({ id: 'DRAFT', status: 'draft' });
    const far = makeAlert({ id: 'FAR', lat: 19.076, lng: 72.8777 });
    const result = alertsForLocation([inside, draft, far], { lat: 28.615, lng: 77.21 });
    expect(result.map((a) => a.id)).toEqual(['IN']);
    expect(alertsForLocation([inside], null)).toEqual([]);
  });

  it('expireAlerts flips past-expiry active alerts', () => {
    const past = makeAlert({ expiresAt: new Date(Date.now() - 1000).toISOString() });
    const { alerts, expired } = expireAlerts([past]);
    expect(expired).toEqual(['ALT-TEST']);
    expect(alerts[0].status).toBe('expired');
  });

  it('validateAlertInput rejects bad coordinates, radius and expiry', () => {
    const base = { title: 'T', description: 'D', lat: 28, lng: 77, radiusKm: 5, expiresAt: new Date(Date.now() + 3600_000).toISOString() };
    expect(validateAlertInput(base)).toBeNull();
    expect(validateAlertInput({ ...base, lat: 999 })).toMatch(/Latitude/);
    expect(validateAlertInput({ ...base, radiusKm: 0 })).toMatch(/Radius/);
    expect(validateAlertInput({ ...base, expiresAt: new Date(Date.now() - 1000).toISOString() })).toMatch(/Expiry/);
    expect(validateAlertInput({ ...base, title: '' })).toMatch(/Title/);
  });

  it('opt-in persists only when granted', () => {
    expect(getLocationOptIn()).toBe(false);
    setLocationOptIn(true);
    expect(getLocationOptIn()).toBe(true);
    setLocationOptIn(false);
    expect(getLocationOptIn()).toBe(false);
  });

  it('save/load round-trips alerts', () => {
    saveAlerts([makeAlert()]);
    expect(loadAlerts()).toHaveLength(1);
    expect(loadAlerts()[0].title).toBe('Flood warning');
  });
});
