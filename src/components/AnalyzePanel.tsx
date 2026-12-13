import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowRight, FileText, ImagePlus, MapPin, Mic, MicOff, ShieldCheck, Sparkles, Square, Trash2, X,
} from 'lucide-react';
import type { Analysis } from '../types';
import { analyzeReport } from '../gemini';
import LatestResult from './LatestResult';
import { useImageUpload, useVoiceInput, useGeolocation } from '../hooks';

const EXAMPLES: { label: string; category: string; text: string }[] = [
  { label: 'Flood rescue', category: 'Example • English', text: 'Children are stuck near the school, roads are blocked and water levels are rising. We need a rescue boat urgently.' },
  { label: 'Hindi input', category: 'Example • हिंदी', text: 'हमारे क्षेत्र में बाढ़ का पानी घरों में घुस गया है, बुजुर्ग और बच्चे फंसे हैं। तुरंत मदद चाहिए।' },
  { label: 'Fire in building', category: 'Example • English', text: 'Fire and thick smoke on the second floor of our apartment building. People are evacuating via stairs, one elderly woman is still inside.' },
  { label: 'Help needed', category: 'Example • English', text: 'About 40 families displaced after heavy rain, we need drinking water, food packets and a shelter space tonight.' },
];

type Tab = 'text' | 'image' | 'voice';
const TABS: { id: Tab; label: string; icon: typeof FileText }[] = [
  { id: 'text', label: 'Text', icon: FileText },
  { id: 'image', label: 'Image / Screenshot', icon: ImagePlus },
  { id: 'voice', label: 'Voice', icon: Mic },
];

interface Props {
  onAnalyzed: (a: Analysis) => void;
  latest: Analysis | null;
  prefill?: { text: string; nonce: number } | null;
}

const DRAFT_KEY = 'nexora-draft-v1';
const MAX_CHARS = 2000;

export default function AnalyzePanel({ onAnalyzed, latest, prefill }: Props) {
  const [tab, setTab] = useState<Tab>('text');
  const [text, setText] = useState<string>(() => {
    try { return localStorage.getItem(DRAFT_KEY) ?? ''; } catch { return ''; }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneSteps, setDoneSteps] = useState<Set<number>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const { image, setImage, dragging, setDragging, readImage } = useImageUpload(setError);
  const { listening, startVoice, stopVoice } = useVoiceInput(
    (t) => { setText((prev) => (prev ? `${prev} ${t}` : t).slice(0, MAX_CHARS)); setTab('text'); },
    setError,
  );
  const { location, setLocation, locating, attachLocation } = useGeolocation(setError);

  // Autosave draft.
  useEffect(() => {
    try {
      if (text) localStorage.setItem(DRAFT_KEY, text);
      else localStorage.removeItem(DRAFT_KEY);
    } catch { /* storage unavailable */ }
  }, [text]);

  // Restore SOS prefill templates.
  useEffect(() => {
    if (prefill?.text) { setText(prefill.text); setTab('text'); setError(null); }
  }, [prefill?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setDoneSteps(new Set()); }, [latest?.id]);

  /** APG tabs pattern: roving tabindex, Arrow keys move, Home/End jump. */
  function onTabKeyDown(e: React.KeyboardEvent, index: number) {
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    if (next === null) return;
    e.preventDefault();
    setTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  }

  function clearDraft() {
    setText('');
    setLocation(null);
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* noop */ }
  }

  function toggleStep(i: number) {
    setDoneSteps((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i); else next.add(i);
      return next;
    });
  }

  async function handleAnalyze() {
    const trimmed = text.trim();
    if (!trimmed && !image) { setError('Describe the problem first — type it, add a photo, or speak. Even one line helps responders.'); return; }
    setLoading(true); setError(null);
    try {
      const result = await analyzeReport(trimmed, image ? { data: image.data, mimeType: image.mimeType } : null);
      onAnalyzed(result);
    } catch {
      setError('Analysis failed. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid-2">
      <section className="card" aria-labelledby="new-report-title">
        <h2 id="new-report-title" className="section-title"><Sparkles size={15} aria-hidden /> New report — describe the problem</h2>

        <div className="tabs" role="tablist" aria-label="Input type">
          {TABS.map((t, i) => {
            const Icon = t.icon;
            const selected = tab === t.id;
            return (
              <button
                key={t.id}
                ref={(el) => { tabRefs.current[i] = el; }}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={selected}
                aria-controls={`panel-${t.id}`}
                tabIndex={selected ? 0 : -1}
                className={`tab-btn ${selected ? 'active' : ''}`}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKeyDown(e, i)}
              >
                <Icon size={16} aria-hidden /> {t.label}
              </button>
            );
          })}
        </div>

        <div id="panel-text" role="tabpanel" aria-labelledby="tab-text" hidden={tab !== 'text'}>
          <label htmlFor="report-text" className="sr-only">Describe the problem in Hindi or English</label>
          <textarea
            id="report-text"
            className="report-input"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_CHARS))}
            placeholder={'e.g. "Children are stuck near the school, roads are blocked and water levels are rising."\nया हिंदी में लिखें: "बाढ़ का पानी घरों में घुस गया है, मदद चाहिए।"'}
            aria-describedby="char-count"
          />
          <div className="char-row">
            <span id="char-count" role="status">{text.length} / {MAX_CHARS}</span>
            <span className="draft-tools">
              {text && <span className="draft-badge">Draft auto-saved</span>}
              <button type="button" className="mini-action" onClick={() => attachLocation((label) => setText((prev) => (prev ? `${prev}\n${label}` : label)))} disabled={locating}>
                <MapPin size={13} aria-hidden /> {locating ? 'Locating…' : 'Attach GPS location'}
              </button>
              {text && (
                <button type="button" className="mini-action danger" onClick={clearDraft}>
                  <Trash2 size={13} aria-hidden /> Clear
                </button>
              )}
            </span>
          </div>
          {location && (
            <p className="location-chip"><MapPin size={13} aria-hidden /> {location}</p>
          )}
        </div>

        <div id="panel-image" role="tabpanel" aria-labelledby="tab-image" hidden={tab !== 'image'}>
          <div style={{ marginTop: 16 }}>
            {image ? (
              <div className="img-preview">
                <img src={image.url} alt={`Uploaded: ${image.name}`} />
                <button type="button" className="img-remove" aria-label="Remove image" onClick={() => setImage(null)}><X size={16} aria-hidden /></button>
              </div>
            ) : (
              <div
                className={`dropzone ${dragging ? 'dragging' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) readImage(f); }}
              >
                <ImagePlus size={30} aria-hidden style={{ margin: '0 auto 8px', color: 'var(--accent)' }} />
                <label htmlFor="image-upload">Drop a photo here, or click to upload</label>
                <p style={{ margin: '6px 0 0', fontSize: 13 }}>Flooded street, damaged building, screenshot — anything that shows the problem. Max 8 MB.</p>
                <input ref={fileRef} id="image-upload" className="sr-only-input" type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) readImage(f); e.target.value = ''; }} />
              </div>
            )}
            <p style={{ fontSize: 12.5, color: 'var(--faint)', marginTop: 8 }}>With Gemini configured, Nexora can see the image. In Demo Mode it analyses your text and labels the image honestly.</p>
          </div>
        </div>

        <div id="panel-voice" role="tabpanel" aria-labelledby="tab-voice" hidden={tab !== 'voice'}>
          <div style={{ textAlign: 'center', padding: '18px 0 6px' }}>
            {listening ? (
              <>
                <button type="button" className="btn btn-dark" onClick={stopVoice}>
                  <Square size={17} aria-hidden /> Stop listening
                </button>
                <p role="status" style={{ color: 'var(--muted)', fontSize: 14, marginTop: 12 }}>Listening… speak in Hindi or English. <MicOff size={14} aria-hidden style={{ verticalAlign: -2 }} /></p>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-dark" onClick={startVoice}>
                  <Mic size={17} aria-hidden /> Tap to speak your report
                </button>
                <p style={{ color: 'var(--muted)', fontSize: 14, marginTop: 12 }}>Uses your browser's speech recognition (Hindi-IN). Transcript appears in the Text tab for you to check before sending.</p>
              </>
            )}
            {text && <p style={{ fontSize: 14, background: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.9)', borderRadius: 12, padding: 12, textAlign: 'left', backdropFilter: 'blur(16px) saturate(170%)', WebkitBackdropFilter: 'blur(16px) saturate(170%)' }}>{text}</p>}
          </div>
        </div>

        {error && (
          <div role="alert" className="alert-box">
            <AlertTriangle size={17} aria-hidden style={{ flex: 'none', marginTop: 1 }} /> <span>{error}</span>
          </div>
        )}

        <button type="button" className="btn btn-primary" style={{ marginTop: 18 }} onClick={handleAnalyze} disabled={loading} aria-live="polite">
          {loading ? <><span className="spinner" aria-hidden /> Analysing…</> : <><Sparkles size={18} aria-hidden /> Analyse &amp; build action plan <ArrowRight size={17} aria-hidden /></>}
        </button>
        <p style={{ fontSize: 12, color: 'var(--faint)', textAlign: 'center', margin: '10px 0 0' }}>Never fabricates contacts. Every number shown is a verified public service number.</p>
      </section>

      <aside>
        <section className="card" aria-labelledby="try-title" style={{ marginBottom: 22 }}>
          <h2 id="try-title" className="section-title">Try a one-tap example</h2>
          <div className="examples">
            {EXAMPLES.map((ex) => (
              <button key={ex.label} type="button" className="example-btn" onClick={() => { setText(ex.text); setTab('text'); setError(null); }}>
                <span>
                  <small>{ex.category}</small>
                  {ex.text}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="card" aria-labelledby="how-title">
          <h2 id="how-title" className="section-title"><ShieldCheck size={15} aria-hidden /> How Nexora works</h2>
          <ol style={{ margin: 0, paddingLeft: 19, lineHeight: 1.75, fontSize: 14, color: '#45403a' }}>
            <li><b>You report</b> — text, photo or voice, Hindi or English.</li>
            <li><b>Gemini triages</b> — category, urgency, risks and real needs.</li>
            <li><b>You act</b> — step-by-step plan + verified numbers to call.</li>
            <li><b>You share</b> — a clean report responders can act on instantly.</li>
          </ol>
          <div className="lang-row">
            <button type="button" className="lang-chip" onClick={() => setText('हमारे गाँव में बाढ़ आ गई है, पानी घरों में घुस रहा है और बुजुर्ग फंसे हैं। तुरंत मदद चाहिए।')}>हिंदी example</button>
            <button type="button" className="lang-chip" onClick={() => setText('Roads blocked, water rising near the market. Children cannot reach school. Need rescue and drinking water.')}>English example</button>
          </div>
        </section>
      </aside>

      {latest && <LatestResult latest={latest} doneSteps={doneSteps} onToggleStep={toggleStep} />}
    </div>
  );
}
