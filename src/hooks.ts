import { useEffect, useRef, useState } from 'react';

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
export function useImageUpload(onError: (msg: string | null) => void) {
  const [image, setImage] = useState<AttachedImage | null>(null);
  const [dragging, setDragging] = useState(false);

  function readImage(file: File) {
    if (!IMAGE_MIME_ALLOWLIST.has(file.type)) {
      onError('Please choose an image file (JPG, PNG, WebP or GIF).');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onError('Image is larger than 8 MB — please compress or crop it.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const data = url.split(',')[1] ?? '';
      setImage({ data, mimeType: file.type, url, name: file.name });
      onError(null);
    };
    reader.onerror = () => onError('Could not read that image. Please try another file.');
    reader.readAsDataURL(file);
  }

  return { image, setImage, dragging, setDragging, readImage };
}

/** Browser Web Speech dictation (hi-IN). Stops automatically on unmount. */
export function useVoiceInput(onTranscript: (text: string) => void, onError: (msg: string) => void) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => () => {
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
  }, []);

  function startVoice() {
    const SR = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SR) {
      onError('Voice input is not supported in this browser. Please type your report instead — Chrome on desktop/Android supports voice.');
      return;
    }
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
        onTranscript(e.results[0][0].transcript);
      };
      rec.onerror = () => { setListening(false); onError('Voice capture stopped. Check microphone permission, or type your report.'); };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      onError('Could not start the microphone. Please type your report instead.');
    }
  }

  function stopVoice() {
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
    setListening(false);
  }

  return { listening, startVoice, stopVoice };
}

/** GPS attach: builds a Google Maps link with coordinates/accuracy/timestamp. */
export function useGeolocation(onError: (msg: string | null) => void) {
  const [location, setLocation] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  function attachLocation(onLabel: (label: string) => void) {
    if (!navigator.geolocation) {
      onError('Location is not available in this browser. Type your area/landmark instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const label = `📍 My location: https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)} (±${Math.round(accuracy)}m, GPS ${new Date().toLocaleTimeString('en-IN')})`;
        setLocation(label);
        onLabel(label);
        setLocating(false);
        onError(null);
      },
      () => { setLocating(false); onError('Location permission denied. You can type your area and a nearby landmark instead.'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return { location, setLocation, locating, attachLocation };
}

/** Read a summary aloud (hi-IN for Devanagari text, en-IN otherwise). */
export function speak(textToSpeak: string) {
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(textToSpeak);
    u.lang = /[ऀ-ॿ]/.test(textToSpeak) ? 'hi-IN' : 'en-IN';
    u.rate = 0.98;
    window.speechSynthesis.speak(u);
  } catch { /* speech unsupported — silent */ }
}
