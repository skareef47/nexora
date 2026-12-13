import { useEffect, useRef, useState } from 'react';
import { Camera, CloudOff, PhoneCall, RefreshCw, Trash2 } from 'lucide-react';
import type { ReportRecord } from '../types';
import { formatDateTime, telHref } from '../utils';
import { OFFLINE_GUIDES } from '../offlineGuides';
import {
  discardQueued,
  syncPendingReports,
  syncConfigured,
  type SyncItem,
} from '../offlineSync';
import { useImageUpload } from '../hooks';
import { useLanguage } from '../LanguageContext';

interface Props {
  queue: SyncItem[];
  onQueueChange: (items: SyncItem[]) => void;
  onSaveOfflineReport: (text: string, image?: { data: string; mimeType: string; url: string; name: string } | null) => void;
  online: boolean;
  notify: (msg: string) => void;
}

const EMERGENCY_NUMBERS: { label: string; phone: string }[] = [
  { label: '112', phone: '112' },
  { label: '108', phone: '108' },
  { label: '101', phone: '101' },
  { label: '1078', phone: '1078' },
  { label: '100', phone: '100' },
  { label: '181', phone: '181' },
  { label: '1098', phone: '1098' },
  { label: '14567', phone: '14567' },
];

/**
 * Feature 5 UI: Offline Emergency Mode.
 *  - Live connection status + auto-retry when back online
 *  - Create reports fully offline (text + optional photo + GPS label text),
 *    queued locally with stable client ids; sync is idempotent
 *  - Predefined, clearly-labelled offline safety guides (not fresh AI)
 *  - Emergency numbers always available; honest limitations panel
 */
export default function OfflinePanel({ queue, onQueueChange, onSaveOfflineReport, online, notify }: Props) {
  const { lang, strings: s, t } = useLanguage();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(() => {
    try { return localStorage.getItem('nexora-last-sync-v1'); } catch { return null; }
  });
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [guideId, setGuideId] = useState<string>(OFFLINE_GUIDES[0].id);
  const { image, setImage, dragging, setDragging, readImage } = useImageUpload(setError, s);
  const wasOffline = useRef(false);

  const pending = queue.filter((i) => i.status === 'pending');
  const failed = queue.filter((i) => i.status === 'failed');
  const guide = OFFLINE_GUIDES.find((g) => g.id === guideId) ?? OFFLINE_GUIDES[0];

  async function runSync() {
    setSyncing(true);
    try {
      const res = await syncPendingReports();
      if (res.notConfigured) {
        setSyncResult(s.offNotConfigured);
        notify(s.offNotConfigured);
        return;
      }
      onQueueChange(res.remaining);
      if (res.synced.length > 0) {
        const now = new Date().toISOString();
        setLastSyncAt(now);
        try { localStorage.setItem('nexora-last-sync-v1', now); } catch { /* noop */ }
      }
      setSyncResult(t(s.offSyncSummary, { done: res.synced.length, failed: res.failed.length }));
      notify(res.failed.length ? s.offSyncPartial : s.offSyncDone);
    } finally {
      setSyncing(false);
    }
  }

  // Auto-sync shortly after reconnecting (once, when the queue is non-empty).
  useEffect(() => {
    if (online && wasOffline.current && queue.length > 0) {
      const timer = window.setTimeout(() => { void runSync(); }, 1200);
      wasOffline.current = false;
      return () => window.clearTimeout(timer);
    }
    if (!online) wasOffline.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  function handleSave() {
    if (!text.trim() && !image) { setError(s.errorEmpty); return; }
    setError(null);
    onSaveOfflineReport(text.trim(), image);
    setText('');
    setImage(null);
    notify(online ? s.offSavedOnline : s.offSavedOffline);
  }

  function handleDiscard(clientId: string) {
    onQueueChange(discardQueued(clientId));
    notify(s.offDiscardedMsg);
  }

  return (
    <section aria-labelledby="off-title">
      <h2 id="off-title" className="serif section-gap-top no-margin">{s.offTitle}</h2>
      <p className="lead-text-tight">{s.offLead}</p>

      <div className="card" role="status">
        <div className="flex-row-start">
          <CloudOff size={20} aria-hidden className="accent-icon" />
          <div>
            <b>{online ? s.offStatusOnline : s.offStatusOffline}</b>
            <span className="muted-line">
              {online ? s.offOnlineBody : s.offOfflineBody}
            </span>
          </div>
          <span className={`tag margin-left-auto ${online ? 'tag-live' : ''}`}>
            {online ? s.offBadgeOnline : s.offBadgeOffline}
          </span>
        </div>
        <div className="faint-line">
          {t(s.offPendingCount, { n: pending.length })}
          {failed.length > 0 ? ` • ${t(s.offFailedCount, { n: failed.length })}` : ''}
          {lastSyncAt ? ` • ${t(s.offLastSync, { time: formatDateTime(lastSyncAt, lang.locale) })}` : ''}
          {` • ${syncConfigured ? s.offServerReady : s.offServerMissing}`}
        </div>
        {syncResult && <p className="muted-small" role="status">{syncResult}</p>}
        <div className="flex-row-10">
          <button type="button" className="btn btn-dark btn-sm" disabled={syncing || queue.length === 0} onClick={() => void runSync()}>
            <RefreshCw size={14} aria-hidden /> {syncing ? s.offSyncing : s.offSyncNowBtn}
          </button>
          <a className="call-btn" href={telHref('112')} aria-label={`Call 112`}>
            <PhoneCall size={14} aria-hidden /> 112
          </a>
        </div>
      </div>

      <div className="card">
        <h3 className="section-title">{s.offCreateTitle}</h3>
        {error && <div className="alert-region" role="alert">{error}</div>}
        <label htmlFor="offline-text" className="sr-only">{s.offTextLabel}</label>
        <textarea
          id="offline-text"
          className="report-input"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 2000))}
          placeholder={s.offTextPlaceholder}
        />
        {image ? (
          <div className="img-preview">
            <img src={image.url} alt={t(s.uploadedAlt, { name: image.name })} />
            <button type="button" className="img-remove" aria-label={s.removeImage} onClick={() => setImage(null)}><XSmall /></button>
          </div>
        ) : (
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) readImage(f); }}
          >
            <Camera size={24} aria-hidden className="accent-icon" />
            <label htmlFor="offline-image">{s.offAddPhoto}</label>
            <input id="offline-image" className="sr-only-input" type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) readImage(f); e.target.value = ''; }} />
          </div>
        )}
        <p className="helper-text">{online ? s.offSaveOnlineNote : s.offSaveOfflineNote}</p>
        <button type="button" className="btn btn-dark" onClick={handleSave}>{s.offSaveBtn}</button>
      </div>

      {queue.length > 0 && (
        <div className="card" aria-label={s.offQueueTitle}>
          <h3 className="section-title">{s.offQueueTitle}</h3>
          <ul className="intel-list">
            {queue.map((item) => (
              <li key={item.clientId} className="intel-row">
                <div>
                  <b>{item.report.id}</b>
                  <span className="muted-line">
                    {item.status === 'pending' ? s.offStatusPending : s.offStatusFailed} • {t(s.offAttempts, { n: item.attempts })} • {formatDateTime(item.report.createdAt, lang.locale)}
                  </span>
                  <span className="muted-small">{item.report.headline}</span>
                  {item.lastError && <span className="muted-small">{item.lastError}</span>}
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDiscard(item.clientId)}>
                  <Trash2 size={14} aria-hidden /> {s.delete}
                </button>
              </li>
            ))}
          </ul>
          <p className="muted-small">{s.offQueueNote}</p>
        </div>
      )}

      <div className="card">
        <h3 className="section-title">{s.offGuidesTitle}</h3>
        <p className="muted-small">{s.offGuidesNote}</p>
        <div className="filters" role="group" aria-label={s.offGuidesLabel}>
          {OFFLINE_GUIDES.map((g) => (
            <button key={g.id} type="button" className={`filter-btn ${guideId === g.id ? 'active' : ''}`} aria-pressed={guideId === g.id} onClick={() => setGuideId(g.id)}>
              {g.title}
            </button>
          ))}
        </div>
        <ol className="how-list">
          {guide.steps.map((step, i) => <li key={i}>{step}</li>)}
        </ol>
      </div>

      <div className="card">
        <h3 className="section-title">{s.offNumbersTitle}</h3>
        <p className="muted-small">{s.offNumbersNote}</p>
        <div className="flex-row-gap8 wrap">
          {EMERGENCY_NUMBERS.map((n) => (
            <a key={n.phone} className="call-btn" href={telHref(n.phone)} aria-label={`${s.callBtn} ${n.label}`}>
              <PhoneCall size={14} aria-hidden /> {n.label}
            </a>
          ))}
        </div>
      </div>

      <div className="card limitations-card">
        <h3 className="section-title">{s.offLimitsTitle}</h3>
        <ul className="mini-list">
          <li>{s.offLimitAi}</li>
          <li>{s.offLimitAlerts}</li>
          <li>{s.offLimitMaps}</li>
          <li>{s.offLimitCalls}</li>
        </ul>
      </div>
    </section>
  );
}

function XSmall() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
