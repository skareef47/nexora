import { memo } from 'react';
import { AlertTriangle, Check, CheckCircle2, Clock3, MessageCircle, PhoneCall, User, Volume2 } from 'lucide-react';
import type { Analysis, Urgency } from '../types';
import { URGENCY_META, timeAgo, formatDateTime } from '../utils';
import { matchResources } from '../resources';
import { speak } from '../hooks';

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
  const meta = URGENCY_META[latest.urgency as Urgency];
  const resources = matchResources(latest.category, latest.needs);
  const pct = latest.actionPlan.length ? Math.round((doneSteps.size / latest.actionPlan.length) * 100) : 0;
  const whatsappText = encodeURIComponent(
    `🆘 Nexora Report ${latest.id} — ${latest.headline}\nUrgency: ${latest.urgency.toUpperCase()} | ${latest.category}\n${latest.summary}\n\nAction plan:\n${latest.actionPlan.map((s, i) => `${i + 1}. ${s.title}`).join('\n')}\n\nCall: ${resources.slice(0, 3).map((r) => `${r.name} ${r.phone}`).join(' • ')}\nOriginal: "${latest.originalText}"`,
  );

  return (
    <section className="card result-card" style={{ gridColumn: '1 / -1' }} aria-labelledby="result-title" aria-live="polite">
      <div className="urgency-banner" style={{ background: meta.bg, borderColor: meta.dot }}>
        <span className="urgency-badge" style={{ background: meta.dot }}>
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff', display: 'inline-block' }} />
          {meta.label} • {meta.hi}
        </span>
        <span className="cat-badge">{latest.category}</span>
        <span className="cat-badge"><Clock3 size={13} aria-hidden /> {timeAgo(latest.createdAt)}</span>
        <span className="cat-badge">{latest.source === 'gemini' ? '✦ Analysed by Gemini' : 'Demo engine (configure Gemini proxy for full AI)'}</span>
        <div className="confidence">
          <b>{Math.round(latest.confidence * 100)}%</b>
          <span>Confidence</span>
        </div>
      </div>

      <h3 id="result-title" className="headline">{latest.headline}</h3>
      <p className="summary-text">{latest.summary}</p>
      <div className="meta-line">
        <span><b>ID:</b> {latest.id}</span>
        <span><b>Language:</b> {latest.language === 'hi' ? 'हिंदी' : latest.language === 'mixed' ? 'हिंदी + English' : 'English'}</span>
        {latest.locationHint && <span><b>Location hint:</b> {latest.locationHint}</span>}
        <span><b>Reported:</b> {formatDateTime(latest.createdAt)}</span>
      </div>
      {latest.imageDescription && <p className="summary-text"><b>Image:</b> {latest.imageDescription}</p>}

      <div className="two-col" style={{ marginBottom: 20 }}>
        <div className="mini-box risk">
          <h4><AlertTriangle size={15} aria-hidden /> Risks</h4>
          <ul>{latest.risks.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
        <div className="mini-box need">
          <h4><CheckCircle2 size={15} aria-hidden /> Needs identified</h4>
          <ul>{latest.needs.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
        <h4 className="section-title" style={{ margin: 0 }}>Action plan — tick steps off as you complete them</h4>
        <span className="tag time" role="status">{doneSteps.size}/{latest.actionPlan.length} done ({pct}%)</span>
      </div>
      <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Action plan progress">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <ol className="step-list">
        {latest.actionPlan.map((s, i) => {
          const done = doneSteps.has(i);
          return (
            <li key={i} className={done ? 'step-done' : ''}>
              <button type="button" className={`step-check ${done ? 'checked' : ''}`} aria-pressed={done} aria-label={`${done ? 'Mark step not done' : 'Mark step done'}: ${s.title}`} onClick={() => onToggleStep(i)}>
                {done ? <Check size={16} aria-hidden /> : <span className="step-num" aria-hidden />}
              </button>
              <div className="step-body">
                <h5>{s.title}</h5>
                <p>{s.detail}</p>
                <div className="step-tags">
                  <span className="tag"><User size={11} aria-hidden style={{ verticalAlign: -1 }} /> {s.owner}</span>
                  <span className="tag time"><Clock3 size={11} aria-hidden style={{ verticalAlign: -1 }} /> {s.eta}</span>
                  {done && <span className="tag done-tag"><Check size={11} aria-hidden style={{ verticalAlign: -1 }} /> Done</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {pct === 100 && latest.actionPlan.length > 0 && (
        <p role="status" className="all-done">🎉 All steps complete — open this case in Reports and mark it Resolved.</p>
      )}

      <h4 className="section-title" style={{ marginTop: 22 }}>Who to call now — verified numbers</h4>
      <div>
        {resources.map((r) => (
          <div className="contact-row" key={r.phone + r.name}>
            <PhoneCall size={18} aria-hidden style={{ color: '#16a34a', flex: 'none' }} />
            <span>
              <span className="svc">{r.name}</span>
              <span className="num"> — {r.phone} • {r.area}</span>
            </span>
            <a className="call-btn" href={`tel:${r.phone.replace(/[^0-9+]/g, '')}`} aria-label={`Call ${r.name} on ${r.phone}`}><PhoneCall size={14} aria-hidden /> Call</a>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 20, alignItems: 'center' }}>
        <button type="button" className="btn btn-dark btn-sm" onClick={() => speak(`${latest.headline}. ${latest.summary}`)}><Volume2 size={15} aria-hidden /> Listen to summary</button>
        <a className="btn btn-ghost btn-sm whatsapp-btn" href={`https://wa.me/?text=${whatsappText}`} target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden /> Share on WhatsApp</a>
        <a className="btn btn-ghost btn-sm" href="#reports">Saved to Reports — view board ↓</a>
        <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: 'var(--teal)' }}><CheckCircle2 size={15} aria-hidden /> Auto-saved on this device</span>
      </div>
    </section>
  );
}

export default memo(LatestResult);
