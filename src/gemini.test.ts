import { describe, expect, it, vi } from 'vitest';
import { analyzeLocally } from './demoEngine';
import { normalizeModelAnalysis } from './gemini';

/**
 * Gemini normalisation + trust-boundary tests.
 *
 * src/gemini.ts reads VITE_* env vars at module load, so in tests the env is
 * empty and hasGeminiKey === false. We therefore test the exported pure
 * normaliser — the function every model response must pass through — plus
 * the no-key fallback path of analyzeReport.
 */
describe('Gemini response normalisation — trust boundary', () => {
  const fallback = analyzeLocally('Children are stuck near the school, roads are blocked and water levels are rising.');

  it('ignores model-invented phone numbers and rebuilds the call list from the verified directory', () => {
    const a = normalizeModelAnalysis(
      {
        headline: 'Flood near school',
        summary: 'Water rising fast.',
        category: 'Flood & Water',
        urgency: 'critical',
        confidence: 0.9,
        risks: ['drowning'],
        needs: ['rescue boat'],
        actionPlan: [{ title: 'Call 112', detail: 'Now', owner: 'Reporter', eta: 'immediately' }],
        contactsToCall: ['Fake Rescue — 9999999999', 'Made-Up NGO — 12345'],
      },
      'original report text',
      fallback,
    );
    expect(a.source).toBe('gemini');
    expect(a.contactsToCall.join(' ')).not.toContain('9999999999');
    expect(a.contactsToCall.join(' ')).not.toContain('12345');
    expect(a.contactsToCall.join(' ')).toContain('112');
  });

  it('falls back to General Help / medium for unknown category and urgency', () => {
    const a = normalizeModelAnalysis({ headline: 'x', category: 'Cats & Dogs', urgency: 'whenever' }, 't', fallback);
    expect(a.category).toBe('General Help');
    expect(a.urgency).toBe('medium');
  });

  it('clamps confidence into 0..1', () => {
    const a = normalizeModelAnalysis({ category: 'General Help', urgency: 'low', confidence: 7 }, 't', fallback);
    expect(a.confidence).toBe(1);
    const b = normalizeModelAnalysis({ category: 'General Help', urgency: 'low', confidence: -3 }, 't', fallback);
    expect(b.confidence).toBe(0);
  });

  it('caps action steps at 6 and coerces fields to strings', () => {
    const steps = Array.from({ length: 9 }, (_, i) => ({ title: i, detail: null, owner: undefined, eta: 42 }));
    const a = normalizeModelAnalysis({ category: 'General Help', urgency: 'low', actionPlan: steps }, 't', fallback);
    expect(a.actionPlan).toHaveLength(6);
    expect(a.actionPlan[0].title).toBe('0');
    expect(a.actionPlan[0].eta).toBe('42');
  });

  it('uses fallback risks/needs when the model omits them', () => {
    const a = normalizeModelAnalysis({ category: 'Flood & Water', urgency: 'high' }, 't', fallback);
    expect(a.risks).toEqual(fallback.risks);
    expect(a.needs).toEqual(fallback.needs);
  });
});

describe('analyzeReport with no Gemini key/proxy configured', () => {
  it('returns an honestly-labelled demo-engine result and never calls fetch', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const { analyzeReport, hasGeminiKey } = await import('./gemini');
      expect(hasGeminiKey).toBe(false);
      const a = await analyzeReport('Fire and smoke in our building, people evacuating');
      expect(a.source).toBe('demo-engine');
      expect(a.category).toBe('Fire & Safety');
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  }, 15000);
});

describe('analyzeReport via the proxy (configured mode)', () => {
  it('POSTs to the proxy and rebuilds call lists from the verified directory', async () => {
    vi.stubEnv('VITE_GEMINI_PROXY_URL', 'http://localhost:8787/api/gemini');
    const fetchSpy = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        analysis: {
          headline: 'Fire in building',
          summary: 'Smoke on second floor.',
          category: 'Fire & Safety',
          urgency: 'critical',
          confidence: 0.95,
          risks: ['smoke inhalation'],
          needs: ['fire brigade'],
          actionPlan: [{ title: 'Call 101/112', detail: 'Raise alarm', owner: 'Reporter', eta: '1 min' }],
          contactsToCall: ['Invented Brigade — 5555555555'],
        },
        requestId: 'test-request-id',
      }),
    }));
    vi.stubGlobal('fetch', fetchSpy);
    try {
      vi.resetModules();
      const { analyzeReport, geminiLive } = await import('./gemini');
      expect(geminiLive).toBe(true);
      const a = await analyzeReport('Fire and smoke in our building, people evacuating');
      expect(a.source).toBe('gemini');
      expect(a.category).toBe('Fire & Safety');
      expect(a.urgency).toBe('critical');
      // invented number from the payload must never reach the call list
      expect(a.contactsToCall.join(' ')).not.toContain('5555555555');
      expect(a.contactsToCall.join(' ')).toContain('112');
      expect(a.contactsToCall.join(' ')).toContain('101');
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('http://localhost:8787/api/gemini');
      expect(init.method).toBe('POST');
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  }, 15000);

  it('falls back to the demo engine when the proxy fails', async () => {
    vi.stubEnv('VITE_GEMINI_PROXY_URL', 'http://localhost:8787/api/gemini');
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 503, json: async () => ({}) })));
    try {
      vi.resetModules();
      const { analyzeReport } = await import('./gemini');
      const a = await analyzeReport('Children are stuck near the school, roads are blocked and water levels are rising.');
      expect(a.source).toBe('demo-engine');
      expect(a.category).toBe('Flood & Water');
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  }, 15000);
});
