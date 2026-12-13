import { useEffect, useMemo, useRef, useState } from 'react';
import { FileDown, Printer, Search, Share2, Star, Trash2, X } from 'lucide-react';
import type { ReportRecord } from '../types';
import { URGENCY_META, formatDateTime } from '../utils';

type Filter = 'All' | 'Open' | 'In progress' | 'Resolved' | '★ Starred' | 'Critical';

interface Props {
  reports: ReportRecord[];
  onUpdate: (reports: ReportRecord[]) => void;
  notify: (msg: string) => void;
}

export default function ReportsBoard({ reports, onUpdate, notify }: Props) {
  const [filter, setFilter] = useState<Filter>('All');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (filter === '★ Starred' && !r.starred) return false;
      if (filter === 'Critical' && r.urgency !== 'critical') return false;
      if (filter !== 'All' && filter !== '★ Starred' && filter !== 'Critical' && r.status !== filter) return false;
      const q = query.trim().toLowerCase();
      if (q && !`${r.headline} ${r.originalText} ${r.category} ${r.id}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [reports, filter, query]);

  const openReport = reports.find((r) => r.id === openId) ?? null;

  // Modal: Escape closes, Tab is trapped inside, focus moves in on open and
  // returns to the triggering "Open report" button on close; body scroll locks.
  useEffect(() => {
    if (!openId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusables = () =>
      Array.from(
        modalRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], select, input, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => !el.hasAttribute('disabled'));
    const first = focusables()[0];
    const autofocusTarget = (modalRef.current?.querySelector('[data-autofocus]') as HTMLElement | null) ?? first;
    autofocusTarget?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpenId(null); return; }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      lastTriggerRef.current?.focus();
    };
  }, [openId]);

  function patch(id: string, changes: Partial<ReportRecord>) {
    onUpdate(reports.map((r) => (r.id === id ? { ...r, ...changes } : r)));
  }

  async function shareReport(r: ReportRecord) {
    const text = buildShareText(r);
    try {
      if (navigator.share) { await navigator.share({ title: `Nexora report ${r.id}`, text }); return; }
      throw new Error('no-share');
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        notify('Report copied — paste it into WhatsApp, email, or any chat.');
      } catch {
        downloadText(r, text);
        notify('Sharing unavailable — report downloaded as a text file instead.');
      }
    }
  }

  function downloadReport(r: ReportRecord) {
    downloadText(r, buildShareText(r));
    notify(`Report ${r.id} downloaded.`);
  }

  return (
    <section aria-labelledby="reports-title">
      <h2 id="reports-title" className="serif" style={{ fontSize: 30, margin: '34px 0 4px' }}>Reports board</h2>
      <p style={{ color: 'var(--muted)', margin: '0 0 6px', fontSize: 14.5 }}>Every analysed situation, saved on this device. Star the urgent ones, track status, and share a clean report with responders.</p>

      <div className="filters" role="group" aria-label="Filter reports">
        {(['All', 'Open', 'In progress', 'Resolved', '★ Starred', 'Critical'] as Filter[]).map((f) => (
          <button key={f} type="button" className={`filter-btn ${filter === f ? 'active' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
        ))}
        <label className="sr-only" htmlFor="report-search">Search reports</label>
        <input id="report-search" className="search-input" type="search" placeholder="Search reports…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <Search size={36} aria-hidden style={{ margin: '0 auto', color: 'var(--faint)' }} />
          <h3>No reports here yet</h3>
          <p>Analyse a situation above and it will appear here instantly.</p>
        </div>
      ) : (
        <div className="report-grid">
          {filtered.map((r) => {
            const meta = URGENCY_META[r.urgency];
            return (
              <article key={r.id} className="card report-card">
                <div className="top">
                  <span className="report-id">{r.id}</span>
                  <span className="urgency-badge" style={{ background: meta.dot, fontSize: 11, padding: '5px 10px' }}>{meta.label}</span>
                  <span className="cat-badge" style={{ fontSize: 11.5 }}>{r.category}</span>
                </div>
                <h3>{r.headline}</h3>
                <p>{r.summary}</p>
                <div style={{ fontSize: 12, color: 'var(--faint)', fontWeight: 600 }}>
                  {formatDateTime(r.createdAt)} • {r.source === 'gemini' ? 'Gemini' : 'Demo engine'} • {Math.round(r.confidence * 100)}% confidence
                </div>
                <div className="report-actions">
                  <button type="button" className="btn btn-dark btn-sm" onClick={(e) => { lastTriggerRef.current = e.currentTarget; setOpenId(r.id); }}>Open report</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void shareReport(r)}><Share2 size={14} aria-hidden /> Share</button>
                  <button type="button" className={`icon-btn ${r.starred ? 'starred' : ''}`} aria-label={r.starred ? `Unstar ${r.id}` : `Star ${r.id}`} aria-pressed={r.starred} onClick={() => patch(r.id, { starred: !r.starred })}>
                    <Star size={16} aria-hidden fill={r.starred ? 'currentColor' : 'none'} />
                  </button>
                  <label className="sr-only" htmlFor={`status-${r.id}`}>Status for {r.id}</label>
                  <select id={`status-${r.id}`} className="status-select" value={r.status} onChange={(e) => patch(r.id, { status: e.target.value as ReportRecord['status'] })}>
                    <option>Open</option><option>In progress</option><option>Resolved</option>
                  </select>
                  <button type="button" className="icon-btn" aria-label={`Delete ${r.id}`} onClick={() => { onUpdate(reports.filter((x) => x.id !== r.id)); notify(`Report ${r.id} deleted.`); }}>
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {openReport && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={() => setOpenId(null)}>
          <div ref={modalRef} className="modal-panel print-area" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.1em', color: 'var(--accent-dark)' }}>NEXORA FIELD REPORT • {openReport.id}</div>
                <h3 id="modal-title" className="serif" style={{ fontSize: 26, margin: '8px 0 4px', lineHeight: 1.25 }}>{openReport.headline}</h3>
                <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>
                  {formatDateTime(openReport.createdAt)} • {openReport.category} • {URGENCY_META[openReport.urgency].label} urgency • {Math.round(openReport.confidence * 100)}% confidence • Status: {openReport.status}
                </div>
              </div>
              <button type="button" data-autofocus className="icon-btn no-print" style={{ marginLeft: 'auto', flex: 'none' }} aria-label="Close report" onClick={() => setOpenId(null)}><X size={18} aria-hidden /></button>
            </div>

            <p style={{ lineHeight: 1.7, fontSize: 15, color: '#33302b' }}>{openReport.summary}</p>

            <div className="two-col">
              <div className="mini-box risk"><h4>Risks</h4><ul>{openReport.risks.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
              <div className="mini-box need"><h4>Needs</h4><ul>{openReport.needs.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
            </div>

            <h4 className="section-title" style={{ marginTop: 20 }}>Action plan</h4>
            <ol className="step-list">
              {openReport.actionPlan.map((s, i) => (
                <li key={i}><span className="step-num" aria-hidden /><div className="step-body"><h5>{s.title}</h5><p>{s.detail}</p><div className="step-tags"><span className="tag">{s.owner}</span><span className="tag time">{s.eta}</span></div></div></li>
              ))}
            </ol>

            <h4 className="section-title" style={{ marginTop: 18 }}>Verified contacts</h4>
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, fontSize: 14 }}>
              {openReport.contactsToCall.map((c, i) => <li key={i}>{c}</li>)}
            </ul>

            <div className="mini-box" style={{ marginTop: 18 }}>
              <h4>Original report</h4>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#45403a' }}>"{openReport.originalText}"</p>
              {openReport.imageDescription && <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--muted)' }}><b>Image:</b> {openReport.imageDescription}</p>}
            </div>

            <p style={{ fontSize: 12, color: 'var(--faint)', lineHeight: 1.6, marginTop: 16 }}>
              AI-generated triage — verify with local authorities (112) before acting. Numbers above are verified public service numbers.
            </p>

            <div className="no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
              <button type="button" className="btn btn-dark btn-sm" onClick={() => window.print()}><Printer size={15} aria-hidden /> Print / Save PDF</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadReport(openReport)}><FileDown size={15} aria-hidden /> Download .txt</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void shareReport(openReport)}><Share2 size={15} aria-hidden /> Share</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function buildShareText(r: ReportRecord): string {
  const lines = [
    `NEXORA FIELD REPORT ${r.id}`,
    `${r.headline}`,
    `Category: ${r.category} | Urgency: ${r.urgency.toUpperCase()} | ${formatDateTime(r.createdAt)}`,
    '',
    r.summary,
    '',
    'RISKS:',
    ...r.risks.map((x) => `- ${x}`),
    '',
    'NEEDS:',
    ...r.needs.map((x) => `- ${x}`),
    '',
    'ACTION PLAN:',
    ...r.actionPlan.map((s, i) => `${i + 1}. ${s.title} (${s.owner}, ${s.eta}) — ${s.detail}`),
    '',
    'CALL:',
    ...r.contactsToCall.map((c) => `- ${c}`),
    '',
    `Original report: "${r.originalText}"`,
    '— Generated by Nexora. Verify with local authorities on 112.',
  ];
  return lines.join('\n');
}

function downloadText(r: ReportRecord, text: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${r.id}-nexora-report.txt`;
  a.click();
  URL.revokeObjectURL(url);
}
