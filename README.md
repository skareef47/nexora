<div align="center">

# 🌊 Nexora — From chaos to a clear plan

**Gemini-powered bridge between people facing a real-world problem and the help that can reach them.**

Type it. Photograph it. Speak it. — in **English, हिंदी, or Hinglish**.
Nexora triages urgency, surfaces risks, builds a step-by-step action plan,
connects you to **verified** emergency services, and turns the mess into a
clean, shareable field report.

![stack](https://img.shields.io/badge/React-18-61dafb) ![vite](https://img.shields.io/badge/Vite-6-646cff) ![gemini](https://img.shields.io/badge/Google%20Gemini-2.0%20Flash-4285F4) ![tests](https://img.shields.io/badge/tests-vitest-brightgreen)

</div>

---

## The problem (Hack2Skill statement)

> A user uploads a photograph of a flooded street and writes:
> *"Children are stuck near the school, roads are blocked and water levels are rising."*
> The app should analyse the report, identify risks, generate safety recommendations, and help the user identify the appropriate authorities to contact — **without fabricating contacts or treating unverified AI output as confirmed fact.**

## What Nexora does

| # | Feature | How it works |
|---|---------|--------------|
| 1 | **Smart input** | Textarea (Hindi/English/Hinglish), drag-and-drop **image/screenshot** upload with preview, and **voice dictation** via Web Speech API (`hi-IN`) |
| 2 | **AI analysis (Gemini)** | `gemini-2.0-flash` via a **server-side proxy** (key never reaches the browser) — understands text **and images**, returns structured JSON: headline, summary, category, urgency, confidence, risks, needs, action plan |
| 3 | **Action planner** | Numbered steps with plain-language detail, **owner** ("who does this") and **ETA**, life-safety first; tick steps off with a live progress bar |
| 4 | **Resource connection** | Category-matched **verified Indian public numbers only** (112, 100, 101, 108, 1078 NDMA, 181, 1098, 14567…) with one-tap `tel:` calling. The app *never* trusts model-invented numbers — it discards them and rebuilds call lists from the verified directory (enforced in code, covered by tests) |
| 5 | **Smart reporting** | Saved **Reports board** (localStorage): filter by status/★/critical, search, star, reassign status (Open → In progress → Resolved), open a print-ready field report, **share** via Web Share / clipboard, **download .txt**, **print/PDF** |
| 6 | **Multilingual** | Hindi, English and Hinglish input; language auto-detected; Hindi output kept in Hindi when the user writes Hindi; text-to-speech summary reads in the right language |

**Extras that win demos:** SOS one-tap call tiles, live impact dashboard (urgency bars from your own saved reports), **GPS location attach**, **draft auto-save**, a **tick-off action checklist** with progress bar, **WhatsApp sharing**, read-aloud summary, persistent header **112 Emergency** button, frosted acrylic-glass UI, honest **Demo Mode** fallback (local English+Hindi rule engine) when no API key is set — clearly labelled, never disguised as AI.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

### Enable live Gemini — secure proxy (recommended)

The API key lives **on the server**, never in the browser bundle:

1. Get a free key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
2. Start the proxy with the key in its environment:

```powershell
$env:GEMINI_API_KEY = "your_key_here"
npm run dev:proxy   # http://localhost:8787  (GET /api/health to verify)
```

3. Point the frontend at it in `.env.local` (copy from `.env.example`):

```text
VITE_GEMINI_PROXY_URL=http://localhost:8787/api/gemini
```

4. Run both together with `npm run dev:full`, or restart `npm run dev` — the header pill flips to **“Live • Gemini AI”**.

> **Deploying:** on Vercel, set `GEMINI_API_KEY` in Project → Settings → Environment Variables and deploy `api/gemini.mjs` as a serverless function; set `VITE_GEMINI_PROXY_URL=/api/gemini` in the frontend build. Other hosts: run `api/server.mjs` anywhere `node` runs.
>
> **Legacy direct mode:** setting `VITE_GEMINI_API_KEY` still works for quick local demos, but the key is embedded in the JS bundle — restrict it in AI Studio and prefer the proxy everywhere else.
>
> Without any key the app still works end-to-end on the built-in demo engine (labelled in UI). **Never commit `.env.local`** — it's git-ignored.

The proxy also enforces: image MIME allowlist (JPEG/PNG/WebP/GIF), ~8 MB body cap, 30 req/min/IP rate limit, 4000-char text cap, 30 s upstream timeout, allowlisted categories/urgency, and it strips model-returned phone numbers before they ever reach the UI.

## Scripts

```bash
npm run dev        # develop (frontend)
npm run dev:proxy  # Gemini proxy on :8787 (needs GEMINI_API_KEY)
npm run dev:full   # both, together
npm test           # vitest — engine, Gemini guardrails, UI interactions
npm run build      # type-check + production build
npm run preview    # preview the build
```

## Architecture

```
src/
  gemini.ts        Gemini client — calls the proxy (or legacy direct key),
                   normalises/validates model output, verified-number enforcement,
                   graceful fallback to the demo engine
  demoEngine.ts    Local rule-based triage (English + Hindi keywords) —
                   honest fallback, clearly labelled "Demo engine"
  resources.ts     Verified Indian emergency/support directory (single source of truth)
  store.ts         localStorage persistence + seeded demo reports
  components/
    AnalyzePanel.tsx   Text / Image / Voice inputs → analysis result, plan, call list
    ReportsBoard.tsx   Filter/search/star/status, focus-trapped modal, shareable print-ready reports
    ResourcesGrid.tsx  Searchable verified help directory
    SosBar.tsx         One-tap SOS tiles + live impact dashboard
  App.tsx          Shell, nav, emergency-first disclaimer
api/
  server.mjs       Gemini proxy (local node server): rate-limit, size/MIME caps,
                   timeout, output sanitisation, no key leakage upstream/downstream
  gemini.mjs       Vercel serverless wrapper over the same logic
```

**Design decisions worth noting in judging:**
- **Safety over spectacle:** 112 is always first; disclaimers are on the analyse view *and* every report; AI output is framed as triage, not fact.
- **No hallucinated contacts:** model numbers are discarded twice — stripped by the proxy *and* rebuilt client-side from the verified directory (covered by tests).
- **Key stays server-side:** the recommended setup never ships `GEMINI_API_KEY` to the browser; the proxy is rate-limited and size-capped.
- **Works offline-ish:** demo engine + localStorage mean the prototype never dead-ends during a live demo if Wi-Fi/key fails.
- **Accessible:** skip-link, labelled controls, `aria-live` results, visible focus, ≥44px targets, focus-trapped modal with focus return, `prefers-reduced-transparency` + no-`backdrop-filter` fallbacks, dark-on-light contrast throughout.

## Screenshots

Captured in [`screenshots/`](screenshots/) — add yours with these filenames before submitting:

1. `01-analyse.png` — **Analyse view** — flood example typed → critical banner, plan, verified call buttons.
2. `02-reports.png` — **Reports board** — seeded critical report + your new one, ★ starred.
3. `03-report-detail.png` — **An opened field report** — print view looks like an official document.

## Quality gates

Checked against the six Hack2Skill submission parameters:

| Parameter | Evidence in this repo |
|---|---|
| **Code Quality** | Strict TypeScript (`strict` + `noUnusedLocals/Parameters`), modules split by responsibility (engine / Gemini client+proxy / verified directory / store / 4 components), zero `console.*`/`TODO` debt, reusable glass design tokens, dead hero CSS removed |
| **Security** | Key server-side via proxy (`GEMINI_API_KEY`, never `VITE_*` in the recommended path), proxy rate-limit + MIME/size caps, model phone numbers stripped at proxy *and* rebuilt from verified list client-side, zero `dangerouslySetInnerHTML`/`eval`, image uploads validated (type + 8 MB), CSP meta (no inline scripts, `frame-ancestors 'none'`), `rel="noreferrer"` on external WhatsApp link |
| **Efficiency** | Production build **219 KB / 69 KB gzip**, single CSS file (24 KB), no backend round-trips for demo mode, `localStorage`-only persistence, static deploy anywhere |
| **Testing** | Vitest + Testing Library + user-event: engine triage (incl. Hindi), Gemini normalisation/trust-boundary, no-key fallback, AnalysePanel (empty guard, flood flow, checklist, draft, GPS, image validation), ReportsBoard (filter/search/star/status/delete, focus-trapped modal), ResourcesGrid (filter/search/verified tel: links), App shell + SOS — plus a CI proxy smoke test (`.github/workflows/ci.yml`) |
| **Accessibility** | Skip-link, labelled controls, `aria-live`/`role="alert"`/`role="status"` regions, focus-visible rings, ≥44px interactive targets, focus-trapped dialogs with focus return + scroll lock, keyboard-focusable file input, `prefers-reduced-transparency` + no-`backdrop-filter` fallbacks, dark-on-light contrast |
| **Problem Statement Alignment** | Direct map to the brief: smart text/image/voice input → Gemini triage + urgency → step-by-step planner → verified resource connection → shareable structured reports → Hindi/English; the exact flood scenario is a one-tap example |

## Tech stack

React 18 + TypeScript + Vite 6 · Google Gemini API (2.0 Flash, multimodal) behind a zero-dependency node proxy · Lucide icons · Vitest + Testing Library · Fraunces/Inter typography. Frontend deploys anywhere static (Vercel/Netlify/GitHub Pages); the proxy runs as a Vercel function or any node host.

## Verified numbers reference

112 National Emergency · 100 Police · 101 Fire · 108 Ambulance · 1078 NDMA Disaster · 181 Women Helpline · 1098 Childline · 14567 Senior Citizens · 1033 Highway · 1800-180-1104 Health Helpline · Indian Red Cross Society.

---

*Built to make a real difference: when seconds matter, clarity saves lives.*
