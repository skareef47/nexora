import type { Analysis } from './types';
import { matchResources } from './resources';
import { GENERIC_PROFILE, HEADLINES, SIGNALS, urgencyFor, type SignalProfile } from './engineData';

/**
 * Local rule-based engine used when no Gemini proxy is configured.
 * Logic lives here; the keyword profiles and copy live in engineData.ts.
 */

export function detectLanguage(text: string): Analysis['language'] {
  const hasDevanagari = /[ऀ-ॿ]/.test(text);
  const hasLatin = /[a-zA-Z]/.test(text);
  if (hasDevanagari && hasLatin) return 'mixed';
  if (hasDevanagari) return 'hi';
  return 'en';
}

function bestProfile(haystack: string): { profile: SignalProfile; score: number } {
  let best: SignalProfile = GENERIC_PROFILE;
  let bestScore = 0;
  for (const profile of SIGNALS) {
    const score = profile.words.reduce((acc, w) => acc + (haystack.includes(w) ? 1 : 0), 0);
    if (score > bestScore) {
      best = profile;
      bestScore = score;
    }
  }
  return { profile: best, score: bestScore };
}

export function analyzeLocally(rawText: string, imageDescription?: string): Analysis {
  const text = rawText.trim();
  const haystack = ` ${text.toLowerCase()} ${imageDescription?.toLowerCase() ?? ''} `;
  const { profile, score } = bestProfile(haystack);
  const resources = matchResources(profile.category, profile.needs);
  const hasImage = Boolean(imageDescription?.trim());

  return {
    id: `NXR-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    source: 'demo-engine',
    originalText: text,
    language: detectLanguage(text),
    headline: HEADLINES[profile.category],
    summary: `Local analysis. Category: ${profile.category}. Key risks: ${profile.risks[0]} Immediate needs identified: ${profile.needs.join('; ')}. First contacts: ${resources.slice(0, 3).map((r) => `${r.name} ${r.phone}`).join(', ')}. Verify details with local authorities before acting.`,
    category: profile.category,
    urgency: hasImage && score === 0 ? 'high' : urgencyFor(profile.category, score),
    confidence: score === 0 ? 0.52 : Math.min(0.62 + score * 0.09, 0.94),
    risks: hasImage && score === 0
      ? [`Photo received, but the scene could not be read automatically — describe what is happening and confirm who is at risk.`, ...profile.risks]
      : profile.risks,
    needs: profile.needs,
    actionPlan: profile.steps,
    contactsToCall: resources.map((r) => `${r.name} — ${r.phone}`),
    imageDescription,
    locationHint: extractLocation(text),
  };
}

function extractLocation(text: string): string | undefined {
  const landmark = text.match(/(near|beside|opposite|behind|at)\s+(the\s+)?([A-Za-z][A-Za-z ]{2,30})/i);
  if (landmark) return landmark[0].trim();
  const pin = text.match(/\b(\d{6})\b/);
  if (pin) return `PIN ${pin[1]}`;
  return undefined;
}

/** Parse "lat, lng" coordinates embedded in free text (GPS label / maps link). */
export function extractCoordinates(text: string): { lat: number; lng: number } | null {
  const m = text.match(/(-?\d{1,2}\.\d{3,})\s*[, ]\s*(-?\d{2,3}\.\d{3,})/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}
