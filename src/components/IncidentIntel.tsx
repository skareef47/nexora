import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Link2, Unlink, Users } from 'lucide-react';
import type { ReportRecord } from '../types';
import { URGENCY_META, formatDateTime } from '../utils';
import { groupReportsIntoIncidents, suggestIncidents, type GeoPoint } from '../incidentEngine';
import { confirmIncidentGroup, detachFromIncident, makeIncidentId } from '../assessmentStore';
import { useLanguage } from '../LanguageContext';

interface Props {
  reports: ReportRecord[];
  onUpdate: (reports: ReportRecord[]) => void;
  onOpenReport: (report: ReportRecord) => void;
  notify: (msg: string) => void;
}

const URGENCY_ORDER = ['critical', 'high', 'medium', 'low'] as const;

/** Centroid of report GPS points (coarse display only — privacy). */
function centroid(points: GeoPoint[]): GeoPoint | null {
  if (!points.length) return null;
  const lat = points.reduce((a, p) => a + p.lat, 0) / points.length;
  const lng = points.reduce((a, p) => a + p.lng, 0) / points.length;
  return { lat: Number(lat.toFixed(3)), lng: Number(lng.toFixed(3)) };
}

/**
 * Feature 1 UI: incidents = confirmed groups (+ singletons). New reports are
 * checked against existing ones and likely duplicates surfaced for a human
 * to confirm/reject — never auto-merged. Originals always preserved.
 */
export default function IncidentIntel({ reports, onUpdate, onOpenReport, notify }: Props) {
  const { lang, strings: s, t } = useLanguage();
  const [selected, setSelected] = useState<string | null>(null);
  const [onlyMulti, setOnlyMulti] = useState(false);
  const groups = useMemo(() => groupReportsIntoIncidents(reports), [reports]);

  // "Possible duplicates" are computed on the newest report vs the rest,
  // plus a full pairwise scan suggestion for the newest few reports.
  const suggestions = useMemo(() => {
    if (!reports.length) return [] as { incidentId: string; similarity: number; matchedReportId: string; candidateId: string }[];
    const sorted = [...reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const out: { incidentId: string; similarity: number; matchedReportId: string; candidateId: string }[] = [];
    for (const candidate of sorted.slice(0, 6)) {
      const rest = reports.filter((r) => r.id !== candidate.id);
      for (const sug of suggestIncidents(candidate, rest)) {
        if (sug.incidentId === candidate.incidentId) continue;
        out.push({ ...sug, candidateId: candidate.id });
      }
    }
    return out.sort((a, b) => b.similarity - a.similarity).slice(0, 8);
  }, [reports]);

  const visible = onlyMulti ? groups.filter((g) => g.totalReports > 1) : groups;
  const byId = (id: string) => reports.find((r) => r.id === id);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function flash(msg: string) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => notify(msg), 0);
    notify(msg);
  }

  function handleConfirm(candidateId: string, matchedReportId: string) {
    const candidate = byId(candidateId);
    const matched = byId(matchedReportId);
    if (!candidate || !matched) return;
    const incidentId = matched.incidentId ?? candidate.incidentId ?? makeIncidentId();
    onUpdate(confirmIncidentGroup(reports, [candidateId, matchedReportId], incidentId));
    setSelected(incidentId);
    flash(t(s.incGroupedMsg, { id: incidentId }));
  }

  function handleDetach(reportId: string) {
    onUpdate(detachFromIncident(reports, reportId));
    flash(s.incDetachedMsg);
  }

  const selectedGroup = selected ? groups.find((g) => g.incidentId === selected) : null;

  return (
    <section aria-labelledby="inc-title">
      <h2 id="inc-title" className="serif section-gap-top no-margin">{s.incTitle}</h2>
      <p className="lead-text-tight">{s.incLead}</p>

      {suggestions.length > 0 && (
        <div className="card intel-card" role="region" aria-label={s.incPossibleTitle}>
          <h3 className="section-title"><AlertTriangle size={15} aria-hidden /> {s.incPossibleTitle}</h3>
          <ul className="intel-list">
            {suggestions.map((sug) => {
              const candidate = byId(sug.candidateId);
              const matched = byId(sug.matchedReportId);
              if (!candidate || !matched) return null;
              return (
                <li key={`${sug.candidateId}-${sug.matchedReportId}`} className="intel-row">
                  <div>
                    <b>{candidate.id}</b> ↔ <b>{matched.id}</b>
                    <span className="muted-line">
                      {t(s.incSimilarityPct, { n: Math.round(sug.similarity * 100) })} • {candidate.category}
                      {candidate.geo ? ` • ${candidate.geo.lat.toFixed(3)}, ${candidate.geo.lng.toFixed(3)}` : ''}
                    </span>
                    <span className="muted-small">{candidate.headline}</span>
                  </div>
                  <div className="flex-row-gap8">
                    <button type="button" className="btn btn-dark btn-sm" onClick={() => handleConfirm(sug.candidateId, sug.matchedReportId)}>
                      <Link2 size={14} aria-hidden /> {s.incConfirm}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenReport(matched)}>
                      {matched.id}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="muted-small">{s.incNoAutoMerge}</p>
        </div>
      )}

      <div className="filters" role="group" aria-label={s.incFilters}>
        <button type="button" className={`filter-btn ${!onlyMulti ? 'active' : ''}`} aria-pressed={!onlyMulti} onClick={() => setOnlyMulti(false)}>{s.fAll}</button>
        <button type="button" className={`filter-btn ${onlyMulti ? 'active' : ''}`} aria-pressed={onlyMulti} onClick={() => setOnlyMulti(true)}>{s.incMultiOnly}</button>
        <span className="tag">{t(s.incGroupCount, { n: visible.length })}</span>
      </div>

      {visible.length === 0 ? (
        <div className="card empty-state"><Users size={36} aria-hidden className="center-icon" /><h3>{s.incEmptyTitle}</h3><p>{s.incEmptyBody}</p></div>
      ) : (
        <div className="report-grid">
          {visible.map((g) => {
            const lead = g.reports[0];
            const centre = centroid(g.geoPoints);
            const isOpen = selected === g.incidentId;
            return (
              <article key={g.incidentId} className="card report-card">
                <div className="top">
                  <span className="report-id">{g.incidentId}</span>
                  <span className="urgency-badge urgency-badge-sm" style={{ background: URGENCY_META[g.topUrgency].dot }}>{URGENCY_META[g.topUrgency].label}</span>
                  <span className="cat-badge cat-badge-sm">{lead.category}</span>
                  {g.totalReports > 1 && <span className="tag"><Users size={12} aria-hidden /> {t(s.incReportCount, { n: g.totalReports })}</span>}
                </div>
                <h3>{lead.headline}</h3>
                <p>{lead.summary}</p>
                <div className="faint-line">
                  {centre ? `${s.incLocation} ${centre.lat.toFixed(3)}, ${centre.lng.toFixed(3)} • ` : ''}
                  {s.incFirst} {formatDateTime(g.firstReportedAt, lang.locale)}
                  {g.totalReports > 1 && <> • {s.incLatest} {formatDateTime(g.latestReportedAt, lang.locale)}</>}
                </div>
                <div className="report-actions">
                  <button type="button" className="btn btn-dark btn-sm" aria-expanded={isOpen} onClick={() => setSelected(isOpen ? null : g.incidentId)}>
                    {isOpen ? s.incHideIncident : s.incViewIncident}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenReport(lead)}>{s.openReport}</button>
                </div>
                {isOpen && (
                  <div className="intel-detail">
                    <h4 className="section-title">{s.incTimeline}</h4>
                    <ol className="timeline">
                      {g.reports.map((r) => (
                        <li key={r.id}>
                          <span className="timeline-time">{formatDateTime(r.createdAt, lang.locale)}</span>
                          <div>
                            <b>{r.id}</b> — {r.reporter}
                            <span className="muted-small">{r.headline}</span>
                          </div>
                          <div className="flex-row-gap8">
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenReport(r)}>{s.openReport}</button>
                            {r.incidentId && (
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDetach(r.id)}>
                                <Unlink size={13} aria-hidden /> {s.incSeparate}
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                    <p className="muted-small"><CheckCircle2 size={13} aria-hidden /> {s.incOriginalsKept}</p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <p className="muted-small">{t(s.incUrgencyOrder, { order: URGENCY_ORDER.join(' > ') })}</p>
    </section>
  );
}
