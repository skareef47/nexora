import { useEffect, useRef, useState } from 'react';
import type { UiStrings } from './strings';
import { STRINGS } from './strings';

export interface AttachedImage {
  data: string;
  mimeType: string;
  url: string;
  name: string;
}

const IMAGE_MIME_ALLOWLIST = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/**
 * Owns the uploaded-image state: validates type + size before reading the
 * file into memory (FileReader → data URL). Errors are surfaced via the
 * `onError` callback so the parent can show them in its alert region.
 */
export function useImageUpload(onError: (msg: string | null) => void, strings: UiStrings = STRINGS.en) {
  const [image, setImage] = useState<AttachedImage | null>(null);
  const [dragging, setDragging] = useState(false);

  function readImage(file: File) {
    if (!IMAGE_MIME_ALLOWLIST.has(file.type)) {
      onError(strings.errChooseImage);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onError(strings.errImageLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const data = url.split(',')[1] ?? '';
      setImage({ data, mimeType: file.type, url, name: file.name });
      onError(null);
    };
    reader.onerror = () => onError(strings.errImageRead);
    reader.readAsDataURL(file);
  }

  return { image, setImage, dragging, setDragging, readImage };
}

/** Browser Web Speech dictation in the selected UI language. Stops automatically on unmount. */
export function useVoiceInput(
  onTranscript: (text: string) => void,
  onError: (msg: string) => void,
  options?: { strings?: UiStrings; locale?: string },
) {
  const strings = options?.strings ?? STRINGS.en;
  const locale = options?.locale ?? 'en-IN';
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => () => {
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
  }, []);

  function startVoice() {
    const SR = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SR) {
      onError(strings.errVoiceUnsupported);
      return;
    }
    try {
      const rec = new SR() as unknown as {
        lang: string; interimResults: boolean; continuous: boolean;
        onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
        onerror: ((e: { error?: string }) => void) | null; onend: (() => void) | null;
        start: () => void; stop: () => void;
      };
      rec.lang = locale;
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (e) => {
        onTranscript(e.results[0][0].transcript);
      };
      rec.onerror = () => { setListening(false); onError(strings.errVoiceStopped); };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      onError(strings.errMicStart);
    }
  }

  function stopVoice() {
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
    setListening(false);
  }

  return { listening, startVoice, stopVoice };
}

/** GPS attach: builds a Google Maps link with coordinates/accuracy/timestamp. */
export function useGeolocation(
  onError: (msg: string | null) => void,
  options?: { strings?: UiStrings; locale?: string },
) {
  const strings = options?.strings ?? STRINGS.en;
  const locale = options?.locale ?? 'en-IN';
  const [location, setLocation] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  function attachLocation(onLabel: (label: string) => void) {
    if (!navigator.geolocation) {
      onError(strings.errLocationUnavailable);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const label = `📍 ${strings.myLocationPrefix}: https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)} (±${Math.round(accuracy)}m, GPS ${new Date().toLocaleTimeString(locale)})`;
        setLocation(label);
        onLabel(label);
        setLocating(false);
        onError(null);
      },
      () => { setLocating(false); onError(strings.errLocationDenied); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return { location, setLocation, locating, attachLocation };
}

/** Read a summary aloud; uses the UI locale when given, else hi-IN for Devanagari text, en-IN otherwise. */
export function speak(textToSpeak: string, locale?: string) {
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(textToSpeak);
    u.lang = locale ?? (/[ऀ-ॿ]/.test(textToSpeak) ? 'hi-IN' : 'en-IN');
    u.rate = 0.98;
    window.speechSynthesis.speak(u);
  } catch { /* speech unsupported — silent */ }
}
