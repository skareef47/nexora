import { useState } from 'react';
import { Camera, ShieldAlert, Trash2, X } from 'lucide-react';
import type { ReportRecord } from '../types';
import { formatDateTime } from '../utils';
import { assessDamage, DAMAGE_CATEGORIES, DAMAGE_SEVERITIES, type DamageAssessment } from '../damage';
import { addDamageAssessment, removeDamageAssessment } from '../assessmentStore';
import { useImageUpload } from '../hooks';
import { useLanguage } from '../LanguageContext';
import type { UiStrings } from '../strings';

interface Props {
  reports: ReportRecord[];
  assessments: DamageAssessment[];
  onChange: (list: DamageAssessment[]) => void;
  notify: (msg: string) => void;
}

function severityBadge(sev: DamageAssessment['severity'], s: UiStrings): { label: string; color: string } {
  switch (sev) {
    case 'Critical': return { label: s.dmgCritical, color: '#dc2626' };
    case 'Severe': return { label: s.dmgSevere, color: '#ea580c' };
    case 'Moderate': return { label: s.dmgModerate, color: '#ca8a04' };
    case 'Minor': return { label: s.dmgMinor, color: '#16a34a' };
    default: return { label: s.dmgUnknown, color: '#78716c' };
  }
}

function categoryLabel(cat: DamageAssessment['category'], s: UiStrings): string {
  switch (cat) {
    case 'Structural Damage': return s.dmgCatStructural;
    case 'Flood Damage': return s.dmgCatFlood;
    case 'Fire Damage': return s.dmgCatFire;
    case 'Road Damage': return s.dmgCatRoad;
    case 'Infrastructure Damage': return s.dmgCatInfra;
    case 'Agricultural Damage': return s.dmgCatAgri;
    case 'Vehicle Damage': return s.dmgCatVehicle;
    default: return s.dmgCatOther;
  }
}

/**
 * Feature 2 UI: upload a disaster photo → Gemini damage assessment
 * (via proxy, honest local-estimate fallback offline). Every card is
 * labelled preliminary until qualified personnel verify it.
 */
export default function DamageAssessmentPanel({ reports, assessments, onChange, notify }: Props) {
  const { lang, strings: s, t } = useLanguage();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [reportId, setReportId] = useState('');
  const [busy, setBusy] = useState(false);
  const [filterSev, setFilterSev] = useState<string>('All');
  const { image, setImage, dragging, setDragging, readImage } = useImageUpload(setError, s);

  const visible = filterSev === 'All' ? assessments : assessments.filter((a) => a.severity === filterSev);

  async function handleAssess() {
    if (!image) { setError(s.dmgNeedPhoto); return; }
    setBusy(true); setError(null);
    try {
      const result = await assessDamage(image, note, reportId || undefined);
      onChange(addDamageAssessment(assessments, result));
      notify(result.source === 'gemini' ? s.dmgReadyGemini : s.dmgReadyLocal);
    } catch {
      setError(s.dmgFailed);
    } finally {
      setBusy(false);
    }
  }

  function handleRemove(id: string) {
    onChange(removeDamageAssessment(assessments, id));
    notify(s.dmgRemovedMsg);
  }

  return (
    <section aria-labelledby="dmg-title">
      <h2 id="dmg-title" className="serif section-gap-top no-margin">{s.dmgTitle}</h2>
      <p className="lead-text-tight">{s.dmgLead}</p>

      <div className="card">
        <h3 className="section-title"><Camera size={15} aria-hidden /> {s.dmgNewTitle}</h3>
        {error && <div className="alert-region" role="alert">{error}</div>}

        {image ? (
          <div className="img-preview">
            <img src={image.url} alt={t(s.uploadedAlt, { name: image.name })} />
            <button type="button" className="img-remove" aria-label={s.removeImage} onClick={() => setImage(null)}><X size={16} aria-hidden /></button>
          </div>
        ) : (
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) readImage(f); }}
          >
            <Camera size={30} aria-hidden className="accent-icon" />
            <label htmlFor="damage-upload">{s.dmgDropPhoto}</label>
            <p className="no-margin muted-small">{s.dropHint}</p>
            <input id="damage-upload" className="sr-only-input" type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) readImage(f); e.target.value = ''; }} />
          </div>
        )}

        <label htmlFor="damage-note" className="field-label">{s.dmgNoteLabel}</label>
        <textarea
          id="damage-note"
          className="report-input"
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, 600))}
          placeholder={s.dmgNotePlaceholder}
        />

        {reports.length > 0 && (
          <>
            <label htmlFor="damage-report" className="field-label">{s.dmgLinkReport}</label>
            <select id="damage-report" className="status-select damage-select" value={reportId} onChange={(e) => setReportId(e.target.value)}>
              <option value="">{s.dmgNoLink}</option>
              {reports.map((r) => (
                <option key={r.id} value={r.id}>{r.id} — {r.headline}</option>
              ))}
            </select>
          </>
        )}

        <p className="helper-text">{s.dmgDisclaimer}</p>
        <button type="button" className="btn btn-dark" disabled={busy || !image} onClick={() => void handleAssess()}>
          <ShieldAlert size={16} aria-hidden /> {busy ? s.dmgAssessing : s.dmgAssessBtn}
        </button>
      </div>

      <div className="filters" role="group" aria-label={s.dmgFilterLabel}>
        <button type="button" className={`filter-btn ${filterSev === 'All' ? 'active' : ''}`} aria-pressed={filterSev === 'All'} onClick={() => setFilterSev('All')}>{s.fAll}</button>
        {DAMAGE_SEVERITIES.map((sev) => (
          <button key={sev} type="button" className={`filter-btn ${filterSev === sev ? 'active' : ''}`} aria-pressed={filterSev === sev} onClick={() => setFilterSev(sev)}>
            {severityBadge(sev, s).label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="card empty-state"><Camera size={36} aria-hidden className="center-icon" /><h3>{s.dmgEmptyTitle}</h3><p>{s.dmgEmptyBody}</p></div>
      ) : (
        <div className="report-grid">
          {visible.map((a) => {
            const badge = severityBadge(a.severity, s);
            return (
              <article key={a.id} className="card report-card">
                {a.imageUrl && <img src={a.imageUrl} alt={t(s.dmgPhotoAlt, { name: a.imageName ?? a.id })} className="dmg-thumb" />}
                <div className="top">
                  <span className="report-id">{a.id}</span>
                  <span className="urgency-badge urgency-badge-sm" style={{ background: badge.color }}>{badge.label}</span>
                  <span className="cat-badge cat-badge-sm">{categoryLabel(a.category, s)}</span>
                </div>
                <div className="faint-line">
                  {formatDateTime(a.createdAt, lang.locale)} • {a.source === 'gemini' ? s.analysedByGemini : s.dmgLocalBadge} • {t(s.confidencePct, { n: Math.round(a.confidence * 100) })}
                  {a.reportId ? ` • ${a.reportId}` : ''}
                </div>
                <h4 className="section-title section-title-spaced">{s.dmgObservations}</h4>
                <ul className="mini-list">{a.observations.map((o, i) => <li key={i}>{o}</li>)}</ul>
                {a.hazards.length > 0 && (
                  <>
                    <h4 className="section-title section-title-spaced">{s.dmgHazards}</h4>
                    <ul className="mini-list">{a.hazards.map((h, i) => <li key={i}>{h}</li>)}</ul>
                  </>
                )}
                {a.affectedInfrastructure.length > 0 && (
                  <>
                    <h4 className="section-title section-title-spaced">{s.dmgAffected}</h4>
                    <div className="svc-tags">{a.affectedInfrastructure.map((x) => <span key={x} className="tag">{x}</span>)}</div>
                  </>
                )}
                <p className="muted-small"><b>{s.dmgWhy}:</b> {a.severityRationale}</p>
                <p className="muted-small"><b>{s.dmgLimitations}:</b> {a.limitations}</p>
                <p className="damage-prelim"><ShieldAlert size={13} aria-hidden /> {s.dmgPreliminary}{a.verifiedByPersonnel ? ` ${s.dmgVerified}` : ''}</p>
                <div className="report-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleRemove(a.id)}>
                    <Trash2 size={14} aria-hidden /> {s.delete}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="muted-small">{t(s.dmgCategoryCount, { n: DAMAGE_CATEGORIES.length })}</p>
    </section>
  );
}
