import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { AlertTriangle, CheckCircle2, FolderOpen, LifeBuoy, Sparkles } from 'lucide-react';
import AnalyzePanel from './components/AnalyzePanel';
import SosBar from './components/SosBar';
import { geminiLive } from './gemini';
import { loadReports, saveReports } from './store';
import type { Analysis, ReportRecord } from './types';
import './styles.css';

// Reports board + help directory load on demand — smaller first paint.
const ReportsBoard = lazy(() => import('./components/ReportsBoard'));
const ResourcesGrid = lazy(() => import('./components/ResourcesGrid'));

type View = 'analyse' | 'reports' | 'resources';

export default function App() {
  const [view, setView] = useState<View>('analyse');
  const [reports, setReports] = useState<ReportRecord[]>(() => loadReports());
  const [latest, setLatest] = useState<Analysis | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<{ text: string; nonce: number } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => { saveReports(reports); }, [reports]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const criticalCount = useMemo(() => reports.filter((r) => r.urgency === 'critical' && r.status !== 'Resolved').length, [reports]);

  function notify(msg: string) {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }

  function handleAnalyzed(a: Analysis) {
    setLatest(a);
    const record: ReportRecord = { ...a, status: 'Open', starred: a.urgency === 'critical', reporter: 'You (this device)' };
    setReports((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
    notify(a.source === 'gemini' ? 'Gemini analysis ready — saved to your Reports board.' : 'Demo-engine analysis ready — saved to Reports. Configure the Gemini proxy for full AI.');
    // Bring result into view without a jarring jump on mobile.
    requestAnimationFrame(() => document.querySelector('.result-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }

  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#" onClick={(e) => { e.preventDefault(); setView('analyse'); }} aria-label="Nexora home">
            <span className="brand-mark" aria-hidden>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19V5l8 9 8-9v14" /></svg>
            </span>
            <span>
              <span className="brand-name">Nexora</span>
              <span className="brand-sub" style={{ display: 'block' }}>Chaos → clear plan</span>
            </span>
          </a>

          <nav className="main-nav" aria-label="Main">
            <button type="button" className={view === 'analyse' ? 'active' : ''} aria-current={view === 'analyse' ? 'page' : undefined} onClick={() => setView('analyse')}>
              <Sparkles size={16} aria-hidden /><span>Analyse</span>
            </button>
            <button type="button" className={view === 'reports' ? 'active' : ''} aria-current={view === 'reports' ? 'page' : undefined} onClick={() => setView('reports')}>
              <FolderOpen size={16} aria-hidden /><span>Reports{criticalCount > 0 ? ` (${criticalCount})` : ''}</span>
            </button>
            <button type="button" className={view === 'resources' ? 'active' : ''} aria-current={view === 'resources' ? 'page' : undefined} onClick={() => setView('resources')}>
              <LifeBuoy size={16} aria-hidden /><span>Help directory</span>
            </button>
          </nav>

          <span className={`mode-pill ${geminiLive ? '' : 'demo'}`} role="status" aria-label={geminiLive ? 'Live Gemini mode active' : 'Demo mode active'}>
            <span className="pulse-dot" aria-hidden />
            {geminiLive ? 'Live • Gemini AI' : 'Demo mode • local engine'}
          </span>
          <a className="call-btn" href="tel:112" aria-label="Call emergency number 112" style={{ marginLeft: 0 }}>
            <span aria-hidden style={{ fontWeight: 800 }}>112</span> Emergency
          </a>
        </div>
      </header>

      <main id="main" className="wrap">
        {view === 'analyse' && (
          <>
            <div style={{ padding: '26px 0 18px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h1 className="page-title">
                {criticalCount > 0 ? 'Something needs your attention' : 'Report a problem. Get a plan.'}
              </h1>
              <span className="mode-inline">
                {geminiLive ? 'Gemini live' : 'Demo engine'} • {reports.length} saved
              </span>
            </div>

            <SosBar reports={reports} onPickCategory={(text) => { setView('analyse'); setPrefill({ text, nonce: Date.now() }); }} />

            <div className="disclaimer" role="note">
              <AlertTriangle size={19} aria-hidden style={{ flex: 'none', marginTop: 2 }} />
              <span>
                <b>If someone is in immediate danger, call 112 now</b> — don't wait for AI. Nexora triages and organises;
                it never replaces emergency services, and AI output is never treated as a confirmed fact.
                {geminiLive ? '' : ' Demo Mode: results are labelled and the engine runs locally.'}
              </span>
            </div>

            <AnalyzePanel onAnalyzed={handleAnalyzed} latest={latest} prefill={prefill} />
          </>
        )}

        {view === 'reports' && (
          <Suspense fallback={<p role="status" style={{ padding: '30px 0' }}>Loading reports board…</p>}>
            <ReportsBoard reports={reports} onUpdate={setReports} notify={notify} />
          </Suspense>
        )}
        {view === 'resources' && (
          <Suspense fallback={<p role="status" style={{ padding: '30px 0' }}>Loading help directory…</p>}>
            <ResourcesGrid />
          </Suspense>
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div>
            <div><b style={{ color: 'var(--ink)' }}>Emergency:</b> <a href="tel:112">112</a> • Police <a href="tel:100">100</a> • Fire <a href="tel:101">101</a> • Ambulance <a href="tel:108">108</a></div>
            <div>Disaster helpline <a href="tel:1078">1078</a> • Women <a href="tel:181">181</a> • Childline <a href="tel:1098">1098</a> • Seniors <a href="tel:14567">14567</a></div>
          </div>
        </div>
      </footer>

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} aria-hidden style={{ color: '#4ade80', flex: 'none' }} /> {toast}
        </div>
      )}
    </>
  );
}
