import { useMemo, useState } from 'react';
import { BellRing, MapPin, Megaphone, Send, XCircle } from 'lucide-react';
import {
  ALERT_CATEGORIES,
  alertsForLocation,
  appendAudit,
  expireAlerts,
  getLocationOptIn,
  isWithinAlert,
  loadAlerts,
  loadAuditLog,
  makeAlertId,
  saveAlerts,
  setLocationOptIn,
  validateAlertInput,
  type PublicAlert,
} from '../alerts';
import { formatDateTime } from '../utils';
import { useLanguage } from '../LanguageContext';

interface Props {
  notify: (msg: string) => void;
}

type Draft = {
  title: string;
  category: PublicAlert['category'];
  description: string;
  severity: PublicAlert['severity'];
  lat: string;
  lng: string;
  areaLabel: string;
  radiusKm: string;
  instructions: string;
  authority: string;
  expiresInHours: string;
};

const EMPTY_DRAFT: Draft = {
  title: '',
  category: 'General Public Safety',
  description: '',
  severity: 'high',
  lat: '',
  lng: '',
  areaLabel: '',
  radiusKm: '10',
  instructions: '',
  authority: '',
  expiresInHours: '6',
};

const SEVERITY_VALUES: PublicAlert['severity'][] = ['critical', 'high', 'medium', 'low'];

/**
 * Feature 4 UI: geo-targeted public alerts.
 * Coordinator tools (create/preview/publish/cancel, audit log) + the public
 * in-app alert feed. Delivery is honestly in-app only: no push/SMS/email
 * provider is configured, and the UI says so instead of faking delivery.
 * Location is used only with explicit opt-in, on this device.
 */
export default function PublicAlerts({ notify }: Props) {
  const { lang, strings: s, t } = useLanguage();
  const [alerts, setAlerts] = useState<PublicAlert[]>(() => expireAlerts(loadAlerts()).alerts);
  const [audit, setAudit] = useState(() => loadAuditLog());
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [optIn, setOptIn] = useState(() => getLocationOptIn());
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [locBusy, setLocBusy] = useState(false);

  const activeAlerts = useMemo(() => alerts.filter((a) => a.status === 'active'), [alerts]);
  const mine = useMemo(
    () => (optIn && userLoc ? alertsForLocation(alerts, userLoc) : []),
    [alerts, optIn, userLoc],
  );

  function persist(next: PublicAlert[]) {
    saveAlerts(next);
    setAlerts(next);
  }

  function auditLog(action: 'created' | 'published' | 'updated' | 'cancelled' | 'expired', id: string) {
    setAudit(appendAudit({ alertId: id, action, at: new Date().toISOString(), by: s.alertsYouLabel }));
  }

  function setField<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function parseDraft(): PublicAlert | string {
    const lat = Number(draft.lat);
    const lng = Number(draft.lng);
    const radiusKm = Number(draft.radiusKm);
    const expiresAt = new Date(Date.now() + Math.max(0.25, Number(draft.expiresInHours) || 6) * 3600_000).toISOString();
    const err = validateAlertInput({ title: draft.title, description: draft.description, lat, lng, radiusKm, expiresAt });
    if (err) return err;
    return {
      id: editingId ?? makeAlertId(),
      title: draft.title.trim(),
      category: draft.category,
      description: draft.description.trim(),
      severity: draft.severity,
      lat,
      lng,
      areaLabel: draft.areaLabel.trim() || `${lat.toFixed(2)}, ${lng.toFixed(2)}`,
      radiusKm,
      safetyInstructions: draft.instructions.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 6),
      issuingAuthority: draft.authority.trim() || s.alertsDefaultAuthority,
      status: 'draft',
      issuedAt: new Date().toISOString(),
      expiresAt,
      createdAt: new Date().toISOString(),
    };
  }

  function handleSaveDraft() {
    const parsed = parseDraft();
    if (typeof parsed === 'string') { setError(parsed); return; }
    setError(null);
    const next = editingId
      ? alerts.map((a) => (a.id === parsed.id ? { ...parsed, status: a.status === 'active' ? 'active' as const : 'draft' as const, createdAt: a.createdAt } : a))
      : [parsed, ...alerts];
    persist(next);
    auditLog(editingId ? 'updated' : 'created', parsed.id);
    notify(editingId ? s.alertsUpdatedMsg : s.alertsDraftMsg);
    if (!editingId) { setDraft(EMPTY_DRAFT); }
    setEditingId(null);
  }

  function handlePublish(id: string) {
    const next = alerts.map((a) => (a.id === id ? { ...a, status: 'active' as const, issuedAt: new Date().toISOString() } : a));
    persist(next);
    auditLog('published', id);
    notify(s.alertsPublishedMsg);
  }

  function handleCancel(id: string) {
    const next = alerts.map((a) => (a.id === id ? { ...a, status: 'cancelled' as const } : a));
    persist(next);
    auditLog('cancelled', id);
    notify(s.alertsCancelledMsg);
  }

  function handleEdit(a: PublicAlert) {
    setEditingId(a.id);
    setDraft({
      title: a.title,
      category: a.category,
      description: a.description,
      severity: a.severity,
      lat: String(a.lat),
      lng: String(a.lng),
      areaLabel: a.areaLabel,
      radiusKm: String(a.radiusKm),
      instructions: a.safetyInstructions.join('\n'),
      authority: a.issuingAuthority,
      expiresInHours: String(Math.max(1, Math.round((new Date(a.expiresAt).getTime() - Date.now()) / 3600_000))),
    });
    document.getElementById('alert-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) { setError(s.alertsGeoUnsupported); return; }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setDraft((d) => ({ ...d, lat: pos.coords.latitude.toFixed(5), lng: pos.coords.longitude.toFixed(5) }));
        setLocBusy(false);
        setError(null);
      },
      () => { setLocBusy(false); setError(s.alertsGeoDenied); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function toggleOptIn(next: boolean) {
    setOptIn(next);
    setLocationOptIn(next);
    if (next && !userLoc) handleUseMyLocation();
    if (!next) setUserLoc(null);
  }

  const severityLabel = (sev: PublicAlert['severity']) =>
    sev === 'critical' ? s.fCritical : sev === 'high' ? s.alertsSeverityHigh : sev === 'medium' ? s.alertsSeverityMedium : s.alertsSeverityLow;

  return (
    <section aria-labelledby="alerts-title">
      <h2 id="alerts-title" className="serif section-gap-top no-margin">{s.alertsTitle}</h2>
      <p className="lead-text-tight">{s.alertsLead}</p>

      {mine.length > 0 && (
        <div className="card alerts-mine" role="region" aria-label={s.alertsForYou}>
          <h3 className="section-title"><BellRing size={15} aria-hidden /> {s.alertsForYou}</h3>
          {mine.map((a) => (
            <article key={a.id} className="alert-card">
              <b>{a.title}</b>
              <span className="muted-line">{a.category} • {severityLabel(a.severity)} • {a.areaLabel} • {s.alertsExpires} {formatDateTime(a.expiresAt, lang.locale)}</span>
              <p>{a.description}</p>
              {a.safetyInstructions.length > 0 && <ul className="mini-list">{a.safetyInstructions.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              <span className="muted-small">{s.alertsIssuedBy} {a.issuingAuthority}</span>
            </article>
          ))}
        </div>
      )}

      <div className="card">
        <h3 className="section-title"><MapPin size={15} aria-hidden /> {s.alertsLocationTitle}</h3>
        <label className="check-row">
          <input type="checkbox" checked={optIn} onChange={(e) => toggleOptIn(e.target.checked)} />
          <span>{s.alertsOptIn}</span>
        </label>
        <p className="muted-small">{s.alertsOptInNote}</p>
        <button type="button" className="btn btn-ghost btn-sm" disabled={locBusy} onClick={handleUseMyLocation}>
          <MapPin size={14} aria-hidden /> {locBusy ? s.locating : s.alertsUseMyLocation}
        </button>
        {userLoc && <span className="tag">{t(s.alertsYourArea, { lat: userLoc.lat.toFixed(3), lng: userLoc.lng.toFixed(3) })}</span>}
      </div>

      <div className="card">
        <h3 className="section-title"><Megaphone size={15} aria-hidden /> {s.alertsCreateTitle}</h3>
        {error && <div className="alert-region" role="alert">{error}</div>}
        <form
          onSubmit={(e) => { e.preventDefault(); handleSaveDraft(); }}
        >
          <label htmlFor="alert-title" className="field-label">{s.alertsFieldTitle}</label>
          <input id="alert-title" className="search-input wide-input" value={draft.title} onChange={(e) => setField('title', e.target.value)} placeholder={s.alertsTitlePlaceholder} />

          <label htmlFor="alert-category" className="field-label">{s.alertsFieldCategory}</label>
          <select id="alert-category" className="status-select wide-input" value={draft.category} onChange={(e) => setField('category', e.target.value as Draft['category'])}>
            {ALERT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          <label htmlFor="alert-desc" className="field-label">{s.alertsFieldDescription}</label>
          <textarea id="alert-desc" className="report-input" value={draft.description} onChange={(e) => setField('description', e.target.value.slice(0, 800))} placeholder={s.alertsDescPlaceholder} />

          <label htmlFor="alert-severity" className="field-label">{s.alertsFieldSeverity}</label>
          <select id="alert-severity" className="status-select wide-input" value={draft.severity} onChange={(e) => setField('severity', e.target.value as Draft['severity'])}>
            {SEVERITY_VALUES.map((v) => <option key={v} value={v}>{severityLabel(v)}</option>)}
          </select>

          <div className="two-col">
            <div>
              <label htmlFor="alert-lat" className="field-label">{s.alertsFieldLat}</label>
              <input id="alert-lat" className="search-input wide-input" inputMode="decimal" value={draft.lat} onChange={(e) => setField('lat', e.target.value)} placeholder="28.6139" />
            </div>
            <div>
              <label htmlFor="alert-lng" className="field-label">{s.alertsFieldLng}</label>
              <input id="alert-lng" className="search-input wide-input" inputMode="decimal" value={draft.lng} onChange={(e) => setField('lng', e.target.value)} placeholder="77.2090" />
            </div>
          </div>

          <label htmlFor="alert-area" className="field-label">{s.alertsFieldArea}</label>
          <input id="alert-area" className="search-input wide-input" value={draft.areaLabel} onChange={(e) => setField('areaLabel', e.target.value)} placeholder={s.alertsAreaPlaceholder} />

          <div className="two-col">
            <div>
              <label htmlFor="alert-radius" className="field-label">{s.alertsFieldRadius}</label>
              <input id="alert-radius" className="search-input wide-input" inputMode="decimal" value={draft.radiusKm} onChange={(e) => setField('radiusKm', e.target.value)} />
            </div>
            <div>
              <label htmlFor="alert-expires" className="field-label">{s.alertsFieldExpires}</label>
              <input id="alert-expires" className="search-input wide-input" inputMode="numeric" value={draft.expiresInHours} onChange={(e) => setField('expiresInHours', e.target.value)} />
            </div>
          </div>

          <label htmlFor="alert-instructions" className="field-label">{s.alertsFieldInstructions}</label>
          <textarea id="alert-instructions" className="report-input" value={draft.instructions} onChange={(e) => setField('instructions', e.target.value.slice(0, 600))} placeholder={s.alertsInstructionsPlaceholder} />

          <label htmlFor="alert-authority" className="field-label">{s.alertsFieldAuthority}</label>
          <input id="alert-authority" className="search-input wide-input" value={draft.authority} onChange={(e) => setField('authority', e.target.value)} placeholder={s.alertsAuthorityPlaceholder} />

          <p className="helper-text">{s.alertsDeliveryNote}</p>
          <div className="flex-row-10">
            <button type="submit" className="btn btn-dark"><Send size={15} aria-hidden /> {editingId ? s.alertsUpdateBtn : s.alertsSaveDraftBtn}</button>
            {editingId && (
              <button type="button" className="btn btn-ghost" onClick={() => { setEditingId(null); setDraft(EMPTY_DRAFT); }}>{s.clear}</button>
            )}
            <button type="button" className="btn btn-ghost" onClick={handleUseMyLocation} disabled={locBusy}>
              <MapPin size={15} aria-hidden /> {s.alertsUseMyLocation}
            </button>
          </div>
        </form>
      </div>

      <h3 className="section-title section-title-spaced">{s.alertsManageTitle}</h3>
      {alerts.length === 0 ? (
        <div className="card empty-state"><Megaphone size={34} aria-hidden className="center-icon" /><h3>{s.alertsEmptyTitle}</h3><p>{s.alertsEmptyBody}</p></div>
      ) : (
        <div className="report-grid">
          {alerts.map((a) => (
            <article key={a.id} className="card report-card">
              <div className="top">
                <span className="report-id">{a.id}</span>
                <span className={`tag ${a.status === 'active' ? 'tag-live' : ''}`}>{a.status === 'active' ? s.alertsStatusActive : a.status === 'draft' ? s.alertsStatusDraft : a.status === 'cancelled' ? s.alertsStatusCancelled : s.alertsStatusExpired}</span>
                <span className="cat-badge cat-badge-sm">{a.category}</span>
              </div>
              <h3>{a.title}</h3>
              <p>{a.description}</p>
              <div className="faint-line">
                {a.areaLabel} • {t(s.alertsRadiusKm, { n: a.radiusKm })} • {severityLabel(a.severity)}
                <br />
                {s.alertsIssuedAt} {formatDateTime(a.issuedAt, lang.locale)} • {s.alertsExpires} {formatDateTime(a.expiresAt, lang.locale)}
              </div>
              {a.safetyInstructions.length > 0 && <ul className="mini-list">{a.safetyInstructions.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              {userLoc && a.status === 'active' && (
                <p className="muted-small">{isWithinAlert(a, userLoc.lat, userLoc.lng) ? s.alertsYouAreInside : s.alertsYouAreOutside}</p>
              )}
              <p className="muted-small">{s.alertsIssuedBy} {a.issuingAuthority}</p>
              <div className="report-actions">
                {a.status === 'draft' && (
                  <button type="button" className="btn btn-dark btn-sm" onClick={() => handlePublish(a.id)}><Send size={14} aria-hidden /> {s.alertsPublishBtn}</button>
                )}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleEdit(a)}>{s.alertsEditBtn}</button>
                {(a.status === 'draft' || a.status === 'active') && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleCancel(a.id)}><XCircle size={14} aria-hidden /> {s.alertsCancelBtn}</button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {activeAlerts.length > 0 && <p className="muted-small">{t(s.alertsActiveCount, { n: activeAlerts.length })}</p>}

      <details className="card audit-card">
        <summary>{s.alertsAuditTitle}</summary>
        {audit.length === 0 ? <p className="muted-small">{s.alertsAuditEmpty}</p> : (
          <ul className="mini-list">
            {audit.slice(0, 20).map((e, i) => (
              <li key={i}>{formatDateTime(e.at, lang.locale)} — {e.alertId} • {e.action} • {e.by}</li>
            ))}
          </ul>
        )}
      </details>
    </section>
  );
}
