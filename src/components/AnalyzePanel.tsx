import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowRight, Check, CheckCircle2, Clock3, FileText, ImagePlus, MapPin, MessageCircle,
  Mic, MicOff, PhoneCall, ShieldCheck, Sparkles, Square, Trash2, User, Volume2, X,
} from 'lucide-react';
import type { Analysis, ReportRecord, Urgency } from '../types';
import { analyzeReport } from '../gemini';
import { URGENCY_META, timeAgo, formatDateTime } from '../utils';
import { matchResources } from '../resources';

const EXAMPLES: { label: string; category: string; text: string }[] = [
  { label: 'Flood rescue', category: 'Example • English', text: 'Children are stuck near the school, roads are blocked and water levels are rising. We need a rescue boat urgently.' },
  { label: 'Hindi input', category: 'Example • हिंदी', text: 'हमारे क्षेत्र में बाढ़ का पानी घरों में घुस गया है, बुजुर्ग और बच्चे फंसे हैं। तुरंत मदद चाहिए।' },
  { label: 'Fire in building', category: 'Example • English', text: 'Fire and thick smoke on the second floor of our apartment building. People are evacuating via stairs, one elderly woman is still inside.' },
  { label: 'Help needed', category: 'Example • English', text: 'About 40 families displaced after heavy rain, we need drinking water, food packets and a shelter space tonight.' },
];

interface Props {
  onAnalyzed: (a: Analysis) => void;
  latest: Analysis | null;
  prefill?: { text: string; nonce: number } | null;
}

const DRAFT_KEY = 'nexora-draft-v1';

export default function AnalyzePanel({ onAnalyzed, latest, prefill }: Props) {
  const [tab, setTab] = useState<'text' | 'image' | 'voice'>('text');
  const [text, setText] = useState<string>(() => {
    try { return localStorage.getItem(DRAFT_KEY) ?? ''; } catch { return ''; }
  });
  const [image, setImage] = useState<{ data: string; mimeType: string; url: string; name: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [location, setLocation] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [doneSteps, setDoneSteps] = useState<Set<number>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  // Autosave draft + restore SOS prefill templates.
  useEffect(() => {
    try {
      if (text) localStorage.setItem(DRAFT_KEY, text);
      else localStorage.removeItem(DRAFT_KEY);
    } catch { /* storage unavailable */ }
  }, [text]);

  useEffect(() => {
    if (prefill?.text) { setText(prefill.text); setTab('text'); setError(null); }
  }, [prefill?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setDoneSteps(new Set()); }, [latest?.id]);
  useEffect(() => () => { try { recognitionRef.current?.stop(); } catch { /* noop */ } }, []);

  function attachLocation() {
    if (!navigator.geolocation) { setError('Location is not available in this browser. Type your area/landmark instead.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const label = `📍 My location: https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)} (±${Math.round(accuracy)}m, GPS ${new Date().toLocaleTimeString('en-IN')})`;
        setLocation(label);
        setText((prev) => (prev ? `${prev}\n${label}` : label));
        setLocating(false);
        setError(null);
      },
      () => { setLocating(false); setError('Location permission denied. You can type your area and a nearby landmark instead.'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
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

  function readImage(file: File) {
    if (!file.type.startsWith('image/')) { setError('Please choose an image file (JPG, PNG or WebP).'); return; }
    if (file.size > 8 * 1024 * 1024) { setError('Image is larger than 8 MB — please compress or crop it.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const data = url.split(',')[1] ?? '';
      setImage({ data, mimeType: file.type, url, name: file.name });
      setError(null);
    };
    reader.onerror = () => setError('Could not read that image. Please try another file.');
    reader.readAsDataURL(file);
  }

  function startVoice() {
    const SR = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SR) { setError('Voice input is not supported in this browser. Please type your report instead — Chrome on desktop/Android supports voice.'); return; }
    try {
      const rec = new SR() as unknown as {
        lang: string; interimResults: boolean; continuous: boolean;
        onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
        onerror: ((e: { error?: string }) => void) | null; onend: (() => void) | null;
        start: () => void; stop: () => void;
      };
      rec.lang = 'hi-IN';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (e) => {
        const t = e.results[0][0].transcript;
        setText((prev) => (prev ? `${prev} ${t}` : t));
        setTab('text');
      };
      rec.onerror = () => { setListening(false); setError('Voice capture stopped. Check microphone permission, or type your report.'); };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
      setError(null);
    } catch {
      setError('Could not start the microphone. Please type your report instead.');
    }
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

  function speak(textToSpeak: string) {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(textToSpeak);
      u.lang = /[ऀ-ॿ]/.test(textToSpeak) ? 'hi-IN' : 'en-IN';
      u.rate = 0.98;
      window.speechSynthesis.speak(u);
    } catch { /* speech unsupported — silent */ }
  }

  return (
    <div className="grid-2">
      <section className="card" aria-labelledby="new-report-title">
        <h2 id="new-report-title" className="section-title"><Sparkles size={15} aria-hidden /> New report — describe the problem</h2>

        <div className="tabs" role="tablist" aria-label="Input type">
          <button type="button" role="tab" aria-selected={tab === 'text'} className={`tab-btn ${tab === 'text' ? 'active' : ''}`} onClick={() => setTab('text')}>
            <FileText size={16} aria-hidden /> Text
          </button>
          <button type="button" role="tab" aria-selected={tab === 'image'} className={`tab-btn ${tab === 'image' ? 'active' : ''}`} onClick={() => setTab('image')}>
            <ImagePlus size={16} aria-hidden /> Image / Screenshot
          </button>
          <button type="button" role="tab" aria-selected={tab === 'voice'} className={`tab-btn ${tab === 'voice' ? 'active' : ''}`} onClick={() => setTab('voice')}>
            <Mic size={16} aria-hidden /> Voice
          </button>
        </div>

        {tab !== 'voice' && (
          <>
            <label htmlFor="report-text" className="sr-only">Describe the problem in Hindi or English</label>
            <textarea
              id="report-text"
              className="report-input"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 2000))}
              placeholder={'e.g. "Children are stuck near the school, roads are blocked and water levels are rising."\nया हिंदी में लिखें: "बाढ़ का पानी घरों में घुस गया है, मदद चाहिए।"'}
              aria-describedby="char-count"
            />
            <div className="char-row">
              <span id="char-count">{text.length} / 2000</span>
              <span className="draft-tools">
                {text && <span className="draft-badge">Draft auto-saved</span>}
                <button type="button" className="mini-action" onClick={attachLocation} disabled={locating}>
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
          </>
        )}

        {tab === 'image' && (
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
            <p style={{ fontSize: 12.5, color: 'var(--faint)', marginTop: 8 }}>With a Gemini key, Nexora can see the image. In Demo Mode it analyses your text and labels the image honestly.</p>
          </div>
        )}

        {tab === 'voice' && (
          <div style={{ textAlign: 'center', padding: '18px 0 6px' }}>
            {listening ? (
              <>
                <button type="button" className="btn btn-dark" onClick={() => { recognitionRef.current?.stop(); setListening(false); }}>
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
            {text && tab === 'voice' && <p style={{ fontSize: 14, background: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.9)', borderRadius: 12, padding: 12, textAlign: 'left', backdropFilter: 'blur(16px) saturate(170%)', WebkitBackdropFilter: 'blur(16px) saturate(170%)' }}>{text}</p>}
          </div>
        )}

        {error && (
          <div role="alert" style={{ display: 'flex', gap: 9, alignItems: 'flex-start', background: 'rgba(254, 242, 242, 0.78)', backdropFilter: 'blur(16px) saturate(160%)', WebkitBackdropFilter: 'blur(16px) saturate(160%)', border: '1px solid rgba(254, 202, 202, 0.95)', color: '#991b1b', borderRadius: 12, padding: '12px 14px', fontSize: 13.5, lineHeight: 1.5, marginTop: 14 }}>
            <AlertTriangle size={17} aria-hidden style={{ flex: 'none', marginTop: 1 }} /> <span>{error}</span>
          </div>
        )}

        <button type="button" className="btn btn-primary" style={{ marginTop: 18 }} onClick={handleAnalyze} disabled={loading} aria-live="polite">
          {loading ? <><span className="spinner" aria-hidden /> Analysing with Gemini…</> : <><Sparkles size={18} aria-hidden /> Analyse &amp; build action plan <ArrowRight size={17} aria-hidden /></>}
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

      {latest && <LatestResult latest={latest} speak={speak} doneSteps={doneSteps} onToggleStep={toggleStep} />}
    </div>
  );
}

function LatestResult({ latest, speak, doneSteps, onToggleStep }: { latest: Analysis; speak: (t: string) => void; doneSteps: Set<number>; onToggleStep: (i: number) => void }) {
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
        <span className="cat-badge">{latest.source === 'gemini' ? '✦ Analysed by Gemini' : 'Demo engine (add Gemini key for full AI)'}</span>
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

export type { ReportRecord };
