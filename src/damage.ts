/**
 * AI damage assessment — client + offline fallback.
 *
 * Real path: same hardened Gemini proxy (`/api/gemini`) with `mode:"damage"`,
 * adding a dedicated prompt + sanitiser server-side (api/server.mjs).
 * Offline/no-proxy path: a transparent text-heuristic estimator over the
 * reporter's own description, honestly labelled `source:'local-estimate'`
 * with low confidence — never presented as Gemini or verified fact.
 * Every result is framed preliminary until qualified personnel confirm.
 */

export type DamageSeverity = 'Minor' | 'Moderate' | 'Severe' | 'Critical' | 'Unable to Determine';

export type DamageCategory =
  | 'Structural Damage'
  | 'Flood Damage'
  | 'Fire Damage'
  | 'Road Damage'
  | 'Infrastructure Damage'
  | 'Agricultural Damage'
  | 'Vehicle Damage'
  | 'Other Visible Damage';

export const DAMAGE_SEVERITIES: readonly DamageSeverity[] = ['Minor', 'Moderate', 'Severe', 'Critical', 'Unable to Determine'];
export const DAMAGE_CATEGORIES: readonly DamageCategory[] = [
  'Structural Damage', 'Flood Damage', 'Fire Damage', 'Road Damage',
  'Infrastructure Damage', 'Agricultural Damage', 'Vehicle Damage', 'Other Visible Damage',
];

export interface DamageAssessment {
  id: string;
  createdAt: string;
  source: 'gemini' | 'local-estimate';
  category: DamageCategory;
  severity: DamageSeverity;
  observations: string[];
  hazards: string[];
  affectedInfrastructure: string[];
  recommendedNextSteps: string[];
  confidence: number;
  limitations: string;
  /** Why the model/estimator chose this severity (shown to the reader). */
  severityRationale: string;
  /** Reporter-supplied context text. */
  note: string;
  /** Data-URL preview of the uploaded photo (kept for the report view). */
  imageUrl?: string;
  imageName?: string;
  /** Optional link back to a saved report. */
  reportId?: string;
  /** Whether a qualified person has confirmed — starts false, always. */
  verifiedByPersonnel: boolean;
}

const PROXY_URL = (import.meta.env.VITE_GEMINI_PROXY_URL as string | undefined)?.trim() || '';
export const damageLive = Boolean(PROXY_URL);

const SEVERITY_WORDS: Record<DamageSeverity, string[]> = {
  Critical: ['collapsed', 'destroyed', 'razed', 'crushed', 'trapped', 'landslide', 'washed away', 'completely'],
  Severe: ['severe', 'major', 'heavy damage', 'partially collapsed', 'unusable', 'breached', 'broken bridge', 'caved in'],
  Moderate: ['damaged', 'cracked', 'leaking', 'blocked', 'flooded', 'submerged', 'burnt', 'torn'],
  Minor: ['minor', 'small', ' scratches', 'scuffed', 'surface', 'light damage'],
  'Unable to Determine': [],
};

const CATEGORY_HINTS: { category: DamageCategory; words: string[] }[] = [
  { category: 'Flood Damage', words: ['flood', 'water', 'submerged', 'inundated', 'बाढ़', 'पानी'] },
  { category: 'Fire Damage', words: ['fire', 'burn', 'charred', 'smoke', 'आग', 'जला'] },
  { category: 'Road Damage', words: ['road', 'highway', 'bridge', 'pothole', 'crest', 'सड़क', 'पुल'] },
  { category: 'Agricultural Damage', words: ['crop', 'field', 'farm', 'harvest', 'खेत', 'फसल'] },
  { category: 'Vehicle Damage', words: ['vehicle', 'car', 'truck', 'bus', 'bike', 'गाड़ी', 'वाहन'] },
  { category: 'Structural Damage', words: ['house', 'home', 'building', 'wall', 'roof', 'collapsed', 'मकान', 'इमारत'] },
  { category: 'Infrastructure Damage', words: ['power', 'pole', 'tower', 'pipeline', 'tower', 'बिजली', 'खंभा'] },
];

/**
 * Transparent local estimator: keyword scoring over the reporter's own
 * description. Confidence is capped low (≤0.45) because without vision
 * this is only a rough triage hint — labelled accordingly.
 */
export function estimateDamageLocally(note: string, imageName?: string): Omit<DamageAssessment, 'id' | 'createdAt'> {
  const text = note.toLowerCase();
  let category: DamageCategory = 'Other Visible Damage';
  let best = 0;
  for (const hint of CATEGORY_HINTS) {
    const hits = hint.words.filter((w) => text.includes(w)).length;
    if (hits > best) { best = hits; category = hint.category; }
  }
  const matchSeverity = (sev: DamageSeverity) => SEVERITY_WORDS[sev].filter((w) => text.includes(w)).length;
  let severity: DamageSeverity = 'Unable to Determine';
  if (text.trim() || imageName) {
    if (matchSeverity('Critical') > 0) severity = 'Critical';
    else if (matchSeverity('Severe') > 0) severity = 'Severe';
    else if (matchSeverity('Moderate') > 0) severity = 'Moderate';
    else if (matchSeverity('Minor') > 0) severity = 'Minor';
    else severity = 'Minor';
  }
  const rationale = severity === 'Unable to Determine'
    ? 'The description is too brief to estimate severity locally. Add detail or use Gemini (proxy) for image-based assessment.'
    : `Local estimator matched ${severity.toLowerCase()} damage wording in your description. This is a text-only estimate — qualified personnel must verify on site.`;
  return {
    source: 'local-estimate',
    category,
    severity,
    observations: note.trim() ? [`Reporter described: ${note.trim().slice(0, 300)}`] : ['No description supplied — add what is visibly damaged.'],
    hazards: ['Treat all damaged structures as unsafe until inspected.'],
    affectedInfrastructure: [],
    recommendedNextSteps: [
      'Keep people away from visibly damaged structures.',
      'Call 112 or the local disaster cell with location and photos.',
      'Share this assessment with responders — it is preliminary.',
    ],
    confidence: text.trim() ? 0.42 : 0.25,
    limitations: 'Offline text-only estimate. No image was analysed locally; structural integrity cannot be judged from a description. Preliminary — requires qualified verification.',
    severityRationale: rationale,
    note: note.trim(),
    imageName,
    verifiedByPersonnel: false,
  };
}

/** Validate whatever the proxy returns; fall back to local estimate on any gap. */
export function normalizeDamageAssessment(
  parsed: Record<string, unknown>,
  note: string,
  imageName?: string,
  imageUrl?: string,
  reportId?: string,
): DamageAssessment {
  const fallback = estimateDamageLocally(note, imageName);
  const category = DAMAGE_CATEGORIES.includes(parsed.category as DamageCategory)
    ? (parsed.category as DamageCategory)
    : fallback.category;
  const severity = DAMAGE_SEVERITIES.includes(parsed.severity as DamageSeverity)
    ? (parsed.severity as DamageSeverity)
    : fallback.severity;
  const toList = (v: unknown, fb: string[]) =>
    (Array.isArray(v) && v.length ? v.map(String).filter(Boolean).slice(0, 6) : fb);
  return {
    id: `DMG-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    source: 'gemini',
    category,
    severity,
    observations: toList(parsed.observations, fallback.observations),
    hazards: toList(parsed.hazards, fallback.hazards),
    affectedInfrastructure: toList(parsed.affectedInfrastructure, fallback.affectedInfrastructure),
    recommendedNextSteps: toList(parsed.recommendedNextSteps, fallback.recommendedNextSteps),
    confidence: typeof parsed.confidence === 'number'
      ? Math.min(1, Math.max(0.05, parsed.confidence))
      : fallback.confidence,
    limitations: String(parsed.limitations ?? fallback.limitations).slice(0, 600),
    severityRationale: String(parsed.severityRationale ?? fallback.severityRationale).slice(0, 600),
    note: note.trim(),
    imageUrl,
    imageName,
    reportId,
    verifiedByPersonnel: false,
  };
}

export interface DamageImageInput {
  data: string;
  mimeType: string;
  url: string;
  name: string;
}

/**
 * Assess damage in a photo. Uses the Gemini proxy when configured;
 * any failure falls back to the labelled local estimate (never fakes AI).
 */
export async function assessDamage(
  image: DamageImageInput,
  note: string,
  reportId?: string,
): Promise<DamageAssessment> {
  if (damageLive) {
    try {
      const res = await fetch(PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'damage',
          text: note,
          image: { data: image.data, mimeType: image.mimeType },
        }),
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) throw new Error(`Damage proxy ${res.status}`);
      const payload = (await res.json()) as { assessment?: Record<string, unknown> };
      if (!payload.assessment || typeof payload.assessment !== 'object') throw new Error('No assessment returned');
      return normalizeDamageAssessment(payload.assessment, note, image.name, image.url, reportId);
    } catch {
      const est = estimateDamageLocally(note, image.name);
      return { ...est, id: `DMG-${Date.now().toString(36).toUpperCase()}`, createdAt: new Date().toISOString(), imageUrl: image.url, reportId };
    }
  }
  await new Promise((r) => setTimeout(r, 700));
  const est = estimateDamageLocally(note, image.name);
  return { ...est, id: `DMG-${Date.now().toString(36).toUpperCase()}`, createdAt: new Date().toISOString(), imageUrl: image.url, reportId };
}

