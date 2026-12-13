import { useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import type { ReportRecord } from '../types';
import { URGENCY_META, formatDateTime } from '../utils';
import { coarseGeo, groupReportsIntoIncidents, reportGeo, type GeoPoint } from '../incidentEngine';
import { useLanguage } from '../LanguageContext';
import type { UiStrings } from '../strings';

interface Props {
  reports: ReportRecord[];
  onOpenReport: (report: ReportRecord) => void;
}

interface MapIncident {
  key: string;
  incidentId: string;
  lead: ReportRecord;
  reports: ReportRecord[];
  point: GeoPoint;
  totalReports: number;
}

type SeverityFilter = 'all' | 'critical' | 'high' | 'medium' | 'low' | 'resolved';

const SEVERITY_FILTERS: readonly { id: SeverityFilter; labelKey: 'fAll' | 'fCritical' | 'fResolved' | null }[] = [
  { id: 'all', labelKey: 'fAll' },
  { id: 'critical', labelKey: 'fCritical' },
  { id: 'high', labelKey: null },
  { id: 'medium', labelKey: null },
  { id: 'low', labelKey: null },
  { id: 'resolved', labelKey: 'fResolved' },
];

function severityLabel(r: ReportRecord, s: UiStrings): string {
  if (r.status === 'Resolved') return s.fResolved;
  if (r.urgency === 'critical') return s.fCritical;
  return URGENCY_META[r.urgency].label;
}

function severityColor(r: ReportRecord): string {
  if (r.status === 'Resolved') return '#16a34a';
  return URGENCY_META[r.urgency].dot;
}

/**
 * Feature 3 UI: interactive disaster heatmap.
 *
 * No external tile provider is bundled (CSP allows only self/data/blob), so
 * the map is a self-contained SVG world view: real incident coordinates are
 * plotted, clustered at coarse zoom into heat cells whose intensity grows
 * with report density. Zoom (buttons + keyboard) and a pan slider re-centre
 * the viewport; clicking a marker/cell opens incident details; filters and
 * search narrow the plot. Coordinates shown are coarse (≈1.1 km) for privacy.
 */
export default function DisasterMap({ reports, onOpenReport }: Props) {
  const { lang, strings: s, t } = useLanguage();
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState<{ lat: number; lng: number }>({ lat: 21, lng: 78 });
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [severity, setSeverity] = useState<SeverityFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(true);

  const incidents = useMemo<MapIncident[]>(() => {
    const groups = groupReportsIntoIncidents(reports);
    const out: MapIncident[] = [];
    for (const g of groups) {
      const points = g.geoPoints;
      if (!points.length) continue;
      const lat = points.reduce((a, p) => a + p.lat, 0) / points.length;
      const lng = points.reduce((a, p) => a + p.lng, 0) / points.length;
      out.push({
        key: g.incidentId,
        incidentId: g.incidentId,
        lead: g.reports[0],
        reports: g.reports,
        point: coarseGeo({ lat, lng }),
        totalReports: g.totalReports,
      });
    }
    return out;
  }, [reports]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(reports.map((r) => r.category)))],
    [reports],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return incidents.filter((inc) => {
      const lead = inc.lead;
      if (!showResolved && lead.status === 'Resolved') return false;
      if (category !== 'All' && lead.category !== category) return false;
      if (severity === 'resolved' && lead.status !== 'Resolved') return false;
      if (severity !== 'all' && severity !== 'resolved' && lead.urgency !== severity) return false;
      if (q && !`${lead.headline} ${lead.category} ${lead.id} ${lead.locationHint ?? ''} ${lead.originalText}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [incidents, query, category, severity, showResolved]);

  const selected = visible.find((v) => v.key === selectedKey) ?? null;

  // Grid heat cells at coarse zoom; individual markers at high zoom.
  const cellSize = zoom >= 4 ? 0 : zoom >= 2.5 ? 2.5 : zoom >= 1.6 ? 5 : 8;
  const cells = useMemo(() => {
    if (!cellSize) return [] as { key: string; lat: number; lng: number; count: number; worst: ReportRecord }[];
    const map = new Map<string, { lat: number; lng: number; count: number; worst: ReportRecord }>();
    const rank: Record<ReportRecord['urgency'], number> = { critical: 3, high: 2, medium: 1, low: 0 };
    for (const inc of visible) {
      const la = Math.round(inc.point.lat / cellSize) * cellSize;
      const lo = Math.round(inc.point.lng / cellSize) * cellSize;
      const key = `${la.toFixed(1)},${lo.toFixed(1)}`;
      const prev = map.get(key);
      if (!prev) map.set(key, { lat: la, lng: lo, count: inc.totalReports, worst: inc.lead });
      else {
        prev.count += inc.totalReports;
        if (rank[inc.lead.urgency] > rank[prev.worst.urgency]) prev.worst = inc.lead;
      }
    }
    return [...map.entries()].map(([key, v]) => ({ key, ...v }));
  }, [visible, cellSize]);

  // Viewport derived from centre + zoom (degrees span).
  const spanLat = 60 / zoom;
  const spanLng = 110 / zoom;
  const minLat = center.lat - spanLat / 2;
  const maxLat = center.lat + spanLat / 2;
  const minLng = center.lng - spanLng / 2;
  const maxLng = center.lng + spanLng / 2;
  const inView = (p: GeoPoint) => p.lat >= minLat && p.lat <= maxLat && p.lng >= minLng && p.lng <= maxLng;
  const plotIncidents = visible.filter((v) => inView(v.point));
  const plotCells = cells.filter((c) => inView(c));

  const W = 720;
  const H = 360;
  const x = (lng: number) => ((lng - minLng) / spanLng) * W;
  const y = (lat: number) => H - ((lat - minLat) / spanLat) * H;

  function zoomIn() { setZoom((z) => Math.min(8, Math.round((z + 0.5) * 10) / 10)); }
  function zoomOut() { setZoom((z) => Math.max(1, Math.round((z - 0.5) * 10) / 10)); }
  function focusIncident(inc: MapIncident) {
    setCenter({ lat: inc.point.lat, lng: inc.point.lng });
    setZoom((z) => Math.max(z, 3));
    setSelectedKey(inc.key);
  }

  const maxCellCount = Math.max(1, ...cells.map((c) => c.count));

  return (
    <section aria-labelledby="map-title">
      <h2 id="map-title" className="serif section-gap-top no-margin">{s.mapTitle}</h2>
      <p className="lead-text-tight">{s.mapLead}</p>

      <div className="filters" role="group" aria-label={s.mapFiltersLabel}>
        {SEVERITY_FILTERS.map((f) => {
          const label = f.labelKey ? s[f.labelKey] : f.id === 'high' ? URGENCY_META.high.label : f.id === 'medium' ? URGENCY_META.medium.label : URGENCY_META.low.label;
          return (
            <button key={f.id} type="button" className={`filter-btn ${severity === f.id ? 'active' : ''}`} aria-pressed={severity === f.id} onClick={() => setSeverity(f.id)}>{label}</button>
          );
        })}
        <select className="status-select" aria-label={s.mapCategoryLabel} value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => <option key={c} value={c}>{c === 'All' ? s.fAll : c}</option>)}
        </select>
        <button type="button" className={`filter-btn ${showResolved ? 'active' : ''}`} aria-pressed={showResolved} onClick={() => setShowResolved((v) => !v)}>{s.fResolved}</button>
        <label className="sr-only" htmlFor="map-search">{s.mapSearchLabel}</label>
        <input id="map-search" className="search-input" type="search" placeholder={s.mapSearchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <div className="card map-card">
        <div className="map-toolbar">
          <span className="tag"><MapPin size={12} aria-hidden /> {t(s.mapIncidentCount, { n: visible.length })}</span>
          <span className="margin-left-auto flex-row-gap8">
            <button type="button" className="mini-action" onClick={zoomOut} aria-label={s.mapZoomOut}>−</button>
            <span className="tag" aria-live="polite">{t(s.mapZoomLevel, { n: zoom.toFixed(1) })}</span>
            <button type="button" className="mini-action" onClick={zoomIn} aria-label={s.mapZoomIn}>+</button>
          </span>
        </div>

        <div className="map-pan">
          <label htmlFor="map-center-lat">{s.mapPanLat}</label>
          <input id="map-center-lat" type="range" min={-60} max={80} step={1} value={center.lat} onChange={(e) => setCenter((c) => ({ ...c, lat: Number(e.target.value) }))} />
          <label htmlFor="map-center-lng">{s.mapPanLng}</label>
          <input id="map-center-lng" type="range" min={-170} max={175} step={1} value={center.lng} onChange={(e) => setCenter((c) => ({ ...c, lng: Number(e.target.value) }))} />
        </div>

        <svg className="disaster-map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t(s.mapAriaLabel, { n: visible.length })} preserveAspectRatio="xMidYMid slice">
          <rect x="0" y="0" width={W} height={H} className="map-water" />
          {[0.25, 0.5, 0.75].map((f) => (
            <g key={f} className="map-grid-lines">
              <line x1={W * f} y1="0" x2={W * f} y2={H} />
              <line x1="0" y1={H * f} x2={W} y2={H * f} />
            </g>
          ))}
          {/* India-ish landmass hint (decorative, low contrast) */}
          <path className="map-land" d="M210,70 L300,45 L420,60 L520,95 L560,150 L500,220 L430,300 L390,330 L350,280 L300,210 L250,150 Z" />
          {cellSize > 0 && plotCells.map((c) => {
            const intensity = 0.25 + 0.75 * (c.count / maxCellCount);
            const r = 14 + 26 * (c.count / maxCellCount);
            return (
              <g key={c.key}>
                <circle cx={x(c.lng)} cy={y(c.lat)} r={r} fill={severityColor(c.worst)} fillOpacity={0.18 * intensity + 0.08} />
                <circle cx={x(c.lng)} cy={y(c.lat)} r={r * 0.55} fill={severityColor(c.worst)} fillOpacity={0.3 * intensity + 0.1} />
                <text x={x(c.lng)} y={y(c.lat) + 4} textAnchor="middle" className="map-cell-label">{c.count}</text>
              </g>
            );
          })}
          {cellSize === 0 && plotIncidents.map((inc) => {
            const active = selectedKey === inc.key;
            return (
              <g key={inc.key}>
                <circle cx={x(inc.point.lng)} cy={y(inc.point.lat)} r={active ? 13 : 9} fill={severityColor(inc.lead)} stroke="#fff" strokeWidth="2" />
                {inc.totalReports > 1 && (
                  <text x={x(inc.point.lng)} y={y(inc.point.lat) + 4} textAnchor="middle" className="map-marker-count">{inc.totalReports}</text>
                )}
              </g>
            );
          })}
        </svg>

        <ul className="map-legend" aria-label={s.mapLegendLabel}>
          {(['critical', 'high', 'medium', 'low'] as const).map((u) => (
            <li key={u}><span className="legend-dot" style={{ background: URGENCY_META[u].dot }} aria-hidden /> {u === 'critical' ? s.fCritical : URGENCY_META[u].label}</li>
          ))}
          <li><span className="legend-dot" style={{ background: '#16a34a' }} aria-hidden /> {s.fResolved}</li>
        </ul>
        <p className="muted-small">{s.mapPrivacyNote}</p>
      </div>

      {selected ? (
        <article className="card map-detail" aria-live="polite">
          <div className="top">
            <span className="report-id">{selected.incidentId}</span>
            <span className="urgency-badge urgency-badge-sm" style={{ background: severityColor(selected.lead) }}>{severityLabel(selected.lead, s)}</span>
            <span className="cat-badge cat-badge-sm">{selected.lead.category}</span>
          </div>
          <h3>{selected.lead.headline}</h3>
          <p>{selected.lead.summary}</p>
          <div className="faint-line">
            {s.mapLocation} {selected.point.lat.toFixed(3)}, {selected.point.lng.toFixed(3)} • {t(s.incReportCount, { n: selected.totalReports })} • {t(s.mapReportedAt, { time: formatDateTime(selected.lead.createdAt, lang.locale) })} • {selected.lead.status === 'Resolved' ? s.fResolved : selected.lead.status}
          </div>
          <div className="report-actions">
            <button type="button" className="btn btn-dark btn-sm" onClick={() => onOpenReport(selected.lead)}>{s.mapOpenIncident}</button>
          </div>
        </article>
      ) : (
        <div className="card empty-state"><Search size={30} aria-hidden className="center-icon" /><h3>{s.mapSelectHint}</h3><p>{s.mapSelectBody}</p></div>
      )}

      <h3 className="section-title section-title-spaced">{s.mapListTitle}</h3>
      {visible.length === 0 ? (
        <div className="card empty-state"><MapPin size={34} aria-hidden className="center-icon" /><h3>{s.mapEmptyTitle}</h3><p>{s.mapEmptyBody}</p></div>
      ) : (
        <ul className="map-list">
          {visible.map((inc) => (
            <li key={inc.key}>
              <button type="button" className="map-list-btn" aria-pressed={selectedKey === inc.key} onClick={() => focusIncident(inc)}>
                <span className="legend-dot" style={{ background: severityColor(inc.lead) }} aria-hidden />
                <span>
                  <b>{inc.incidentId}</b> — {inc.lead.headline}
                  <span className="muted-small">{inc.point.lat.toFixed(3)}, {inc.point.lng.toFixed(3)} • {t(s.incReportCount, { n: inc.totalReports })} • {formatDateTime(inc.lead.createdAt, lang.locale)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="muted-small">{t(s.mapNoGpsCount, { n: reports.filter((r) => !reportGeo(r)).length })}</p>
    </section>
  );
}
