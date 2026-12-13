import type { Analysis, Category, Urgency } from './types';
import { analyzeLocally } from './demoEngine';
import { matchResources } from './resources';

/**
 * Gemini client. The API key lives SERVER-SIDE behind a proxy
 * (api/server.mjs locally, api/gemini.mjs on Vercel) — it is never bundled
 * into the browser. The client POSTs the report to VITE_GEMINI_PROXY_URL
 * (dev default: http://localhost:8787/api/gemini).
 *
 * Legacy fallback: if VITE_GEMINI_API_KEY is still set in .env.local, the
 * client calls Gemini directly (old behaviour) so existing setups keep
 * working. Remove that variable to get the secure proxy path.
 *
 * No key / no proxy / any failure → local demo engine, labelled
 * source='demo-engine'. Model-returned phone numbers are never dialled:
 * call lists are rebuilt from the verified directory.
 */

const PROXY_URL = (import.meta.env.VITE_GEMINI_PROXY_URL as string | undefined)?.trim() || '';
const DIRECT_KEY = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
const MODEL = (import.meta.env.VITE_GEMINI_MODEL as string | undefined)?.trim() || 'gemini-2.0-flash';

export const hasGeminiKey = Boolean(PROXY_URL || DIRECT_KEY);
export const geminiLive = hasGeminiKey;

const SYSTEM = `You are Nexora, a disaster-help triage assistant for India.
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
Rules: life-safety first. If children/elderly are trapped or water/fire is active, urgency must be "critical". Write in the user's language when Hindi/Hinglish, otherwise simple English. Never include phone numbers.`;

function cleanJson(raw: string): unknown {
  const fenced = raw.replace(/```json|```/g, '').trim();
  const start = fenced.indexOf('{');
  const end = fenced.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON object in model response');
  return JSON.parse(fenced.slice(start, end + 1));
}

const CATEGORIES: Category[] = ['Flood & Water', 'Fire & Safety', 'Medical Emergency', 'Missing Person', 'Infrastructure Damage', 'Food & Shelter', 'Community Safety', 'General Help'];
const URGENCIES: Urgency[] = ['critical', 'high', 'medium', 'low'];

/** Validate + normalise whatever the model (or proxy) returns. Exported for tests. */
export function normalizeModelAnalysis(parsed: Record<string, unknown>, text: string, fallback: Analysis): Analysis {
  const category = (CATEGORIES.includes(parsed.category as Category) ? parsed.category : 'General Help') as Category;
  const urgency = (URGENCIES.includes(parsed.urgency as Urgency) ? parsed.urgency : 'medium') as Urgency;
  // Call list is ALWAYS rebuilt from the verified directory — model numbers are ignored.
  const resources = matchResources(category);

  const toStrArray = (v: unknown, fb: string[]) =>
    Array.isArray(v) && v.length ? v.map(String).slice(0, 6) : fb;

  return {
    id: `NXR-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    source: 'gemini',
    originalText: text,
    language: fallback.language,
    headline: String(parsed.headline ?? fallback.headline).slice(0, 140),
    summary: String(parsed.summary ?? fallback.summary),
    category,
    urgency,
    confidence: typeof parsed.confidence === 'number' ? Math.min(1, Math.max(0, parsed.confidence)) : fallback.confidence,
    risks: toStrArray(parsed.risks, fallback.risks),
    needs: toStrArray(parsed.needs, fallback.needs),
    actionPlan:
      Array.isArray(parsed.actionPlan) && parsed.actionPlan.length
        ? (parsed.actionPlan as Record<string, unknown>[]).slice(0, 6).map((s) => ({
            title: String(s.title ?? 'Step'),
            detail: String(s.detail ?? ''),
            owner: String(s.owner ?? 'Reporter'),
            eta: String(s.eta ?? '—'),
          }))
        : fallback.actionPlan,
    contactsToCall: resources.map((r) => `${r.name} — ${r.phone}`),
    imageDescription: typeof parsed.imageDescription === 'string' ? parsed.imageDescription : undefined,
    locationHint: typeof parsed.locationHint === 'string' ? parsed.locationHint : fallback.locationHint,
  };
}

async function callViaProxy(text: string, imageBase64?: { data: string; mimeType: string } | null): Promise<Record<string, unknown>> {
  const res = await fetch(PROXY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, image: imageBase64 ?? undefined }),
    signal: AbortSignal.timeout(35_000),
  });
  if (!res.ok) throw new Error(`Proxy ${res.status}`);
  const payload = (await res.json()) as { analysis?: Record<string, unknown> };
  if (!payload.analysis) throw new Error('Proxy returned no analysis');
  return payload.analysis;
}

async function callDirect(text: string, imageBase64?: { data: string; mimeType: string } | null): Promise<Record<string, unknown>> {
  const parts: unknown[] = [{ text: `${SYSTEM}\n\nUSER REPORT:\n${text || '(image only — describe what you see and triage it)'}` }];
  if (imageBase64) {
    parts.push({ inline_data: { mime_type: imageBase64.mimeType, data: imageBase64.data } });
  }
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(DIRECT_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
      }),
      signal: AbortSignal.timeout(35_000),
    },
  );
  if (!res.ok) throw new Error(`Gemini API ${res.status}`);
  const payload = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const raw = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  return cleanJson(raw) as Record<string, unknown>;
}

export async function analyzeReport(text: string, imageBase64?: { data: string; mimeType: string } | null): Promise<Analysis> {
  if (!hasGeminiKey) {
    // Brief pause so the "analysing" state is visible; keeps UX honest and calm.
    await new Promise((r) => setTimeout(r, 900));
    return analyzeLocally(text, 'Image received — demo engine cannot see images; add a Gemini key for vision analysis.');
  }

  try {
    const parsed = PROXY_URL ? await callViaProxy(text, imageBase64) : await callDirect(text, imageBase64);
    return normalizeModelAnalysis(parsed, text, analyzeLocally(text));
  } catch {
    return analyzeLocally(text, imageBase64 ? 'Image received — Gemini call failed, demo engine used for text.' : undefined);
  }
}
