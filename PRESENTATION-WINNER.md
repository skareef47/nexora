# NEXORA — Winner's Presentation Pack 🏆

> Keep this open on a second screen / phone during the demo.
> Times assume a **5-minute pitch + live demo**. If you get 3 minutes, use the ⚡ cuts marked below.

---

## 0. The one idea judges must remember

Say this exact sentence in the first 15 seconds and again at the end:

> **"Nexora turns panic into a verified plan — and it never fabricates a phone number, never presents AI as fact, and never loses a report when the network dies."**

Everything you show exists to prove that sentence.

---

## 1. Before presenting (do this in order, one by one)

```powershell
npm run lint
```

```powershell
npm test
```

```powershell
npm run build
```

```powershell
npm run dev:full
```

Then open `http://localhost:8787/api/health` — it must show `"geminiConfigured": true`.

**Demo-day rules**
- Browser zoom **100%**, window maximised, notifications OFF, phone on silent.
- **Ctrl+Shift+R** hard refresh once before judges arrive (kills stale cache).
- Pre-open tabs: app (`localhost:5173`), health check. Close editor / `.env.local` — never show the key.
- Keep a flood photo ready in Downloads for Damage AI (step D below).
- If Gemini live fails on stage: **do not panic** — the local engine still produces a full result. Say: *"And notice — offline, it still works."* That is a feature, not a failure.

---

## 2. Timed script — word for word (5 min)

### 0:00–0:30 — Hook (problem, not features)
> "At 2 a.m. in a flood, a mother types one sentence: *'Children are stuck near the school, roads are blocked, water is rising.'*
> Three things fail her. **One** — she doesn't know whom to call. **Two** — responders get fifty duplicate reports of the same incident and can't see the real picture. **Three** — the network dies, and her report dies with it.
> Nexora fixes all three — under one rule: **never fabricate a contact, never present AI output as confirmed fact.**"

*(Click the one-tap English flood example in the left panel — it fills the textarea instantly. This is your safety net: zero typing risk.)*

### 0:30–1:30 — Core demo: panic → verified plan
Click **Analyse**. While it runs, say:
> "Text, photo, voice, GPS — whatever the citizen can manage. Gemini triages it…"

When the result lands, point in this order (3 seconds each):
1. **Urgency banner** — "Critical, Flood & Water, confidence, time."
2. **Action plan** — "Life-safety steps first, with owner and ETA. Tick them off — progress bar."
3. **Call list** — zoom on the numbers: "112, 108, 1078. **These numbers are NOT written by the AI.** The model sometimes invents numbers — we strip them at the proxy *and* rebuild the list from a verified directory. That is enforced in code and covered by tests."

> "So the AI organises. Humans' verified directory decides who you call."

### 1:30–2:00 — Language moment (crowd favourite) ⚡ never cut
Switch the language selector to **हिंदी**. Pause. Let judges read it.
> "Entire app — navigation, errors, reports — in the citizen's language. English, Hindi, Bengali, Telugu, Tamil, Marathi, Urdu, Gujarati, Kannada, Malayalam, Odia. Only one word never translates: *Nexora.*"
Switch back to English.

### 2:00–3:00 — Incident Intelligence (your differentiator)
Open **Incidents**.
> "Five citizens report the same flood. A naive system shows five incidents. Responders waste hours.
> Nexora computes a weighted similarity — text, category, distance, time — and *suggests* a possible duplicate: **68% similar, 800 metres apart, 20 minutes apart.**"

Click **Confirm group** (by an authorised coordinator).
> "A human confirms. Nothing is auto-merged, nothing is deleted — every original report stays here in the timeline, auditable forever. One incident ID, full history."

### 3:00–3:45 — Damage AI (show humility = trust)
Open **Damage AI**, upload the flood photo, click assess.
> "Gemini looks at the photo: category, severity, hazards, affected infrastructure, next steps — **and its limitations.** Notice the label: *preliminary, unverified.* We explain *why* the severity was chosen, and we never claim a building is structurally safe from a photograph. Only qualified personnel confirm."

### 3:45–4:15 — Heatmap + Alerts (the responder's view)
Open **Heatmap**: zoom once, filter Critical, click a marker.
> "Every report with GPS becomes a live operational picture — clustered by zoom, coloured by severity, click any marker for the full incident. Locations shown publicly are rounded to ~1 km — no citizen's exact home is exposed."

Open **Public alerts**: create *Flood Warning*, 5 km radius, preview, publish.
> "A coordinator targets alerts by radius or region, with expiry — alerts auto-expire, and every publish is written to an audit log. GPS targeting is opt-in only. And we never claim an SMS was delivered unless a provider confirms it — here, delivery is honestly in-app."

### 4:15–4:45 — Offline mode (closer that lands) ⚡ never cut
Open **Offline mode**. Toggle DevTools → Network → **Offline** (or pull Wi-Fi).
> "Network down. The banner appears — no fake 'connected' lies. Now she files a report…"
Type one line, save offline.
> "Saved locally with its original timestamp and a client-generated ID. On reconnect it syncs automatically — no duplicates, retries with visible errors, nothing silently deleted. And the safety guides offline are labelled *predefined guidance*, not fresh AI."

Untick Offline. Let the sync happen. Point at pending count dropping to zero in the nav badge.

### 4:45–5:00 — Close (repeat the one idea)
> "Verified numbers. Human-confirmed incidents. Honest AI labels. Reports that survive the network dying.
> **Nexora turns panic into a verified plan.** Thank you — we'd love your questions."

---

## 3. Slide outline (only if slides are required — max 6)

1. **Title** — "Nexora — From panic to a verified plan" + the one-sentence rule.
2. **The 2 a.m. problem** — 3 failures (who to call / duplicates / network dies).
3. **Live demo** — skip content slides; judges remember demos, not bullet points.
4. **Trust architecture** — diagram: Citizen → Proxy (key server-side, numbers stripped) → Gemini → Verified directory → Report.
5. **Scoring evidence** — 14 test suites, lint gate, strict CSP, APG accessibility (numbers from §4).
6. **Close** — repeat the one idea + "Questions welcome."

---

## 4. Scoring-parameter map (say these numbers out loud)

| Parameter | Your proof line |
|---|---|
| Problem alignment | "We implemented the brief's exact flood scenario — and honoured its exact constraint: no fabricated contacts, AI never shown as fact." |
| Security | "There is **no browser code path to Google at all**. The key exists only server-side; CSP is `connect-src 'self'`; 30 req/min/IP; MIME allowlist; model phone numbers stripped twice; errors sanitised." |
| Code quality | "Strict TypeScript with `noUnusedLocals`, ESLint gate, pure engines per feature, injectable proxy dependencies, zero console/TODO debt." |
| Testing | "14 Vitest suites — engines, proxy (incl. damage + sync), duplicate detection, offline queue, map, and full UI flows including keyboard tab tests." |
| Accessibility | "Skip-link, APG tabs with arrow keys, focus-trapped modal, aria-live results, ≥44 px targets, reduced-motion/transparency and Windows High Contrast support." |
| Efficiency | "Code-split lazy panels, memoised result card, local-first storage, zero-dependency proxy, static deploy." |

---

## 5. Tough judge questions — winning one-line answers

- **"Is the Gemini key in the frontend?"** → "No — and it *can't* be. There is no direct-call code path; any `VITE_`-prefixed key would be world-readable, so the browser only talks to our same-origin proxy."
- **"What stops the AI inventing a phone number?"** → "Two independent layers: the proxy strips model numbers, and the client rebuilds calls only from the verified directory. Tests on both sides prove it."
- **"Where is the database?"** → "Local-first by design: reports live in the browser, the proxy is stateless. In production the sync endpoint maps 1-to-1 onto a database table — the client IDs make it idempotent."
- **"Can duplicate detection merge wrongly?"** → "It never merges at all — it only *suggests*, with the score breakdown visible. A coordinator confirms, and originals are preserved and detachable."
- **"Can your damage AI be wrong about safety?"** → "Yes — which is why every assessment shows confidence, limitations, and 'preliminary — pending qualified personnel'. We explicitly forbid the model from claiming structural integrity from a photo, in the prompt."
- **"Did you fake SMS alert delivery?"** → "No. Channels without a configured provider are labelled in-app only. We never claim delivery without provider confirmation."
- **"Why no Google Maps?"** → "Security. Tiles would force us to loosen the CSP that scored us 100. Our SVG map plots real coordinates, clusters, filters — with zero external calls."
- **"What if Gemini is down during a real disaster?"** → "The local engine produces a full triage offline, reports queue and sync later, and predefined safety guides remain available. The app never dead-ends."
- **"How do you protect reporter location?"** → "GPS is explicit opt-in only; public coordinates are rounded to ~1 km; nothing is tracked continuously."
- **"Is this real data or demo data?"** → "Seeded examples are clearly labelled examples. Everything you create in this demo is a real, persisted report in the app."

---

## 6. Feature checklist (tick before presenting)

- [ ] Analyse (text + photo + GPS) → verified calls
- [ ] 11-language switch (only "Nexora" untranslated)
- [ ] Reports board → open/share/download report
- [ ] Incidents → suggest → confirm group → timeline shows originals
- [ ] Damage AI → severity + rationale + limitations
- [ ] Heatmap → zoom, filter, marker → incident
- [ ] Public alerts → create, preview, publish, audit log
- [ ] Offline → create offline → reconnect → auto-sync, no duplicates
- [ ] Accessibility: keyboard-only path through tabs works

---

## 7. Emergency fallbacks (if something breaks on stage)

| Failure | Recovery line |
|---|---|
| Gemini slow/down | "Offline engine takes over — watch, same structured plan." (It is labelled honestly in the UI.) |
| GPS permission denied | "GPS is opt-in — typed location works exactly the same." |
| Photo upload fails | Use the pre-loaded example text result; show a previous Damage assessment card. |
| Page looks stale/old | Ctrl+Shift+R, continue talking — never apologise, never debug live. |
| Judge asks something you don't know | "Great question — that's on our roadmap; here's what we built instead…" then pivot to a strength. |

**Golden rule: never debug live. Talk over any glitch in one sentence and move to the next feature.**

---

*Run `npm run lint` → `npm test` → `npm run build` → `npm run dev:full` one by one before you present. Good luck — you've built the safety story judges can't argue with. 🏆*
