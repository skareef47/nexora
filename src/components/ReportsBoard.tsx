import { useMemo, useState } from 'react';
import { Search, Share2, Star, Trash2 } from 'lucide-react';
import type { ReportRecord } from '../types';
import { URGENCY_META, formatDateTime } from '../utils';
import { buildShareText, downloadTextFile } from '../reportText';
import { useLanguage } from '../LanguageContext';
import type { UiStrings } from '../strings';
import ReportModal from './ReportModal';

/** Filter ids are stable; only their labels are translated. */
type FilterId = 'all' | 'open' | 'inprogress' | 'resolved' | 'starred' | 'critical';

const FILTER_DEFS: readonly { id: FilterId; label: keyof UiStrings }[] = [
  { id: 'all', label: 'fAll' },
  { id: 'open', label: 'fOpen' },
  { id: 'inprogress', label: 'fInProgress' },
  { id: 'resolved', label: 'fResolved' },
  { id: 'starred', label: 'fStarred' },
  { id: 'critical', label: 'fCritical' },
];

const FILTER_STATUS: Partial<Record<FilterId, ReportRecord['status']>> = {
  open: 'Open',
  inprogress: 'In progress',
  resolved: 'Resolved',
};

/** Status values stay canonical in storage; only their labels localise. */
const STATUSES: readonly ReportRecord['status'][] = ['Open', 'In progress', 'Resolved'];
const STATUS_LABEL_KEY: Record<ReportRecord['status'], keyof UiStrings> = {
  Open: 'fOpen',
  'In progress': 'fInProgress',
  Resolved: 'fResolved',
};

interface Props {
  reports: ReportRecord[];
  onUpdate: (reports: ReportRecord[]) => void;
  notify: (msg: string) => void;
}

export default function ReportsBoard({ reports, onUpdate, notify }: Props) {
  const { lang, strings: s, t } = useLanguage();
  const [filter, setFilter] = useState<FilterId>('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (filter === 'starred' && !r.starred) return false;
      if (filter === 'critical' && r.urgency !== 'critical') return false;
      const status = FILTER_STATUS[filter];
      if (status && r.status !== status) return false;
      if (q && !`${r.headline} ${r.originalText} ${r.category} ${r.id}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [reports, filter, query]);

  const openReport = reports.find((r) => r.id === openId) ?? null;
  const formatDate = (iso: string) => formatDateTime(iso, lang.locale);

  function patch(id: string, changes: Partial<ReportRecord>) {
    onUpdate(reports.map((r) => (r.id === id ? { ...r, ...changes } : r)));
  }

  async function shareReport(r: ReportRecord) {
    const text = buildShareText(r, formatDate, s);
    try {
      if (navigator.share) {
        await navigator.share({ title: t(s.shareTitle, { id: r.id }), text });
        return;
      }
      throw new Error('no-share');
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        notify(s.notifyCopied);
      } catch {
        downloadTextFile(`${r.id}-nexora-report.txt`, text);
        notify(s.notifyShareDownloaded);
      }
    }
  }

  function downloadReport(r: ReportRecord) {
    downloadTextFile(`${r.id}-nexora-report.txt`, buildShareText(r, formatDate, s));
    notify(t(s.notifyDownloaded, { id: r.id }));
  }

  function handleDelete(r: ReportRecord) {
    onUpdate(reports.filter((x) => x.id !== r.id));
    if (openId === r.id) setOpenId(null);
    notify(t(s.notifyDeleted, { id: r.id }));
  }

  return (
    <section aria-labelledby="reports-title">
      <h2 id="reports-title" className="serif section-gap-top no-margin">{s.reportsTitle}</h2>
      <p className="lead-text-tight">{s.reportsLead}</p>

      <div className="filters" role="group" aria-label={s.filterReports}>
        {FILTER_DEFS.map((f) => (
          <button key={f.id} type="button" className={`filter-btn ${filter === f.id ? 'active' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{s[f.label]}</button>
        ))}
        <label className="sr-only" htmlFor="report-search">{s.searchReportsLabel}</label>
        <input id="report-search" className="search-input" type="search" placeholder={s.searchReportsPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <Search size={36} aria-hidden className="center-icon" />
          <h3>{s.emptyReportsTitle}</h3>
          <p>{s.emptyReportsBody}</p>
        </div>
      ) : (
        <div className="report-grid">
          {filtered.map((r) => {
            const meta = URGENCY_META[r.urgency];
            return (
              <article key={r.id} className="card report-card">
                <div className="top">
                  <span className="report-id">{r.id}</span>
                  <span className="urgency-badge urgency-badge-sm" style={{ background: meta.dot }}>{meta.label}</span>
                  <span className="cat-badge cat-badge-sm">{r.category}</span>
                </div>
                <h3>{r.headline}</h3>
                <p>{r.summary}</p>
                <div className="faint-line">
                  {formatDate(r.createdAt)} • {r.source === 'gemini' ? 'Gemini' : s.demoEngine} • {t(s.confidencePct, { n: Math.round(r.confidence * 100) })}
                </div>
                <div className="report-actions">
                  <button type="button" className="btn btn-dark btn-sm" onClick={() => setOpenId(r.id)}>{s.openReport}</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void shareReport(r)}><Share2 size={14} aria-hidden /> {s.share}</button>
                  <button type="button" className={`icon-btn ${r.starred ? 'starred' : ''}`} aria-label={`${r.starred ? s.unstar : s.star} ${r.id}`} aria-pressed={r.starred} onClick={() => patch(r.id, { starred: !r.starred })}>
                    <Star size={16} aria-hidden fill={r.starred ? 'currentColor' : 'none'} />
                  </button>
                  <label className="sr-only" htmlFor={`status-${r.id}`}>{t(s.statusFor, { id: r.id })}</label>
                  <select id={`status-${r.id}`} className="status-select" value={r.status} onChange={(e) => patch(r.id, { status: e.target.value as ReportRecord['status'] })}>
                    {STATUSES.map((status) => <option key={status} value={status}>{s[STATUS_LABEL_KEY[status]]}</option>)}
                  </select>
                  <button type="button" className="icon-btn" aria-label={`${s.delete} ${r.id}`} onClick={() => handleDelete(r)}>
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {openReport && (
        <ReportModal
          report={openReport}
          onClose={() => setOpenId(null)}
          onDownload={downloadReport}
          onShare={shareReport}
        />
      )}
    </section>
  );
}
