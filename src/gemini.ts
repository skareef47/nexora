import type { Analysis, Category, Urgency } from './types';
import { CATEGORIES as CATEGORY_LIST, URGENCIES as URGENCY_LIST } from './types';
import { analyzeLocally } from './demoEngine';
import { matchResources } from './resources';

/**
 * Gemini client — PROXY ONLY.
 *
 * The API key lives exclusively on the server (api/server.mjs locally,
 * api/gemini.mjs on Vercel). This module contains no key, no direct
 * Gemini URL and no legacy browser-key path: the browser POSTs the report
 * to VITE_GEMINI_PROXY_URL — same-origin `/api/gemini` in production, and
 * in dev Vite forwards `/api/gemini` to the proxy on :8787 (vite.config.ts),
 * which keeps the strict CSP satisfied.
 *
 * No proxy configured / any failure → local engine. Model-returned phone
 * numbers are never dialled: call lists are always rebuilt from the
 * verified directory.
 */

const PROXY_URL = (import.meta.env.VITE_GEMINI_PROXY_URL as string | undefined)?.trim() || '';

export const geminiLive = Boolean(PROXY_URL);
/** Kept as a compatibility alias; "live" now means "proxy configured". */
export const hasGeminiKey = geminiLive;

const CATEGORIES: readonly Category[] = CATEGORY_LIST;
const URGENCIES: readonly Urgency[] = URGENCY_LIST;

/** Validate + normalise whatever the proxy/model returns. Exported for tests. */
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
            title: String(s?.title ?? 'Step'),
            detail: String(s?.detail ?? ''),
            owner: String(s?.owner ?? 'Reporter'),
            eta: String(s?.eta ?? '—'),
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
  if (!payload.analysis || typeof payload.analysis !== 'object') throw new Error('Proxy returned no analysis');
  return payload.analysis;
}

export async function analyzeReport(text: string, imageBase64?: { data: string; mimeType: string } | null): Promise<Analysis> {
  if (!geminiLive) {
    // Brief pause so the "analysing" state is visible; keeps UX honest and calm.
    await new Promise((r) => setTimeout(r, 900));
    return analyzeLocally(text, imageBase64 ? 'Photo received — it could not be read automatically here, so this plan is based on your text. Add a short description of what the photo shows for a sharper triage.' : undefined);
  }

  try {
    const parsed = await callViaProxy(text, imageBase64);
    return normalizeModelAnalysis(parsed, text, analyzeLocally(text));
  } catch {
    return analyzeLocally(text, imageBase64 ? 'Photo received — the live service could not be reached, so this plan is based on your text. Add a short description of what the photo shows for a sharper triage.' : undefined);
  }
}
