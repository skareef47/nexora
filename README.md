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

### Enable live Gemini — secure proxy (**required for real AI — proxy-only**)

There is **no direct browser-key path** in the code: the browser never holds `GEMINI_API_KEY` and never calls Google. It POSTs to a same-origin proxy (`/api/gemini`); locally Vite forwards that path to the proxy on `:8787` (see `vite.config.ts`), which also keeps the strict CSP (`connect-src 'self'`) happy.

1. Get a free key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
2. Start the proxy with the key in its environment:

```powershell
$env:GEMINI_API_KEY = "your_key_here"
npm run dev:proxy   # http://localhost:8787  (GET /api/health to verify)
```

3. Copy `.env.example` to `.env.local` — `VITE_GEMINI_PROXY_URL=/api/gemini` is already the right value for both local dev and production.
4. Run both together with `npm run dev:full` — the header pill flips to **“Live • Gemini AI”**.

> **Deploying (Vercel):** set `GEMINI_API_KEY` in Project → Settings → Environment Variables, deploy — `api/gemini.mjs` becomes the same-origin `/api/gemini` function and `vercel.json` adds the security headers. Optional: set `ALLOWED_ORIGINS` to your deployed origin to lock cross-origin calls down. Other hosts: run `api/server.mjs` anywhere `node` runs and point `VITE_GEMINI_PROXY_URL` at it.
>
> Without the proxy the app still works end-to-end on the built-in demo engine (labelled in UI). **Never commit `.env.local`** — it's git-ignored.

The proxy also enforces: **origin allowlist** (`ALLOWED_ORIGINS`, unset = dev-open), security headers on every response (`nosniff`, `DENY` framing, `no-referrer`, `Cache-Control: no-store`), image MIME allowlist (JPEG/PNG/WebP/GIF — anything else is rejected with 400), ~8 MB body cap enforced *during streaming*, 30 req/min/IP sliding-window rate limit, 4000-char text cap, 30 s upstream timeout, allowlisted categories/urgency/length caps via `sanitize()`, and it strips model-returned phone numbers before they ever reach the UI. Upstream error details are never forwarded — failures return a generic body plus `fallback: 'demo-engine'`.

## Scripts

```bash
npm run dev        # develop (frontend)
npm run dev:proxy  # Gemini proxy on :8787 (needs GEMINI_API_KEY)
npm run dev:full   # both, together
npm test           # vitest — engine, Gemini guardrails, proxy, UI interactions
npm run lint       # ESLint (typescript-eslint + react-hooks)
npm run typecheck  # strict tsc, no emit
npm run build      # type-check + production build
npm run preview    # preview the build
```

## Architecture

```
src/
  gemini.ts        Gemini client — PROXY ONLY (no key, no direct path): calls the
                   same-origin proxy, normalises/validates model output,
                   rebuilds call lists from the verified directory,
                   graceful fallback to the demo engine
  demoEngine.ts    Local rule-based triage (English + Hindi keywords) —
                   honest fallback, clearly labelled "Demo engine"
  engineData.ts    Keyword profiles, headlines and urgency floors (pure data)
  hooks.ts         useImageUpload / useVoiceInput / useGeolocation / speak —
                   input behaviours extracted from the panel, each unit-testable
  resources.ts     Verified Indian emergency/support directory (single source of truth)
  reportText.ts    Share-text / WhatsApp / download builders shared by board + modal
  seedData.ts      First-load demo reports (pure data)
  store.ts         localStorage persistence + seed-once loading
  utils.ts         Urgency metadata, timeAgo, date formatting, telHref
  types.ts         Shared Analysis / ReportRecord / Resource types + CATEGORIES/URGENCIES
  testFixtures.ts  Shared makeReport() fixture for the UI test suites
  components/
    AnalyzePanel.tsx   Text / Image / Voice inputs (APG tabs: roving tabindex,
                       Arrow/Home/End keys, labelled tabpanels) → analysis
    LatestResult.tsx   Memoised result card — urgency banner, tick-off plan,
                       verified call buttons, read-aloud/WhatsApp/go-to-reports
    ReportsBoard.tsx   Filter/search/star/status board (lazy-loaded)
    ReportModal.tsx    Print-ready field report with its own focus trap
    ResourcesGrid.tsx  Searchable verified help directory (lazy-loaded)
    SosBar.tsx         One-tap SOS tiles + live impact dashboard
  App.tsx          Shell, nav, emergency-first disclaimer; Reports/Resources code-split
api/
  server.mjs       Gemini proxy (local node server): origin allowlist, security
                   headers, rate-limit, streaming size cap, MIME rejection,
                   timeout, output sanitisation, no upstream-detail leakage.
                   handleAnalyze accepts injected deps for tests.
  gemini.mjs       Vercel serverless wrapper over the same logic
  server.test.mjs  Proxy unit + integration tests (sanitize, rate limiter,
                   origin/CORS, full request lifecycle with stubbed upstream)
```

**Design decisions worth noting in judging:**
- **Safety over spectacle:** 112 is always first; disclaimers are on the analyse view *and* every report; AI output is framed as triage, not fact.
- **No hallucinated contacts:** model numbers are discarded twice — stripped by the proxy *and* rebuilt client-side from the verified directory (covered by tests on both sides).
- **Key stays server-side — structurally, not by convention:** there is no browser key path in the code at all; the browser only talks to the same-origin proxy, so the CSP can be `connect-src 'self'`.
- **Works offline-ish:** demo engine + localStorage mean the prototype never dead-ends during a live demo if Wi-Fi/key fails.
- **Accessible:** skip-link, labelled controls, `aria-live` results, visible focus, ≥44px targets, **APG tabs pattern** with full keyboard support, focus-trapped modal with focus return, `prefers-reduced-motion`/`prefers-reduced-transparency`/`forced-colors` (Windows High Contrast) support, no-`backdrop-filter` fallbacks, WCAG-AA text tokens over the glass.

## Screenshots

Captured in [`screenshots/`](screenshots/) — add yours with these filenames before submitting:

1. `01-analyse.png` — **Analyse view** — flood example typed → critical banner, plan, verified call buttons.
2. `02-reports.png` — **Reports board** — seeded critical report + your new one, ★ starred.
3. `03-report-detail.png` — **An opened field report** — print view looks like an official document.

## Quality gates

Checked against the six Hack2Skill submission parameters:

| Parameter | Evidence in this repo |
|---|---|
| **Code Quality** | Strict TypeScript (`strict` + `noUnusedLocals/Parameters`), **ESLint gate in CI** (typescript-eslint + react-hooks, `npm run lint`), responsibility-split modules — data separated from logic (`engineData`/`seedData` vs `demoEngine`/`store`), `reportText` shared builders, `hooks` extracted input behaviours, central `CATEGORIES`/`URGENCIES` constants, styling in CSS classes (inline styles reserved for data-driven values), injectable proxy deps for testability, zero `console.*`/`TODO` debt |
| **Security** | Browser **cannot** call Gemini directly — proxy-only code path, key server-side only (`GEMINI_API_KEY`, never `VITE_*`); proxy: origin allowlist, security headers on every response, streaming body cap, MIME rejection, rate limit, **generic sanitised errors (upstream details never forwarded)**; model phone numbers stripped at proxy *and* rebuilt from verified list client-side; zero `dangerouslySetInnerHTML`/`eval`; uploads validated (type + 8 MB) *before* read; tight CSP meta (`connect-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), `vercel.json` headers, `rel="noreferrer"` on external WhatsApp link; `.env*` git-ignored (example committed) |
| **Efficiency** | ReportsBoard + ResourcesGrid **code-split** with `React.lazy` + `Suspense` (smaller first paint; exact chunk sizes in the latest build log), result card `memo()`-ised, single CSS file, no backend round-trips for demo mode, `localStorage`-only persistence, static deploy anywhere |
| **Testing** | Vitest + Testing Library + user-event across **8 suites**: engine triage (all 8 categories, Hindi/Hinglish, verified-number invariants), store (seed-once, roundtrip, corrupt-storage fallback), utils (`timeAgo` buckets, date formats, metadata), Gemini normalisation/trust-boundary + proxy-configured/fallback client paths, **APG tabs keyboard tests**, AnalysePanel (empty guard, flood flow, checklist, draft, GPS, image validation), ReportsBoard (filter/search/star/status/delete, focus-trapped modal), ResourcesGrid (filter/search/verified `tel:` links), App shell + SOS, and the **Node-side proxy suite** (`sanitize`, `parseModelJson`, rate limiter, origin/CORS, full `handleAnalyze` lifecycle with stubbed upstream: 400/403-free dev paths/405/413/429/502/503) — plus CI lint + proxy smoke test |
| **Accessibility** | Skip-link, labelled controls, `aria-live`/`role="alert"`/`role="status"` regions, **APG tabs pattern** (roving tabindex, Arrow/Home/End, panel wiring), focus-visible rings, ≥44px targets (incl. nav buttons and the visually-hidden file input), focus-trapped dialogs with focus return + scroll lock, `prefers-reduced-motion`, `prefers-reduced-transparency` and `forced-colors` (Windows High Contrast) blocks, no-`backdrop-filter` fallback, AA-contrast text tokens over glass |
| **Problem Statement Alignment** | Direct map to the brief: smart text/image/voice input → Gemini triage + urgency → step-by-step planner → verified resource connection → shareable structured reports → Hindi/English; the exact flood scenario is a one-tap example, a seeded report, and a test |

## Tech stack

React 18 + TypeScript + Vite 6 · Google Gemini API (2.0 Flash, multimodal) behind a zero-dependency node proxy · Lucide icons · Vitest + Testing Library · Fraunces/Inter typography. Frontend deploys anywhere static (Vercel/Netlify/GitHub Pages); the proxy runs as a Vercel function or any node host.

## Verified numbers reference

112 National Emergency · 100 Police · 101 Fire · 108 Ambulance · 1078 NDMA Disaster · 181 Women Helpline · 1098 Childline · 14567 Senior Citizens · 1033 Highway · 1800-180-1104 Health Helpline · Indian Red Cross Society.

---

*Built to make a real difference: when seconds matter, clarity saves lives.*
