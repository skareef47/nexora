import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { AlertTriangle, Camera, CheckCircle2, CloudOff, FolderOpen, LifeBuoy, Map as MapIcon, Megaphone, Sparkles, Users } from 'lucide-react';
import AnalyzePanel from './components/AnalyzePanel';
import SosBar from './components/SosBar';
import ReportModal from './components/ReportModal';
import { LanguageProvider, useLanguage } from './LanguageContext';
import { loadReports, saveReports } from './store';
import { analyzeLocally } from './demoEngine';
import { loadDamageAssessments, saveDamageAssessments } from './assessmentStore';
import type { DamageAssessment } from './damage';
import { enqueueReport, loadSyncQueue, type SyncItem } from './offlineSync';
import { useOnlineStatus, usePendingSyncCount } from './useOnline';
import { buildShareText, downloadTextFile } from './reportText';
import { formatDateTime } from './utils';
import type { Analysis, ReportRecord } from './types';
import './styles.css';

// Reports board + help directory + advanced intelligence screens load on demand.
const ReportsBoard = lazy(() => import('./components/ReportsBoard'));
const ResourcesGrid = lazy(() => import('./components/ResourcesGrid'));
const IncidentIntel = lazy(() => import('./components/IncidentIntel'));
const DamageAssessmentPanel = lazy(() => import('./components/DamageAssessmentPanel'));
const DisasterMap = lazy(() => import('./components/DisasterMap'));
const PublicAlerts = lazy(() => import('./components/PublicAlerts'));
const OfflinePanel = lazy(() => import('./components/OfflinePanel'));

type View = 'analyse' | 'reports' | 'resources' | 'incidents' | 'damage' | 'map' | 'alerts' | 'offline';

function AppShell() {
  const { lang, strings: s, t } = useLanguage();
  const [view, setView] = useState<View>('analyse');
  const [reports, setReports] = useState<ReportRecord[]>(() => loadReports());
  const [latest, setLatest] = useState<Analysis | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<{ text: string; nonce: number } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const online = useOnlineStatus();
  const pendingCount = usePendingSyncCount();
  const [assessments, setAssessments] = useState<DamageAssessment[]>(() => loadDamageAssessments());
  const [queue, setQueue] = useState<SyncItem[]>(() => loadSyncQueue());
  const [openReportId, setOpenReportId] = useState<string | null>(null);
  const [capturedGeo, setCapturedGeo] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);

  useEffect(() => { saveReports(reports); }, [reports]);
  useEffect(() => { saveDamageAssessments(assessments); }, [assessments]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const criticalCount = useMemo(() => reports.filter((r) => r.urgency === 'critical' && r.status !== 'Resolved').length, [reports]);
  const openReport = reports.find((r) => r.id === openReportId) ?? null;

  function notify(msg: string) {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }

  function handleAnalyzed(a: Analysis) {
    setLatest(a);
    const record: ReportRecord = {
      ...a,
      status: 'Open',
      starred: a.urgency === 'critical',
      reporter: s.reporterYou,
      geo: capturedGeo ?? undefined,
    };
    setReports((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
    setCapturedGeo(null);
    // Queue for sync too — offline reports are never silently lost.
    setQueue(enqueueReport(record));
    notify(a.source === 'gemini' ? s.toastGemini : s.toastDemo);
    requestAnimationFrame(() => document.querySelector('.result-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }

  function handleSaveOfflineReport(text: string, image?: { data: string; mimeType: string; url: string; name: string } | null) {
    const analysis = analyzeLocally(text, image ? `Photo: ${image.name}` : undefined);
    const record: ReportRecord = {
      ...analysis,
      status: 'Open',
      starred: analysis.urgency === 'critical',
      reporter: s.reporterYou,
      geo: capturedGeo ?? undefined,
    };
    setReports((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
    setQueue(enqueueReport(record));
    setCapturedGeo(null);
  }

  function openFullReport(r: ReportRecord) {
    setOpenReportId(r.id);
  }

  async function shareFromModal(r: ReportRecord) {
    const text = buildShareText(r, (iso) => formatDateTime(iso, lang.locale), s);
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
        notify(s.notifyDownloaded);
      }
    }
  }

  const navButton = (id: View, label: string, Icon: typeof Sparkles, badge?: number) => (
    <button
      key={id}
      type="button"
      className={view === id ? 'active' : ''}
      aria-current={view === id ? 'page' : undefined}
      onClick={() => setView(id)}
    >
      <Icon size={16} aria-hidden />
      <span>
        {label}
        {badge && badge > 0 ? ` (${badge})` : ''}
      </span>
    </button>
  );

  return (
    <>
      <a className="skip-link" href="#main">{s.skipLink}</a>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#" onClick={(e) => { e.preventDefault(); setView('analyse'); }} aria-label={s.brandHome}>
            <span className="brand-mark" aria-hidden>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19V5l8 9 8-9v14" /></svg>
            </span>
            <span>
              <span className="brand-name">Nexora</span>
              <span className="brand-sub">{s.brandTagline}</span>
            </span>
          </a>

          <nav className="main-nav" aria-label={s.navMain}>
            {navButton('analyse', s.navAnalyse, Sparkles)}
            {navButton('reports', s.navReports, FolderOpen, criticalCount)}
            {navButton('resources', s.navResources, LifeBuoy)}
            {navButton('incidents', s.navIncidents, Users)}
            {navButton('damage', s.navDamage, Camera)}
            {navButton('map', s.navMap, MapIcon)}
            {navButton('alerts', s.navAlerts, Megaphone)}
            {navButton('offline', s.navOffline, CloudOff, pendingCount)}
          </nav>

          {!online && (
            <span className="tag tag-live" role="status">
              <CloudOff size={12} aria-hidden /> {s.offlineModeActive}
            </span>
          )}
          <a className="call-btn" href="tel:112" aria-label={s.headerEmergencyAria}>
            <span className="nowrap-800" aria-hidden>112</span> {s.headerEmergency}
          </a>
        </div>
      </header>

      {!online && (
        <div className="offline-banner" role="status">
          <CloudOff size={16} aria-hidden /> {s.offlineBanner}
        </div>
      )}

      <main id="main" className="wrap">
        {view === 'analyse' && (
          <>
            <div className="page-head">
              <h1 className="page-title">
                {criticalCount > 0 ? s.titleAttention : s.titleReport}
              </h1>
              <span className="mode-inline">
                {t(s.savedCount, { n: reports.length })}
              </span>
            </div>

            <SosBar reports={reports} onPickExample={(text) => { setView('analyse'); setPrefill({ text, nonce: Date.now() }); }}>
              <div className="disclaimer" role="note">
                <AlertTriangle size={19} aria-hidden className="alert-icon" />
                <span>
                  <b>{s.dangerTitle}</b>{s.dangerBody}
                </span>
              </div>

              <AnalyzePanel
                onAnalyzed={handleAnalyzed}
                latest={latest}
                prefill={prefill}
                onLocationCaptured={(geo) => setCapturedGeo(geo)}
              />
            </SosBar>
          </>
        )}

        {view === 'reports' && (
          <Suspense fallback={<p role="status" className="loading-note">{s.loadingReports}</p>}>
            <ReportsBoard reports={reports} onUpdate={setReports} notify={notify} />
          </Suspense>
        )}
        {view === 'resources' && (
          <Suspense fallback={<p role="status" className="loading-note">{s.loadingResources}</p>}>
            <ResourcesGrid />
          </Suspense>
        )}
        {view === 'incidents' && (
          <Suspense fallback={<p role="status" className="loading-note">{s.loadingIncidents}</p>}>
            <IncidentIntel reports={reports} onUpdate={setReports} onOpenReport={openFullReport} notify={notify} />
          </Suspense>
        )}
        {view === 'damage' && (
          <Suspense fallback={<p role="status" className="loading-note">{s.loadingDamage}</p>}>
            <DamageAssessmentPanel reports={reports} assessments={assessments} onChange={setAssessments} notify={notify} />
          </Suspense>
        )}
        {view === 'map' && (
          <Suspense fallback={<p role="status" className="loading-note">{s.loadingMap}</p>}>
            <DisasterMap reports={reports} onOpenReport={openFullReport} />
          </Suspense>
        )}
        {view === 'alerts' && (
          <Suspense fallback={<p role="status" className="loading-note">{s.loadingAlerts}</p>}>
            <PublicAlerts notify={notify} />
          </Suspense>
        )}
        {view === 'offline' && (
          <Suspense fallback={<p role="status" className="loading-note">{s.loadingOffline}</p>}>
            <OfflinePanel
              queue={queue}
              onQueueChange={setQueue}
              onSaveOfflineReport={handleSaveOfflineReport}
              online={online}
              notify={notify}
            />
          </Suspense>
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner footer-links">
          <div>
            <div><b className="footer-ink">{s.footerEmergency}</b> <a href="tel:112">112</a> • {s.footerPolice} <a href="tel:100">100</a> • {s.footerFire} <a href="tel:101">101</a> • {s.footerAmbulance} <a href="tel:108">108</a></div>
            <div>{s.footerDisaster} <a href="tel:1078">1078</a> • {s.footerWomen} <a href="tel:181">181</a> • {s.footerChildline} <a href="tel:1098">1098</a> • {s.footerSeniors} <a href="tel:14567">14567</a></div>
          </div>
        </div>
      </footer>

      {openReport && (
        <ReportModal
          report={openReport}
          onClose={() => setOpenReportId(null)}
          onDownload={(r) => {
            downloadTextFile(`${r.id}-nexora-report.txt`, buildShareText(r, (iso) => formatDateTime(iso, lang.locale), s));
            notify(s.notifyDownloaded);
          }}
          onShare={(r) => void shareFromModal(r)}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} aria-hidden className="toast-icon" /> {toast}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppShell />
    </LanguageProvider>
  );
}
