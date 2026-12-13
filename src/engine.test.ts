import { describe, expect, it } from 'vitest';
import { analyzeLocally, detectLanguage } from './demoEngine';
import { matchResources, VERIFIED_RESOURCES } from './resources';

const VERIFIED_PHONES = new Set(['112', '100', '101', '108', '1078', '181', '1098', '14567', '1800-180-1104', '1033', '011-23711551', '0832-2428802']);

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
    for (const r of VERIFIED_RESOURCES) expect(VERIFIED_PHONES.has(r.phone), `${r.name} -> ${r.phone}`).toBe(true);
  });

  it('flood category leads with 112', () => {
    const m = matchResources('Flood & Water');
    expect(m[0].phone).toBe('112');
  });

  it('child-related needs surface Childline 1098', () => {
    const m = matchResources('Missing Person', ['child rescue']);
    expect(m.some((r) => r.phone === '1098')).toBe(true);
  });

  it('every category leads with 112 and adds its service-specific number', () => {
    const expectations: [string, string][] = [
      ['Flood & Water', '1078'],
      ['Fire & Safety', '101'],
      ['Medical Emergency', '108'],
      ['Missing Person', '100'],
      ['Infrastructure Damage', '1033'],
      ['Food & Shelter', '1078'],
      ['Community Safety', '181'],
      ['General Help', '112'],
    ];
    for (const [category, phone] of expectations) {
      const m = matchResources(category);
      expect(m[0].phone, category).toBe('112');
      expect(m.some((r) => r.phone === phone), `${category} -> ${phone}`).toBe(true);
    }
  });

  it('needs mentioning women or the elderly surface 181 / 14567', () => {
    expect(matchResources('Community Safety', ['women safety']).some((r) => r.phone === '181')).toBe(true);
    expect(matchResources('Food & Shelter', ['elderly residents']).some((r) => r.phone === '14567')).toBe(true);
  });
});

describe('demo engine — remaining categories', () => {
  it('classifies missing person, infrastructure, shelter and community safety', () => {
    expect(analyzeLocally('My brother is missing since last night, cannot find him').category).toBe('Missing Person');
    expect(analyzeLocally('A bridge has collapsed and a wire is down, road damaged').category).toBe('Infrastructure Damage');
    expect(analyzeLocally('Families are hungry and need shelter and relief').category).toBe('Food & Shelter');
    expect(analyzeLocally('Women feel unsafe here, there is a threat nearby').category).toBe('Community Safety');
  });

  it('keeps every dialled number verified for all categories', () => {
    const texts = [
      'flood water rising, stuck',
      'fire smoke burning building',
      'injured unconscious need hospital ambulance',
      'missing child lost',
      'collapsed bridge power cut wire down',
      'hungry need food shelter relief',
      'unsafe threat danger women',
      'something vague happened',
    ];
    for (const t of texts) {
      const a = analyzeLocally(t);
      for (const c of a.contactsToCall) {
        const phone = c.split('—').pop()?.trim();
        expect(VERIFIED_PHONES.has(phone ?? ''), `${t} -> ${c}`).toBe(true);
      }
      expect(a.contactsToCall[0]).toContain('112');
      expect(a.confidence).toBeGreaterThanOrEqual(0);
      expect(a.confidence).toBeLessThanOrEqual(1);
    }
  });

  it('uses imageDescription signals when the text is empty (image-only report)', () => {
    const a = analyzeLocally('', 'flooded street, water rising, people stuck on terrace');
    expect(a.category).toBe('Flood & Water');
    expect(a.imageDescription).toContain('flooded street');
    expect(a.urgency).toBe('critical');
  });

  it('never rates an unread photo-only report as low urgency', () => {
    const a = analyzeLocally('', 'Photo received — it could not be read automatically here.');
    expect(a.urgency).toBe('high');
    expect(a.risks[0]).toContain('could not be read');
    expect(a.summary).not.toContain('Demo');
    expect(a.summary).not.toContain('demo');
  });
});

describe('language detection edges', () => {
  it('empty and punctuation-only input counts as English, pure Devanagari as Hindi', () => {
    expect(detectLanguage('')).toBe('en');
    expect(detectLanguage('...')).toBe('en');
    expect(detectLanguage('मदद चाहिए, पानी बढ़ रहा है')).toBe('hi');
  });

  it('Hindi flood report yields critical Flood & Water with 112 first', () => {
    const a = analyzeLocally('बाढ़ का पानी बढ़ रहा है, बच्चे फंसे हैं, स्कूल के पास रास्ता बंद है');
    expect(a.category).toBe('Flood & Water');
    expect(a.urgency).toBe('critical');
    expect(a.contactsToCall[0]).toContain('112');
  });
});
