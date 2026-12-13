import { createElement, useMemo, type ReactNode } from 'react';
import { Ambulance, Baby, Flame, Globe, HeartHandshake, ShieldAlert, ShieldCheck, Siren, Waves } from 'lucide-react';
import type { ReportRecord } from '../types';
import { URGENCIES } from '../types';
import { URGENCY_META } from '../utils';
import { SUPPORTED_LANGUAGES } from '../languages';
import { useLanguage } from '../LanguageContext';
import type { LanguageId } from '../strings';

/**
 * Language-independent tile data (phone numbers are never translated).
 * Labels/subs come from the selected language in languages.ts, index-aligned.
 */
const TILE_META = [
  { phone: '112', icon: Siren, tint: 'rgba(220,38,38,0.16)', color: '#b91c1c' },
  { phone: '108', icon: Ambulance, tint: 'rgba(22,163,74,0.15)', color: '#15803d' },
  { phone: '101', icon: Flame, tint: 'rgba(234,88,12,0.16)', color: '#c2410c' },
  { phone: '1078', icon: Waves, tint: 'rgba(37,99,235,0.14)', color: '#1d4ed8' },
  { phone: '181', icon: ShieldAlert, tint: 'rgba(190,24,93,0.13)', color: '#be185d' },
  { phone: '1098', icon: Baby, tint: 'rgba(232,80,26,0.14)', color: '#c2410c' },
];

const EXAMPLES: { suffix: string; text: string }[] = [
  { suffix: 'English', text: 'Children are stuck near the school, roads are blocked and water levels are rising. We need a rescue boat urgently.' },
  { suffix: 'हिंदी', text: 'हमारे क्षेत्र में बाढ़ का पानी घरों में घुस गया है, बुजुर्ग और बच्चे फंसे हैं। तुरंत मदद चाहिए।' },
  { suffix: 'English', text: 'Fire and thick smoke on the second floor of our apartment building. People are evacuating via stairs, one elderly woman is still inside.' },
  { suffix: 'English', text: 'About 40 families displaced after heavy rain, we need drinking water, food packets and a shelter space tonight.' },
];

const HINDI_EXAMPLE_TEXT = 'हमारे गाँव में बाढ़ आ गई है, पानी घरों में घुस रहा है और बुजुर्ग फंसे हैं। तुरंत मदद चाहिए।';
const ENGLISH_EXAMPLE_TEXT = 'Roads blocked, water rising near the market. Children cannot reach school. Need rescue and drinking water.';

interface Props {
  reports: ReportRecord[];
  onPickExample: (sampleText: string) => void;
  children?: ReactNode;
}

/**
 * The single side panel: language selector, quick calls, impact dashboard,
 * one-tap examples and how-it-works — everything fits inside this one panel.
 * The main column next to it holds only the report form + result.
 */
export default function SosBar({ reports, onPickExample, children }: Props) {
  const { lang, langId, setLangId, strings: s } = useLanguage();

  const stats = useMemo(() => {
    const byUrgency = Object.fromEntries(URGENCIES.map((u) => [u, 0])) as Record<string, number>;
    const byCategory = new Map<string, number>();
    for (const r of reports) {
      byUrgency[r.urgency] = (byUrgency[r.urgency] ?? 0) + 1;
      byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + 1);
    }
    const topCategory = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
    const resolved = reports.filter((r) => r.status === 'Resolved').length;
    const maxUrgency = Math.max(1, ...URGENCIES.map((u) => byUrgency[u] ?? 0));
    return { byUrgency, topCategory, resolved, maxUrgency };
  }, [reports]);

  const total = reports.length;
  const howSteps = [s.how1, s.how2, s.how3, s.how4];

  return (
    <div className="analyse-layout">
      <aside className="analyse-rail side-panel" aria-labelledby="rail-calls-title" lang={lang.locale} dir={lang.id === 'ur' ? 'rtl' : undefined}>
        <div className="rail-select-wrap">
          <label className="rail-select-label" htmlFor="ui-language">
            <Globe size={15} aria-hidden /> {s.languageWord}
          </label>
          <select
            id="ui-language"
            className="rail-select"
            value={langId}
            onChange={(e) => setLangId(e.target.value as LanguageId)}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id} lang={l.locale} dir="auto">
                {l.id === 'en' ? l.nativeName : `${l.nativeName} (${l.label})`}
              </option>
            ))}
          </select>
        </div>

        <section aria-labelledby="rail-calls-title">
          <h2 id="rail-calls-title" className="section-title no-margin">{lang.quickCalls}</h2>
          <div className="sos-grid" role="group" aria-labelledby="rail-calls-title">
            {TILE_META.map((meta, i) => {
              const tile = lang.sosTiles[i];
              return (
                <a
                  key={meta.phone}
                  href={`tel:${meta.phone}`}
                  className="sos-tile"
                  aria-label={lang.id === 'en' ? `Call ${tile.label} on ${meta.phone}` : `${tile.label} • ${meta.phone}`}
                >
                  <span className="sos-icon" style={{ background: meta.tint, color: meta.color }} aria-hidden>{createElement(meta.icon, { size: 21 })}</span>
                  <span className="sos-texts">
                    <span className="sos-label">{tile.label}</span>
                    <span className="sos-sub">{tile.sub}</span>
                  </span>
                </a>
              );
            })}
          </div>
        </section>

        <section className="card insights-card" aria-labelledby="insights-title">
          <div className="insights-head">
            <h2 id="insights-title" className="section-title no-margin">
              <HeartHandshake size={15} aria-hidden /> {lang.impactDashboard}
            </h2>
            <span className="tag margin-left-auto">
              {stats.resolved} of {total} {s.resolvedWord}
            </span>
          </div>

          {total === 0 ? (
            <p className="insights-empty">{lang.noReportsYet}</p>
          ) : (
            <>
              <div className="insight-bars" role="img" aria-label={`${s.urgencyByLang}: ${URGENCIES.map((u) => `${URGENCY_META[u].label} ${stats.byUrgency[u]}`).join(', ')}`}>
                {URGENCIES.map((u) => (
                  <div key={u} className="insight-row">
                    <span className="insight-name" style={{ color: URGENCY_META[u].color }}>{URGENCY_META[u].label}</span>
                    <span className="insight-track" aria-hidden>
                      <span className="insight-fill" style={{ width: `${Math.round(((stats.byUrgency[u] ?? 0) / stats.maxUrgency) * 100)}%`, background: URGENCY_META[u].dot }} />
                    </span>
                    <span className="insight-count">{stats.byUrgency[u]}</span>
                  </div>
                ))}
              </div>
              {stats.topCategory && (
                <p className="insights-top">
                  {lang.topCategory} <b>{stats.topCategory[0]}</b> ({stats.topCategory[1]}×)
                </p>
              )}
              <div className="insight-chips">
                {lang.templates.map((tpl) => (
                  <button key={tpl.label} type="button" className="lang-chip" onClick={() => onPickExample(tpl.text)}>+ {tpl.label}</button>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="card" aria-labelledby="try-title">
          <h2 id="try-title" className="section-title">{s.tryExample}</h2>
          <div className="examples">
            {EXAMPLES.map((ex) => (
              <button key={ex.text} type="button" className="example-btn" onClick={() => onPickExample(ex.text)}>
                <span>
                  <small>{s.exampleCategory} • {ex.suffix}</small>
                  {ex.text}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="card" aria-labelledby="how-title">
          <h2 id="how-title" className="section-title"><ShieldCheck size={15} aria-hidden /> {s.howWorks}</h2>
          <ol className="how-list">
            {howSteps.map((step, i) => (
              <li key={i} dangerouslySetInnerHTML={{ __html: step }} />
            ))}
          </ol>
          <div className="lang-row">
            <button type="button" className="lang-chip" onClick={() => onPickExample(HINDI_EXAMPLE_TEXT)}>{s.hindiExample}</button>
            <button type="button" className="lang-chip" onClick={() => onPickExample(ENGLISH_EXAMPLE_TEXT)}>{s.englishExample}</button>
          </div>
        </section>
      </aside>

      <div className="analyse-main">{children}</div>
    </div>
  );
}
