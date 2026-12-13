import type { ReportRecord } from './types';

/**
 * Duplicate-incident detection engine (pure logic, no storage).
 *
 * Similarity is a transparent weighted score — text + category + GPS +
 * time — never text alone, and matches are only ever *suggested*:
 * nothing is auto-merged, grouping happens when a responder confirms.
 * `options` are configurable so thresholds can be tuned per deployment.
 */

export interface GeoPoint { lat: number; lng: number }

export interface SimilarityOptions {
  /** Minimum total score (0..1) before a pair counts as a possible duplicate. */
  threshold: number;
  /** Weight of the text-similarity component. */
  textWeight: number;
  /** Weight of the category component. */
  categoryWeight: number;
  /** Weight of the GPS-proximity component. */
  geoWeight: number;
  /** Weight of the recency component. */
  timeWeight: number;
  /** Distance (metres) at/above which the geo component scores 0. */
  geoRadiusM: number;
  /** Time span (ms) at/above which the time component scores 0 (default 48h). */
  timeWindowMs: number;
}

export const DEFAULT_SIMILARITY_OPTIONS: SimilarityOptions = {
  threshold: 0.55,
  textWeight: 0.4,
  categoryWeight: 0.2,
  geoWeight: 0.25,
  timeWeight: 0.15,
  geoRadiusM: 5000,
  timeWindowMs: 48 * 60 * 60 * 1000,
};

export interface SimilarityBreakdown {
  total: number;
  text: number;
  category: number;
  geo: number;
  time: number;
  /** True when both reports carry usable GPS coordinates. */
  hasGeo: boolean;
}

export interface DuplicateMatch {
  reportId: string;
  similarity: number;
  breakdown: SimilarityBreakdown;
}

/* ---------------- text similarity ---------------- */

/** Lowercase word tokens; strips punctuation but keeps Hindi/Devanagari letters. */
export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter(Boolean);
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'was', 'were', 'has', 'have', 'had', 'been', 'with', 'from', 'that', 'this',
  'near', 'our', 'its', 'it', 'is', 'in', 'on', 'of', 'to', 'a', 'an', 'we', 'people', 'person', 'report',
  'रहे', 'हैं', 'में', 'का', 'की', 'के', 'और', 'है', 'से', 'को', 'पर', 'ने', 'तुरंत',
]);

function contentTokens(text: string): Set<string> {
  return new Set(tokenize(text).filter((t) => !STOPWORDS.has(t)));
}

/** Jaccard similarity over content-word sets (0..1). */
export function textSimilarity(a: string, b: string): number {
  const sa = contentTokens(a);
  const sb = contentTokens(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let shared = 0;
  for (const t of sa) if (sb.has(t)) shared += 1;
  return shared / (sa.size + sb.size - shared);
}

function reportText(r: ReportRecord): string {
  return `${r.originalText} ${r.headline} ${r.summary} ${r.risks.join(' ')} ${r.needs.join(' ')}`;
}

/* ---------------- geo / time ---------------- */

export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, h)));
}

/** Extract GPS coordinates from a report, if it carries any. */
export function reportGeo(r: ReportRecord): GeoPoint | null {
  if (r.geo && Number.isFinite(r.geo.lat) && Number.isFinite(r.geo.lng)) return { lat: r.geo.lat, lng: r.geo.lng };
  const m = `${r.originalText} ${r.locationHint ?? ''}`.match(/(-?\d{1,2}\.\d{3,})\s*[, ]\s*(-?\d{2,3}\.\d{3,})/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

/** Rounded coordinates for privacy-safe display/export (postcode ≈ 1.1 km cell). */
export function coarseGeo(g: GeoPoint, digits = 3): GeoPoint {
  const round = (n: number) => Number(n.toFixed(digits));
  return { lat: round(g.lat), lng: round(g.lng) };
}

export function formatCoarseLocation(g: GeoPoint): string {
  const c = coarseGeo(g);
  return `${c.lat.toFixed(3)}, ${c.lng.toFixed(3)}`;
}

/* ---------------- similarity ---------------- */

export function similarityBetween(a: ReportRecord, b: ReportRecord, options: SimilarityOptions = DEFAULT_SIMILARITY_OPTIONS): SimilarityBreakdown {
  const text = textSimilarity(reportText(a), reportText(b));
  const category = a.category === b.category ? 1 : 0;

  const ga = reportGeo(a);
  const gb = reportGeo(b);
  const hasGeo = Boolean(ga && gb);
  let geo = 0;
  if (ga && gb) {
    const d = haversineMeters(ga, gb);
    geo = Math.max(0, 1 - d / Math.max(1, options.geoRadiusM));
  }

  const dt = Math.abs(new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const time = Number.isFinite(dt) ? Math.max(0, 1 - dt / Math.max(1, options.timeWindowMs)) : 0;

  // Weight geo/time only when data exists; renormalise so missing GPS never
  // silently tanks a strong textual+category match.
  const weights = [
    { w: options.textWeight, v: text },
    { w: options.categoryWeight, v: category },
    ...(hasGeo ? [{ w: options.geoWeight, v: geo }] : []),
    { w: options.timeWeight, v: time },
  ];
  const wSum = weights.reduce((acc, x) => acc + x.w, 0) || 1;
  const total = weights.reduce((acc, x) => acc + x.w * x.v, 0) / wSum;

  return { total, text, category, geo, time, hasGeo };
}

/** All existing reports similar enough to the candidate, best match first. */
export function findDuplicates(
  candidate: ReportRecord,
  existing: ReportRecord[],
  options: SimilarityOptions = DEFAULT_SIMILARITY_OPTIONS,
): DuplicateMatch[] {
  return existing
    .filter((r) => r.id !== candidate.id)
    .map((r) => {
      const breakdown = similarityBetween(candidate, r, options);
      return { reportId: r.id, similarity: breakdown.total, breakdown, report: r };
    })
    .filter((m) => m.similarity >= options.threshold)
    .sort((x, y) => y.similarity - x.similarity)
    .map(({ reportId, similarity, breakdown }) => ({ reportId, similarity, breakdown }));
}

/* ---------------- grouping ---------------- */

export interface IncidentGroup {
  incidentId: string;
  reports: ReportRecord[];
  /** Sorted soonest first. */
  firstReportedAt: string;
  latestReportedAt: string;
  /** Reports in the group carrying GPS. */
  geoPoints: GeoPoint[];
  /** Most urgent urgency present in the group. */
  topUrgency: ReportRecord['urgency'];
  totalReports: number;
}

const URGENCY_RANK: Record<ReportRecord['urgency'], number> = { critical: 3, high: 2, medium: 1, low: 0 };

/**
 * Group reports by confirmed incidentId. Reports without one form implicit
 * singleton groups keyed by their own id (`solo:<id>`).
 */
export function groupReportsIntoIncidents(reports: ReportRecord[]): IncidentGroup[] {
  const groups = new Map<string, ReportRecord[]>();
  for (const r of reports) {
    const key = r.incidentId ? `incident:${r.incidentId}` : `solo:${r.id}`;
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, list]) => {
    const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const geoPoints = sorted.map(reportGeo).filter((g): g is GeoPoint => Boolean(g));
    const topUrgency = sorted.reduce<ReportRecord['urgency']>(
      (best, r) => (URGENCY_RANK[r.urgency] > URGENCY_RANK[best] ? r.urgency : best),
      'low',
    );
    return {
      incidentId: key.startsWith('incident:') ? key.slice('incident:'.length) : sorted[0].id,
      reports: sorted,
      firstReportedAt: sorted[0].createdAt,
      latestReportedAt: sorted[sorted.length - 1].createdAt,
      geoPoints,
      topUrgency,
      totalReports: sorted.length,
    };
  });
}

/**
 * Candidate groups for a new report: confirmed incidents it likely belongs
 * to, by similarity to any member report. Suggest-only — caller confirms.
 */
export function suggestIncidents(
  candidate: ReportRecord,
  reports: ReportRecord[],
  options: SimilarityOptions = DEFAULT_SIMILARITY_OPTIONS,
): { incidentId: string; similarity: number; matchedReportId: string }[] {
  const bestByIncident = new Map<string, { similarity: number; matchedReportId: string }>();
  for (const match of findDuplicates(candidate, reports, options)) {
    const target = reports.find((r) => r.id === match.reportId);
    if (!target) continue;
    const incidentId = target.incidentId ?? target.id;
    const prev = bestByIncident.get(incidentId);
    if (!prev || match.similarity > prev.similarity) {
      bestByIncident.set(incidentId, { similarity: match.similarity, matchedReportId: match.reportId });
    }
  }
  return [...bestByIncident.entries()]
    .map(([incidentId, v]) => ({ incidentId, ...v }))
    .sort((a, b) => b.similarity - a.similarity);
}
