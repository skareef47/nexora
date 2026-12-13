import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowRight, FileText, ImagePlus, MapPin, Mic, MicOff, Sparkles, Square, Trash2, X,
} from 'lucide-react';
import type { Analysis } from '../types';
import { analyzeReport } from '../gemini';
import LatestResult from './LatestResult';
import { useImageUpload, useVoiceInput, useGeolocation } from '../hooks';
import { useLanguage } from '../LanguageContext';
import type { UiStrings } from '../strings';

type Tab = 'text' | 'image' | 'voice';

interface Props {
  onAnalyzed: (a: Analysis) => void;
  latest: Analysis | null;
  prefill?: { text: string; nonce: number } | null;
  /** Fired when GPS is attached so App can store structured coordinates. */
  onLocationCaptured?: (geo: { lat: number; lng: number; accuracy?: number }) => void;
}

const DRAFT_KEY = 'nexora-draft-v1';
const MAX_CHARS = 2000;

function tabLabel(id: Tab, s: UiStrings): string {
  if (id === 'text') return s.tabText;
  if (id === 'image') return s.tabImage;
  return s.tabVoice;
}

export default function AnalyzePanel({ onAnalyzed, latest, prefill, onLocationCaptured }: Props) {
  const { lang, strings: s, t } = useLanguage();
  const [tab, setTab] = useState<Tab>('text');
  const [text, setText] = useState<string>(() => {
    try { return localStorage.getItem(DRAFT_KEY) ?? ''; } catch { return ''; }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneSteps, setDoneSteps] = useState<Set<number>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabs: { id: Tab; icon: typeof FileText }[] = [
    { id: 'text', icon: FileText },
    { id: 'image', icon: ImagePlus },
    { id: 'voice', icon: Mic },
  ];

  const { image, setImage, dragging, setDragging, readImage } = useImageUpload(setError, s);
  const { listening, startVoice, stopVoice } = useVoiceInput(
    (transcript) => { setText((prev) => (prev ? `${prev} ${transcript}` : transcript).slice(0, MAX_CHARS)); setTab('text'); },
    setError,
    { strings: s, locale: lang.locale },
  );
  const { location, setLocation, locating, attachLocation } = useGeolocation(setError, { strings: s, locale: lang.locale });

  // Autosave draft.
  useEffect(() => {
    try {
      if (text) localStorage.setItem(DRAFT_KEY, text);
      else localStorage.removeItem(DRAFT_KEY);
    } catch { /* storage unavailable */ }
  }, [text]);

  // Restore SOS prefill templates + panel examples.
  useEffect(() => {
    if (prefill?.text) { setText(prefill.text); setTab('text'); setError(null); }
  }, [prefill?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setDoneSteps(new Set()); }, [latest?.id]);

  /** APG tabs pattern: roving tabindex, Arrow keys move, Home/End jump. */
  function onTabKeyDown(e: React.KeyboardEvent, index: number) {
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next === null) return;
    e.preventDefault();
    setTab(tabs[next].id);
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
    if (!trimmed && !image) { setError(s.errorEmpty); return; }
    setLoading(true); setError(null);
    try {
      const result = await analyzeReport(trimmed, image ? { data: image.data, mimeType: image.mimeType } : null);
      onAnalyzed(result);
    } catch {
      setError(s.errorFailed);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section className="card" aria-labelledby="new-report-title">
        <h2 id="new-report-title" className="section-title"><Sparkles size={15} aria-hidden /> {s.newReportTitle}</h2>

        <div className="tabs" role="tablist" aria-label="Input type">
          {tabs.map((tabDef, i) => {
            const Icon = tabDef.icon;
            const selected = tab === tabDef.id;
            return (
              <button
                key={tabDef.id}
                ref={(el) => { tabRefs.current[i] = el; }}
                type="button"
                role="tab"
                id={`tab-${tabDef.id}`}
                aria-selected={selected}
                aria-controls={`panel-${tabDef.id}`}
                tabIndex={selected ? 0 : -1}
                className={`tab-btn ${selected ? 'active' : ''}`}
                onClick={() => setTab(tabDef.id)}
                onKeyDown={(e) => onTabKeyDown(e, i)}
              >
                <Icon size={16} aria-hidden /> {tabLabel(tabDef.id, s)}
              </button>
            );
          })}
        </div>

        <div id="panel-text" role="tabpanel" aria-labelledby="tab-text" hidden={tab !== 'text'}>
          <label htmlFor="report-text" className="sr-only">{s.describeLabel}</label>
          <textarea
            id="report-text"
            className="report-input"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_CHARS))}
            placeholder={s.describePlaceholder}
            aria-describedby="char-count"
          />
          <div className="char-row">
            <span id="char-count" role="status">{text.length} / {MAX_CHARS}</span>
            <span className="draft-tools">
              {text && <span className="draft-badge">{s.draftSaved}</span>}
              <button type="button" className="mini-action" onClick={() => attachLocation((label) => {
                setText((prev) => (prev ? `${prev}\n${label}` : label));
                const m = label.match(/q=(-?\d+\.\d+),(-?\d+\.\d+)/);
                if (m && onLocationCaptured) {
                  onLocationCaptured({ lat: Number(m[1]), lng: Number(m[2]) });
                  return;
                }
                // fallback: raw navigator coords already encoded in label
              })} disabled={locating}>
                <MapPin size={13} aria-hidden /> {locating ? s.locating : s.attachGps}
              </button>
              {text && (
                <button type="button" className="mini-action danger" onClick={clearDraft}>
                  <Trash2 size={13} aria-hidden /> {s.clear}
                </button>
              )}
            </span>
          </div>
          {location && (
            <p className="location-chip"><MapPin size={13} aria-hidden /> {location}</p>
          )}
        </div>

        <div id="panel-image" role="tabpanel" aria-labelledby="tab-image" hidden={tab !== 'image'}>
          <div className="section-gap-top">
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
                <ImagePlus size={30} aria-hidden className="accent-icon" />
                <label htmlFor="image-upload">{s.dropPhoto}</label>
                <p className="no-margin muted-small">{s.dropHint}</p>
                <input ref={fileRef} id="image-upload" className="sr-only-input" type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) readImage(f); e.target.value = ''; }} />
              </div>
            )}
            <p className="helper-text">{s.imageHelper}</p>
          </div>
        </div>

        <div id="panel-voice" role="tabpanel" aria-labelledby="tab-voice" hidden={tab !== 'voice'}>
          <div className="center-text">
            {listening ? (
              <>
                <button type="button" className="btn btn-dark" onClick={stopVoice}>
                  <Square size={17} aria-hidden /> {s.stopListening}
                </button>
                <p role="status" className="voice-status">{s.listening} <MicOff size={14} aria-hidden className="small-icon-mid" /></p>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-dark" onClick={startVoice}>
                  <Mic size={17} aria-hidden /> {s.tapSpeak}
                </button>
                <p className="voice-status">{s.voiceHelper}</p>
              </>
            )}
            {text && <p className="voice-transcript">{text}</p>}
          </div>
        </div>

        {error && (
          <div role="alert" className="alert-box">
            <AlertTriangle size={17} aria-hidden className="alert-icon" /> <span>{error}</span>
          </div>
        )}

        <button type="button" className="btn btn-primary section-gap-18" onClick={handleAnalyze} disabled={loading} aria-live="polite">
          {loading ? <><span className="spinner" aria-hidden /> {s.analysing}</> : <><Sparkles size={18} aria-hidden /> {s.analyseCta} <ArrowRight size={17} aria-hidden /></>}
        </button>
        <p className="faint-note">{s.neverFabricates}</p>
      </section>

      {latest && <LatestResult latest={latest} doneSteps={doneSteps} onToggleStep={toggleStep} />}
    </>
  );
}
