import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

/**
 * Nexora Gemini proxy — keeps GEMINI_API_KEY on the server.
 *
 * Run locally:  npm run dev:proxy     (port 8787)
 * Or deploy as a serverless function: see api/gemini.mjs (Vercel).
 * The key is read ONLY from the server environment — never from a VITE_*
 * variable, and never from the request body.
 */

const KEY = (process.env.GEMINI_API_KEY || '').trim();
const MODEL = (process.env.GEMINI_MODEL || 'gemini-2.0-flash').trim() || 'gemini-2.0-flash';
const PORT = Number(process.env.PORT || 8787);

export const MAX_BODY_BYTES = 10 * 1024 * 1024; // ~8 MB image as base64 + headroom
export const RATE_LIMIT = 30; // requests per IP per minute
export const RATE_WINDOW_MS = 60_000;
export const MIME_ALLOWLIST = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

/** Allowed browser origins. `*` in dev only when ALLOWED_ORIGINS is unset. */
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

/**
 * Cross-origin requests are refused unless the Origin is allowlisted.
 * Non-browser clients (no Origin) are allowed — the rate limit, body caps
 * and the surface above are the abuse controls there.
 */
export function originAllowed(req) {
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || !origin) return true;
  if (ALLOWED_ORIGINS.length === 0) return true; // dev convenience, documented
  return ALLOWED_ORIGINS.includes(origin);
}

export function corsHeaders(req) {
  const origin = req.headers.origin;
  return {
    'Access-Control-Allow-Origin':
      ALLOWED_ORIGINS.length && typeof origin === 'string' && ALLOWED_ORIGINS.includes(origin)
        ? origin
        : '*',
    Vary: 'Origin',
  };
}

export function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'no-store');
}

/** In-memory sliding-window rate limiter, keyed by IP. Exported for tests. */
export function makeRateLimiter(limit = RATE_LIMIT, windowMs = RATE_WINDOW_MS, now = () => Date.now()) {
  const hits = new Map();
  const prune = () => {
    const cutoff = now() - windowMs;
    for (const [ip, list] of hits) {
      const kept = list.filter((t) => t > cutoff);
      if (kept.length) hits.set(ip, kept);
      else hits.delete(ip);
    }
  };
  return function isRateLimited(ip) {
    prune();
    const at = now();
    const list = hits.get(ip) || [];
    list.push(at);
    hits.set(ip, list);
    return list.length > limit;
  };
}

export function isRateLimitedFactory() {
  return makeRateLimiter();
}

function send(res, status, body, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...extraHeaders });
  res.end(JSON.stringify(body));
}

export function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

const safeError = (message) => ({ error: message, fallback: 'demo-engine' });

export async function handleAnalyze(req, res, deps = {}) {
  const rateLimited = deps.isRateLimited || defaultLimiter;
  const fetchFn = deps.fetchFn || fetch;
  const apiKey = deps.apiKey ?? KEY;
  const cors = corsHeaders(req);

  securityHeaders(res);
  for (const [k, v] of Object.entries(cors)) res.setHeader(k, v);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
    return res.end();
  }
  if (req.method !== 'POST') return send(res, 405, safeError('Method not allowed'));
  if (!originAllowed(req)) return send(res, 403, safeError('Origin not allowed.'));
  if (!apiKey) return send(res, 503, safeError('Gemini is not configured on the server. The app is using the local demo engine.'));

  const ip = clientIp(req);
  if (rateLimited(ip)) return send(res, 429, safeError('Too many requests — please wait a minute.'));

  // Read the body with a hard cap enforced DURING streaming.
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return send(res, 413, safeError('Request too large (max ~8 MB image).'));
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    return send(res, 400, safeError('Invalid JSON body.'));
  }

  const text = typeof body.text === 'string' ? body.text.slice(0, 4000) : '';
  const image = body.image && typeof body.image === 'object' ? body.image : null;
  if (!text.trim() && !image) return send(res, 400, safeError('Empty report — send text and/or an image.'));

  const isDamage = body.mode === 'damage';
  if (isDamage && !image) return send(res, 400, safeError('Damage assessment needs a photo.'));
  const parts = [{ text: isDamage ? buildDamagePrompt(text) : buildPrompt(text) }];
  if (image) {
    const mimeType = MIME_ALLOWLIST.has(image.mimeType) ? image.mimeType : null;
    if (!mimeType) return send(res, 400, safeError('Unsupported image type. Use JPG, PNG, WebP or GIF.'));
    const data = typeof image.data === 'string' ? image.data : '';
    if (!data) return send(res, 400, safeError('Image data missing.'));
    parts.push({ inline_data: { mime_type: mimeType, data } });
  }

  let upstream;
  try {
    upstream = await fetchFn(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );
  } catch {
    return send(res, 502, safeError('Could not reach the analysis service. The app will fall back to the local demo engine.'));
  }

  if (!upstream.ok) {
    // Never forward upstream body/headers — they can contain quota/key details.
    return send(res, 502, safeError('Analysis service error. The app will fall back to the local demo engine.'));
  }

  let parsed;
  try {
    const payload = await upstream.json();
    const raw = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    parsed = parseModelJson(raw);
  } catch {
    return send(res, 502, safeError('Model returned unreadable output. The app will fall back to the local demo engine.'));
  }

  if (isDamage) {
    return send(res, 200, { assessment: sanitizeDamage(parsed), requestId: randomUUID() });
  }
  return send(res, 200, { analysis: sanitize(parsed), requestId: randomUUID() });
}

const defaultLimiter = makeRateLimiter();

export function parseModelJson(raw) {
  const fenced = String(raw).replace(/```json|```/g, '').trim();
  const start = fenced.indexOf('{');
  const end = fenced.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON object in model response');
  return JSON.parse(fenced.slice(start, end + 1));
}

const CATEGORIES = new Set([
  'Flood & Water', 'Fire & Safety', 'Medical Emergency', 'Missing Person',
  'Infrastructure Damage', 'Food & Shelter', 'Community Safety', 'General Help',
]);
const URGENCIES = new Set(['critical', 'high', 'medium', 'low']);

/** Whitelist-validate model output. Phone numbers from the model are dropped here. */
export function sanitize(p) {
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);
  const strList = (v, maxItems, maxLen) =>
    Array.isArray(v) ? v.filter((x) => typeof x === 'string').map((x) => x.slice(0, maxLen)).slice(0, maxItems) : [];
  const steps = Array.isArray(p.actionPlan)
    ? p.actionPlan.slice(0, 6).map((s) => ({
        title: str(s?.title, 120) || 'Step',
        detail: str(s?.detail, 400) || '',
        owner: str(s?.owner, 60) || 'Reporter',
        eta: str(s?.eta, 40) || '—',
      }))
    : [];
  return {
    headline: str(p.headline, 140) || 'Report analysed',
    summary: str(p.summary, 1200) || '',
    category: CATEGORIES.has(p.category) ? p.category : 'General Help',
    urgency: URGENCIES.has(p.urgency) ? p.urgency : 'medium',
    confidence:
      typeof p.confidence === 'number' && Number.isFinite(p.confidence)
        ? Math.min(1, Math.max(0, p.confidence))
        : 0.5,
    risks: strList(p.risks, 4, 200),
    needs: strList(p.needs, 5, 200),
    actionPlan: steps,
    imageDescription: str(p.imageDescription, 600),
    locationHint: str(p.locationHint, 200),
    // NOTE: contactsToCall from the model is intentionally discarded.
    // The client rebuilds call lists from the verified directory only.
  };
}

export function buildPrompt(text) {
  return `You are Nexora, a disaster-help triage assistant for India.
Analyse the user's messy real-world report (text and/or image) in Hindi, English or mixed language.
Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "headline": "one short line, max 90 chars",
  "summary": "3-4 sentences: what is happening, who is affected, what is needed now. State uncertainty honestly; never invent facts, names, numbers or locations not in the report.",
  "category": one of ["Flood & Water","Fire & Safety","Medical Emergency","Missing Person","Infrastructure Damage","Food & Shelter","Community Safety","General Help"],
  "urgency": one of ["critical","high","medium","low"],
  "confidence": number 0..1,
  "risks": ["max 4 short risk strings"],
  "needs": ["max 5 short need strings"],
  "actionPlan": [{"title":"...","detail":"...","owner":"...","eta":"..."}]  // 4-6 practical steps, first step is always calling the right emergency number
  "imageDescription": "what the image shows, or null",
  "locationHint": "landmark/area mentioned, or null"
}
Rules: life-safety first. If children/elderly are trapped or water/fire is active, urgency must be "critical". Write in the user's language when Hindi/Hinglish, otherwise simple English. Never include phone numbers.

USER REPORT:
${text || '(image only — describe what you see and triage it)'}`;
}

export function buildDamagePrompt(text) {
  return `You are Nexora's damage-assessment assistant. Analyse the disaster photograph (and the reporter's note) and estimate ONLY visible physical damage.
Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "category": one of ["Structural Damage","Flood Damage","Fire Damage","Road Damage","Infrastructure Damage","Agricultural Damage","Vehicle Damage","Other Visible Damage"],
  "severity": one of ["Minor","Moderate","Severe","Critical","Unable to Determine"],
  "observations": ["max 5 short strings describing only what is visibly damaged"],
  "hazards": ["max 4 safety hazards visible or directly implied"],
  "affectedInfrastructure": ["e.g. houses, road, bridge, power lines — only what you can see"],
  "recommendedNextSteps": ["max 4 practical next steps"],
  "confidence": number 0..1 (lower it when the photo is blurry, dark or ambiguous),
  "severityRationale": "one sentence explaining why this severity",
  "limitations": "one sentence: what cannot be determined from this photo"
}
Rules: NEVER claim precise structural integrity from an ordinary photo. If the image quality or content does not allow a judgement, use "Unable to Determine" and say so in limitations. Never invent locations, building names, numbers or causes. Never include phone numbers.

REPORTER NOTE:
${text || '(no note — judge from the photograph only)'}`;
}

const DAMAGE_CATEGORIES = new Set([
  'Structural Damage', 'Flood Damage', 'Fire Damage', 'Road Damage',
  'Infrastructure Damage', 'Agricultural Damage', 'Vehicle Damage', 'Other Visible Damage',
]);
const DAMAGE_SEVERITIES = new Set(['Minor', 'Moderate', 'Severe', 'Critical', 'Unable to Determine']);

/** Whitelist-validate damage-assessment model output. */
export function sanitizeDamage(p) {
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);
  const strList = (v, maxItems, maxLen) =>
    (Array.isArray(v) ? v.filter((x) => typeof x === 'string').map((x) => x.slice(0, maxLen)).slice(0, maxItems) : []);
  return {
    category: DAMAGE_CATEGORIES.has(p.category) ? p.category : 'Other Visible Damage',
    severity: DAMAGE_SEVERITIES.has(p.severity) ? p.severity : 'Unable to Determine',
    observations: strList(p.observations, 5, 300),
    hazards: strList(p.hazards, 4, 300),
    affectedInfrastructure: strList(p.affectedInfrastructure, 6, 200),
    recommendedNextSteps: strList(p.recommendedNextSteps, 4, 300),
    confidence:
      typeof p.confidence === 'number' && Number.isFinite(p.confidence)
        ? Math.min(1, Math.max(0.05, p.confidence))
        : 0.4,
    severityRationale: str(p.severityRationale, 600) || 'Severity estimated from visible damage in the photograph only.',
    limitations: str(p.limitations, 600) || 'Preliminary visual estimate only — requires on-site verification by qualified personnel.',
  };
}

/* ---------------- offline sync ingestion ---------------- */

/**
 * POST /api/sync — accepts queued offline reports (clientId idempotent).
 * Validates the same way as the analyse endpoint; the server keeps an
 * in-memory idempotency set + count (per-instance). Persistence beyond
 * this process is the deployer's database — see README. The client keeps
 * its own copy until the server confirms, so nothing is lost here.
 */
const syncedClientIds = new Set();

export function sanitizeSyncReport(r) {
  if (!r || typeof r !== 'object') return null;
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const id = str(r.id, 40);
  if (!id) return null;
  const strList = (v, maxItems, maxLen) =>
    (Array.isArray(v) ? v.filter((x) => typeof x === 'string').map((x) => x.slice(0, maxLen)).slice(0, maxItems) : []);
  const geo = r.geo && typeof r.geo === 'object' && Number.isFinite(Number(r.geo.lat)) && Number.isFinite(Number(r.geo.lng))
    ? { lat: Number(r.geo.lat), lng: Number(r.geo.lng) }
    : undefined;
  return {
    id,
    createdAt: str(r.createdAt, 40) || new Date().toISOString(),
    source: r.source === 'gemini' ? 'gemini' : 'demo-engine',
    originalText: str(r.originalText, 2000),
    headline: str(r.headline, 140),
    summary: str(r.summary, 1200),
    category: CATEGORIES.has(r.category) ? r.category : 'General Help',
    urgency: URGENCIES.has(r.urgency) ? r.urgency : 'medium',
    confidence: typeof r.confidence === 'number' ? Math.min(1, Math.max(0, r.confidence)) : 0.5,
    risks: strList(r.risks, 6, 200),
    needs: strList(r.needs, 6, 200),
    // NOTE: contactsToCall rebuilt client-side from verified directory only; dropped here too.
    geo,
    incidentId: str(r.incidentId, 40) || undefined,
  };
}

export async function handleSync(req, res, deps = {}) {
  const rateLimited = deps.isRateLimited || defaultLimiter;
  const cors = corsHeaders(req);
  securityHeaders(res);
  for (const [k, v] of Object.entries(cors)) res.setHeader(k, v);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
    return res.end();
  }
  if (req.method !== 'POST') return send(res, 405, safeError('Method not allowed'));
  if (!originAllowed(req)) return send(res, 403, safeError('Origin not allowed.'));

  const ip = clientIp(req);
  if (rateLimited(ip)) return send(res, 429, safeError('Too many requests — please wait a minute.'));

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return send(res, 413, safeError('Request too large.'));
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    return send(res, 400, safeError('Invalid JSON body.'));
  }

  const clientId = typeof body.clientId === 'string' ? body.clientId.slice(0, 40) : '';
  const report = sanitizeSyncReport(body.report);
  if (!clientId || !report) return send(res, 400, safeError('Missing clientId or report.'));
  if (clientId !== report.id) return send(res, 400, safeError('clientId must match the report id.'));

  const duplicate = syncedClientIds.has(clientId);
  if (!duplicate) syncedClientIds.add(clientId);
  return send(res, 200, { ok: true, clientId, duplicate, syncedCount: syncedClientIds.size });
}

const isMainModule = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  const server = createServer((req, res) => {
    if (req.url === '/api/health') {
      securityHeaders(res);
      for (const [k, v] of Object.entries(corsHeaders(req))) res.setHeader(k, v);
      return send(res, 200, { ok: true, geminiConfigured: Boolean(KEY), model: MODEL });
    }
    if (req.url === '/api/gemini' || req.url === '/api/damage') {
      handleAnalyze(req, res).catch(() => {
        if (!res.headersSent) {
          securityHeaders(res);
          send(res, 500, safeError('Proxy error. The app will fall back to the local demo engine.'));
        }
      });
      return;
    }
    if (req.url === '/api/sync') {
      handleSync(req, res).catch(() => {
        if (!res.headersSent) {
          securityHeaders(res);
          send(res, 500, safeError('Sync error. Reports stay queued on the device.'));
        }
      });
      return;
    }
    securityHeaders(res);
    return send(res, 404, { error: 'Not found. POST /api/gemini, /api/damage or /api/sync; GET /api/health.' });
  });
  server.listen(PORT, () => {
    console.log(`Nexora Gemini proxy on http://localhost:${PORT}  (key ${KEY ? 'configured' : 'MISSING — set GEMINI_API_KEY'})`);
  });
}
