import { describe, expect, it } from 'vitest';
import { analyzeLocally, detectLanguage } from './demoEngine';
import { matchResources, VERIFIED_RESOURCES } from './resources';

describe('demo engine — problem statement scenario', () => {
  it('triages the flood example as critical Flood & Water', () => {
    const a = analyzeLocally('Children are stuck near the school, roads are blocked and water levels are rising.');
    expect(a.category).toBe('Flood & Water');
    expect(a.urgency).toBe('critical');
    expect(a.actionPlan.length).toBeGreaterThanOrEqual(4);
    expect(a.contactsToCall.join(' ')).toContain('112');
    expect(a.source).toBe('demo-engine');
  });

  it('understands Hindi input', () => {
    const a = analyzeLocally('हमारे गाँव में बाढ़ का पानी घरों में घुस गया है, बुजुर्ग फंसे हैं।');
    expect(a.language).toBe('hi');
    expect(a.category).toBe('Flood & Water');
  });

  it('detects mixed Hinglish', () => {
    expect(detectLanguage('पानी rising hai, help chahiye')).toBe('mixed');
    expect(detectLanguage('plain english text')).toBe('en');
  });

  it('classifies fire and medical', () => {
    expect(analyzeLocally('Fire and smoke in our building, people evacuating').category).toBe('Fire & Safety');
    expect(analyzeLocally('A man is injured and unconscious, need ambulance').category).toBe('Medical Emergency');
  });

  it('falls back to General Help, never crashes on empty-ish text', () => {
    const a = analyzeLocally('something happened near the market');
    expect(a.category).toBe('General Help');
    expect(a.actionPlan.length).toBeGreaterThan(0);
  });
});

describe('verified resources — nothing fabricated', () => {
  it('every phone is a known public service number', () => {
    const allowed = new Set(['112', '100', '101', '108', '1078', '181', '1098', '14567', '1800-180-1104', '1033', '011-23711551', '0832-2428802']);
    for (const r of VERIFIED_RESOURCES) expect(allowed.has(r.phone), `${r.name} -> ${r.phone}`).toBe(true);
  });

  it('flood category leads with 112', () => {
    const m = matchResources('Flood & Water');
    expect(m[0].phone).toBe('112');
  });

  it('child-related needs surface Childline 1098', () => {
    const m = matchResources('Missing Person', ['child rescue']);
    expect(m.some((r) => r.phone === '1098')).toBe(true);
  });
});
