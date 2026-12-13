import { describe, expect, it, vi } from 'vitest';
import {
  handleAnalyze,
  handleSync,
  sanitize,
  sanitizeDamage,
  sanitizeSyncReport,
  buildDamagePrompt,
  parseModelJson,
  makeRateLimiter,
  originAllowed,
  corsHeaders,
  MAX_BODY_BYTES,
} from './server.mjs';

/** Minimal async-iterable request double matching what handleAnalyze reads. */
function makeReq({ method = 'POST', headers = {}, body = '' } = {}) {
  const chunks = Array.isArray(body) ? body : [Buffer.from(body, 'utf8')];
  return {
    method,
    headers,
    socket: { remoteAddress: '203.0.113.7' },
    async *[Symbol.asyncIterator]() {
      for (const c of chunks) yield c;
    },
  };
}

/** Minimal response double capturing status, headers and body. */
function makeRes() {
  return {
    status: null,
    headers: {},
    body: '',
    headersSent: false,
    setHeader(k, v) {
      this.headers[String(k).toLowerCase()] = v;
    },
    writeHead(status, headers = {}) {
      this.status = status;
      this.headersSent = true;
      for (const [k, v] of Object.entries(headers)) this.headers[k.toLowerCase()] = v;
    },
    end(chunk) {
      this.body = chunk ?? '';
    },
  };
}

const okFetch = (model) => async () => ({
  ok: true,
  json: async () => ({
    candidates: [{ content: { parts: [{ text: JSON.stringify(model) }] } }],
  }),
});

const neverLimited = () => false;
const goodModel = {
  headline: 'Flood near school',
  summary: 'Water rising.',
  category: 'Flood & Water',
  urgency: 'critical',
  confidence: 0.91,
  risks: ['drowning risk'],
  needs: ['rescue boat'],
  actionPlan: [{ title: 'Call 112', detail: 'Now', owner: 'Reporter', eta: '2 min' }],
  contactsToCall: ['Fake Rescue — 9999999999'],
};

describe('sanitize — model output whitelist', () => {
  it('drops model-invented phone numbers entirely', () => {
    const out = sanitize(goodModel);
    expect(out.contactsToCall).toBeUndefined();
    expect(JSON.stringify(out)).not.toContain('9999999999');
  });

  it('allowlist-validates category and urgency', () => {
    const out = sanitize({ category: 'Cats & Dogs', urgency: 'whenever' });
    expect(out.category).toBe('General Help');
    expect(out.urgency).toBe('medium');
  });

  it('clamps confidence and defaults non-numbers to 0.5', () => {
    expect(sanitize({ confidence: 7 }).confidence).toBe(1);
    expect(sanitize({ confidence: -3 }).confidence).toBe(0);
    expect(sanitize({ confidence: 'high' }).confidence).toBe(0.5);
    expect(sanitize({ confidence: Number.NaN }).confidence).toBe(0.5);
  });

  it('caps list sizes and step fields', () => {
    const out = sanitize({
      risks: Array.from({ length: 9 }, (_, i) => `risk ${i}`),
      needs: Array.from({ length: 9 }, (_, i) => `need ${i}`),
      actionPlan: Array.from({ length: 9 }, (_, i) => ({
        title: `t${i}`.repeat(50),
        detail: 'd'.repeat(500),
        owner: 42,
        eta: null,
      })),
    });
    expect(out.risks).toHaveLength(4);
    expect(out.needs).toHaveLength(5);
    expect(out.actionPlan).toHaveLength(6);
    expect(out.actionPlan[0].title.length).toBeLessThanOrEqual(120);
    expect(out.actionPlan[0].detail.length).toBeLessThanOrEqual(400);
    expect(out.actionPlan[0].owner).toBe('Reporter');
    expect(out.actionPlan[0].eta).toBe('—');
  });

  it('filters non-string list entries and truncates long strings', () => {
    const out = sanitize({ headline: 'h'.repeat(500), risks: ['ok', 7, null, 'also ok'] });
    expect(out.headline.length).toBe(140);
    expect(out.risks).toEqual(['ok', 'also ok']);
  });
});

describe('parseModelJson', () => {
  it('parses plain JSON', () => {
    expect(parseModelJson('{"a":1}')).toEqual({ a: 1 });
  });

  it('strips markdown fences and surrounding prose', () => {
    expect(parseModelJson('Here you go:\n```json\n{"headline":"x"}\n```\nDone')).toEqual({ headline: 'x' });
  });

  it('throws on garbage with no JSON object', () => {
    expect(() => parseModelJson('no json here')).toThrow();
  });
});

describe('makeRateLimiter', () => {
  it('limits after N hits within the window and recovers after it', () => {
    let now = 1_000_000;
    const limited = makeRateLimiter(2, 60_000, () => now);
    expect(limited('1.2.3.4')).toBe(false);
    expect(limited('1.2.3.4')).toBe(false);
    expect(limited('1.2.3.4')).toBe(true);
    // a different IP has its own budget
    expect(limited('9.9.9.9')).toBe(false);
    // after the window slides past, the first IP is allowed again
    now += 61_000;
    expect(limited('1.2.3.4')).toBe(false);
  });
});

describe('origin handling (no ALLOWED_ORIGINS set in tests)', () => {
  it('allows browser and non-browser requests in dev mode', () => {
    expect(originAllowed({ headers: {} })).toBe(true);
    expect(originAllowed({ headers: { origin: 'http://localhost:5173' } })).toBe(true);
  });

  it('echoes * and Vary: Origin', () => {
    const h = corsHeaders({ headers: { origin: 'http://localhost:5173' } });
    expect(h['Access-Control-Allow-Origin']).toBe('*');
    expect(h.Vary).toBe('Origin');
  });
});

describe('handleAnalyze — request guards', () => {
  it('returns 503 with a safe fallback hint when no key is configured', async () => {
    const res = makeRes();
    await handleAnalyze(makeReq({ body: JSON.stringify({ text: 'help' }) }), res, {
      apiKey: '',
      isRateLimited: neverLimited,
      fetchFn: vi.fn(),
    });
    expect(res.status).toBe(503);
    expect(JSON.parse(res.body).fallback).toBe('demo-engine');
  });

  it('refuses non-POST methods with 405', async () => {
    const res = makeRes();
    await handleAnalyze(makeReq({ method: 'GET' }), res, {
      apiKey: 'test-key',
      isRateLimited: neverLimited,
      fetchFn: vi.fn(),
    });
    expect(res.status).toBe(405);
  });

  it('returns 429 when rate limited', async () => {
    const res = makeRes();
    await handleAnalyze(makeReq({ body: JSON.stringify({ text: 'help' }) }), res, {
      apiKey: 'test-key',
      isRateLimited: () => true,
      fetchFn: vi.fn(),
    });
    expect(res.status).toBe(429);
  });

  it('returns 400 for invalid JSON and for an empty report', async () => {
    const bad = makeRes();
    await handleAnalyze(makeReq({ body: 'not json{' }), bad, {
      apiKey: 'test-key',
      isRateLimited: neverLimited,
      fetchFn: vi.fn(),
    });
    expect(bad.status).toBe(400);

    const empty = makeRes();
    await handleAnalyze(makeReq({ body: JSON.stringify({ text: '   ' }) }), empty, {
      apiKey: 'test-key',
      isRateLimited: neverLimited,
      fetchFn: vi.fn(),
    });
    expect(empty.status).toBe(400);
  });

  it('rejects unsupported image MIME types with 400', async () => {
    const res = makeRes();
    await handleAnalyze(
      makeReq({ body: JSON.stringify({ text: 'help', image: { mimeType: 'image/svg+xml', data: 'PHN2Zz4=' } }) }),
      res,
      { apiKey: 'test-key', isRateLimited: neverLimited, fetchFn: vi.fn() },
    );
    expect(res.status).toBe(400);
    expect(res.body).toMatch(/Unsupported image type/);
  });

  it('enforces the body-size cap while streaming (413)', async () => {
    const res = makeRes();
    const chunks = [Buffer.alloc(MAX_BODY_BYTES + 1, 97)];
    await handleAnalyze(makeReq({ body: chunks }), res, {
      apiKey: 'test-key',
      isRateLimited: neverLimited,
      fetchFn: vi.fn(),
    });
    expect(res.status).toBe(413);
  });

  it('answers OPTIONS preflight with 204 and sets security headers everywhere', async () => {
    const res = makeRes();
    await handleAnalyze(makeReq({ method: 'OPTIONS' }), res, { apiKey: '', isRateLimited: neverLimited });
    expect(res.status).toBe(204);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('handleAnalyze — upstream behaviour', () => {
  const deps = (over = {}) => ({
    apiKey: 'test-key',
    isRateLimited: neverLimited,
    fetchFn: okFetch(goodModel),
    ...over,
  });

  it('returns sanitised analysis + requestId on the happy path', async () => {
    const res = makeRes();
    const fetchFn = vi.fn(okFetch(goodModel));
    await handleAnalyze(makeReq({ body: JSON.stringify({ text: 'Children stuck, water rising' }) }), res, deps({ fetchFn }));
    expect(res.status).toBe(200);
    const payload = JSON.parse(res.body);
    expect(payload.analysis.category).toBe('Flood & Water');
    expect(payload.analysis.contactsToCall).toBeUndefined();
    expect(payload.requestId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    // key goes to the upstream URL server-side only
    const [url, opts] = fetchFn.mock.calls[0];
    expect(url).toContain('generativelanguage.googleapis.com');
    expect(url).toContain('key=test-key');
    expect(opts.body).toContain('Children stuck');
  });

  it('never forwards upstream error details (502, generic body)', async () => {
    const res = makeRes();
    const fetchFn = async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: { message: 'API key SECRET-DETAIL invalid' } }),
      text: async () => 'SECRET-DETAIL',
    });
    await handleAnalyze(makeReq({ body: JSON.stringify({ text: 'help' }) }), res, deps({ fetchFn }));
    expect(res.status).toBe(502);
    expect(res.body).not.toContain('SECRET-DETAIL');
    expect(JSON.parse(res.body).fallback).toBe('demo-engine');
  });

  it('maps network throws and unreadable model output to 502', async () => {
    const thrown = makeRes();
    await handleAnalyze(makeReq({ body: JSON.stringify({ text: 'help' }) }), thrown, deps({
      fetchFn: async () => { throw new Error('socket hang up'); },
    }));
    expect(thrown.status).toBe(502);

    const garbage = makeRes();
    await handleAnalyze(makeReq({ body: JSON.stringify({ text: 'help' }) }), garbage, deps({
      fetchFn: async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'sorry, no json' }] } }] }) }),
    }));
    expect(garbage.status).toBe(502);
  });

  it('attaches a supported image as inline_data', async () => {
    const res = makeRes();
    const fetchFn = vi.fn(okFetch(goodModel));
    await handleAnalyze(
      makeReq({ body: JSON.stringify({ text: 'see photo', image: { mimeType: 'image/png', data: 'aGVsbG8=' } }) }),
      res,
      deps({ fetchFn }),
    );
    expect(res.status).toBe(200);
    expect(fetchFn.mock.calls[0][1].body).toContain('inline_data');
    expect(fetchFn.mock.calls[0][1].body).toContain('image/png');
  });

  it('routes mode:"damage" through the damage prompt + sanitiser', async () => {
    const damageModel = {
      category: 'Flood Damage',
      severity: 'Severe',
      observations: ['Water inside homes'],
      hazards: ['Live wires'],
      affectedInfrastructure: ['Homes'],
      recommendedNextSteps: ['Evacuate'],
      confidence: 0.82,
      severityRationale: 'Deep water in homes',
      limitations: 'Photo only',
    };
    const res = makeRes();
    const fetchFn = vi.fn(okFetch(damageModel));
    await handleAnalyze(
      makeReq({ body: JSON.stringify({ mode: 'damage', text: 'houses flooded', image: { mimeType: 'image/png', data: 'aGVsbG8=' } }) }),
      res,
      deps({ fetchFn }),
    );
    expect(res.status).toBe(200);
    const payload = JSON.parse(res.body);
    expect(payload.assessment.category).toBe('Flood Damage');
    expect(payload.assessment.severity).toBe('Severe');
    expect(payload.analysis).toBeUndefined();
    expect(fetchFn.mock.calls[0][1].body).toContain('damage-assessment');
  });

  it('requires a photo for damage mode', async () => {
    const res = makeRes();
    await handleAnalyze(
      makeReq({ body: JSON.stringify({ mode: 'damage', text: 'no photo' }) }),
      res,
      deps(),
    );
    expect(res.status).toBe(400);
  });
});

describe('sanitizeDamage', () => {
  it('allowlist-validates category/severity and clamps confidence', () => {
    const out = sanitizeDamage({ category: 'Bogus', severity: 'Mega', confidence: 9 });
    expect(out.category).toBe('Other Visible Damage');
    expect(out.severity).toBe('Unable to Determine');
    expect(out.confidence).toBe(1);
    expect(sanitizeDamage({ confidence: 'x' }).confidence).toBe(0.4);
  });

  it('buildDamagePrompt forbids structural-integrity claims', () => {
    expect(buildDamagePrompt('test')).toContain('NEVER claim precise structural integrity');
  });
});

describe('handleSync — offline ingestion', () => {
  const syncReport = {
    id: 'NXR-SYNC1',
    createdAt: '2026-12-13T09:00:00.000Z',
    source: 'demo-engine',
    originalText: 'Offline report text',
    headline: 'Offline report',
    summary: 'Queued offline',
    category: 'General Help',
    urgency: 'medium',
    confidence: 0.6,
    risks: [],
    needs: [],
    contactsToCall: ['Fake — 999'],
  };

  it('accepts a valid report and is idempotent on retry', async () => {
    const body = JSON.stringify({ clientId: 'NXR-SYNC1', report: syncReport });
    const first = makeRes();
    await handleSync(makeReq({ body }), first, { isRateLimited: neverLimited });
    expect(first.status).toBe(200);
    expect(JSON.parse(first.body).duplicate).toBe(false);

    const second = makeRes();
    await handleSync(makeReq({ body }), second, { isRateLimited: neverLimited });
    expect(second.status).toBe(200);
    expect(JSON.parse(second.body).duplicate).toBe(true);
  });

  it('rejects mismatched clientId, missing report, and rate limits', async () => {
    const mismatch = makeRes();
    await handleSync(makeReq({ body: JSON.stringify({ clientId: 'OTHER', report: syncReport }) }), mismatch, { isRateLimited: neverLimited });
    expect(mismatch.status).toBe(400);

    const limited = makeRes();
    await handleSync(makeReq({ body: JSON.stringify({ clientId: 'NXR-SYNC1', report: syncReport }) }), limited, { isRateLimited: () => true });
    expect(limited.status).toBe(429);
  });

  it('sanitizeSyncReport drops model contacts and validates the id', () => {
    expect(sanitizeSyncReport(null)).toBeNull();
    expect(sanitizeSyncReport({})).toBeNull();
    const out = sanitizeSyncReport({ ...syncReport, geo: { lat: 28.6, lng: 77.2 } });
    expect(out.contactsToCall).toBeUndefined();
    expect(out.geo).toEqual({ lat: 28.6, lng: 77.2 });
  });
});
