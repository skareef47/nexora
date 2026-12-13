import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

/**
 * Nexora Gemini proxy — keeps GEMINI_API_KEY on the server.
 *
 * Run locally:  npm run dev:proxy     (port 8787)
 * Or deploy as a serverless function: see api/gemini.mjs (Vercel) and
 * DEPLOYMENT in README.md. Never expose the key in a VITE_* variable.
 */

const KEY = (process.env.GEMINI_API_KEY || '').trim();
const MODEL = (process.env.GEMINI_MODEL || 'gemini-2.0-flash').trim() || 'gemini-2.0-flash';
const PORT = Number(process.env.PORT || 8787);

const MAX_BODY_BYTES = 10 * 1024 * 1024; // ~8 MB image as base64 + headroom
const RATE_LIMIT = 30; // requests per IP per minute
const hits = new Map();

const MIME_ALLOWLIST = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function isRateLimited(ip) {
  const now = Date.now();
  const windowStart = now - 60_000;
  const list = (hits.get(ip) || []).filter((t) => t > windowStart);
  list.push(now);
  hits.set(ip, list);
  return list.length > RATE_LIMIT;
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

export async function handleAnalyze(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
    return res.end();
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!KEY) return send(res, 503, { error: 'Gemini key not configured on server (set GEMINI_API_KEY).' });

  const ip = clientIp(req);
  if (isRateLimited(ip)) return send(res, 429, { error: 'Too many requests — please wait a minute.' });

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return send(res, 413, { error: 'Request too large (max ~8 MB image).' });
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    return send(res, 400, { error: 'Invalid JSON body.' });
  }

  const text = typeof body.text === 'string' ? body.text.slice(0, 4000) : '';
  const image = body.image && typeof body.image === 'object' ? body.image : null;
  if (!text.trim() && !image) return send(res, 400, { error: 'Empty report — send text and/or an image.' });

  const parts = [{ text: buildPrompt(text) }];
  if (image) {
    const mimeType = MIME_ALLOWLIST.has(image.mimeType) ? image.mimeType : 'image/jpeg';
    const data = typeof image.data === 'string' ? image.data : '';
    if (!data) return send(res, 400, { error: 'Image data missing.' });
    parts.push({ inline_data: { mime_type: mimeType, data } });
  }

  const upstream = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(KEY)}`,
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

  if (!upstream.ok) {
    // Never forward upstream body/headers — they can contain quota/key details.
    return send(res, 502, { error: `Gemini API error (${upstream.status}). The app will fall back to the local demo engine.` });
  }

  const payload = await upstream.json();
  const raw =
    payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';

  let parsed;
  try {
    parsed = parseModelJson(raw);
  } catch {
    return send(res, 502, { error: 'Model returned unreadable output. The app will fall back to the local demo engine.' });
  }

  return send(res, 200, { analysis: sanitize(parsed), requestId: randomUUID() });
}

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

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`) {
  const server = createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.url === '/api/health') return send(res, 200, { ok: true, geminiConfigured: Boolean(KEY), model: MODEL });
    if (req.url === '/api/gemini') {
      handleAnalyze(req, res).catch(() => send(res, 500, { error: 'Proxy error. The app will fall back to the local demo engine.' }));
      return;
    }
    return send(res, 404, { error: 'Not found. POST /api/gemini or GET /api/health.' });
  });
  server.listen(PORT, () => {
    console.log(`Nexora Gemini proxy on http://localhost:${PORT}  (key ${KEY ? 'configured' : 'MISSING — set GEMINI_API_KEY'})`);
  });
}
