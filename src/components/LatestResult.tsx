import { memo } from 'react';
import { AlertTriangle, Check, CheckCircle2, Clock3, MessageCircle, PhoneCall, User, Volume2 } from 'lucide-react';
import type { Analysis } from '../types';
import { URGENCY_META, timeAgo, formatDateTime, telHref } from '../utils';
import { matchResources } from '../resources';
import { buildWhatsAppText } from '../reportText';
import { speak } from '../hooks';
import { useLanguage } from '../LanguageContext';

interface Props {
  latest: Analysis;
  doneSteps: Set<number>;
  onToggleStep: (i: number) => void;
}

/**
 * The analysis result card: urgency banner, risks/needs, tick-off action
 * plan with progress, verified call list, WhatsApp share + read-aloud.
 */
function LatestResult({ latest, doneSteps, onToggleStep }: Props) {
  const { lang, langId, strings: s, t } = useLanguage();
  const meta = URGENCY_META[latest.urgency];
  const resources = matchResources(latest.category, latest.needs);
  const pct = latest.actionPlan.length ? Math.round((doneSteps.size / latest.actionPlan.length) * 100) : 0;
  const whatsappText = buildWhatsAppText(latest, resources.slice(0, 3).map((r) => `${r.name} ${r.phone}`), s);
  const languageLabel = latest.language === 'hi' ? s.langHi : latest.language === 'mixed' ? s.langMixed : s.langEn;
  const urgencyLabel = langId === 'en' ? `${meta.label} • ${meta.hi}` : meta.label;

  return (
    <section className="card result-card" aria-labelledby="result-title" aria-live="polite">
      <div className="urgency-banner" style={{ background: meta.bg, borderColor: meta.dot }}>
        <span className="urgency-badge" style={{ background: meta.dot }}>
          <span aria-hidden className="urgency-dot" />
          {urgencyLabel}
        </span>
        <span className="cat-badge">{latest.category}</span>
        <span className="cat-badge"><Clock3 size={13} aria-hidden /> {timeAgo(latest.createdAt, s)}</span>
        <span className="cat-badge">{latest.source === 'gemini' ? s.analysedByGemini : s.demoEngineBadge}</span>
        <div className="confidence">
          <b>{Math.round(latest.confidence * 100)}%</b>
          <span>{s.confidence}</span>
        </div>
      </div>

      <h3 id="result-title" className="headline">{latest.headline}</h3>
      <p className="summary-text">{latest.summary}</p>
      <div className="meta-line">
        <span><b>{s.metaId}:</b> {latest.id}</span>
        <span><b>{s.metaLanguage}:</b> {languageLabel}</span>
        {latest.locationHint && <span><b>{s.metaLocationHint}:</b> {latest.locationHint}</span>}
        <span><b>{s.metaReported}:</b> {formatDateTime(latest.createdAt, lang.locale)}</span>
      </div>
      {latest.imageDescription && <p className="summary-text"><b>{s.metaImage}:</b> {latest.imageDescription}</p>}

      <div className="two-col two-col-spaced">
        <div className="mini-box risk">
          <h4><AlertTriangle size={15} aria-hidden /> {s.risks}</h4>
          <ul>{latest.risks.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
        <div className="mini-box need">
          <h4><CheckCircle2 size={15} aria-hidden /> {s.needsIdentified}</h4>
          <ul>{latest.needs.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </div>
      </div>

      <div className="flex-row">
        <h4 className="section-title no-margin">{s.actionPlanTitle}</h4>
        <span className="tag time" role="status">{t(s.progressDone, { done: doneSteps.size, total: latest.actionPlan.length, pct })}</span>
      </div>
      <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={s.progressAria}>
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <ol className="step-list">
        {latest.actionPlan.map((step, i) => {
          const done = doneSteps.has(i);
          return (
            <li key={i} className={done ? 'step-done' : ''}>
              <button type="button" className={`step-check ${done ? 'checked' : ''}`} aria-pressed={done} aria-label={`${done ? s.markNotDone : s.markDone}: ${step.title}`} onClick={() => onToggleStep(i)}>
                {done ? <Check size={16} aria-hidden /> : <span className="step-num" aria-hidden />}
              </button>
              <div className="step-body">
                <h5>{step.title}</h5>
                <p>{step.detail}</p>
                <div className="step-tags">
                  <span className="tag"><User size={11} aria-hidden className="small-icon" /> {step.owner}</span>
                  <span className="tag time"><Clock3 size={11} aria-hidden className="small-icon" /> {step.eta}</span>
                  {done && <span className="tag done-tag"><Check size={11} aria-hidden className="small-icon" /> {s.done}</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {pct === 100 && latest.actionPlan.length > 0 && (
        <p role="status" className="all-done">{s.allStepsDone}</p>
      )}

      <h4 className="section-title section-gap-top">{s.whoToCall}</h4>
      <div>
        {resources.map((r) => (
          <div className="contact-row" key={r.phone + r.name}>
            <PhoneCall size={18} aria-hidden className="contact-icon" />
            <span>
              <span className="svc">{r.name}</span>
              <span className="num"> — {r.phone} • {r.area}</span>
            </span>
            <a className="call-btn" href={telHref(r.phone)} aria-label={langId === 'en' ? `Call ${r.name} on ${r.phone}` : `${s.callBtn} ${r.name} • ${r.phone}`}><PhoneCall size={14} aria-hidden /> {s.callBtn}</a>
          </div>
        ))}
      </div>

      <div className="flex-row-10">
        <button type="button" className="btn btn-dark btn-sm" onClick={() => speak(`${latest.headline}. ${latest.summary}`, lang.locale)}><Volume2 size={15} aria-hidden /> {s.listenSummary}</button>
        <a className="btn btn-ghost btn-sm whatsapp-btn" href={`https://wa.me/?text=${whatsappText}`} target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden /> {s.shareWhatsApp}</a>
        <a className="btn btn-ghost btn-sm" href="#reports">{s.savedViewBoard}</a>
        <span role="status" className="autosave-note"><CheckCircle2 size={15} aria-hidden /> {s.autoSaved}</span>
      </div>
    </section>
  );
}

export default memo(LatestResult);
