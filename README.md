# UPI RAKSHAK — Think Before You Pay. Stay Safe with UPI Rakshak.

**Your multilingual digital payment safety companion.**

UPI Rakshak is a working hackathon product that helps people in India check
suspicious payment messages, QR codes and UPI payment details **before** they
pay. It combines a rule-based fraud detection engine, an in-browser QR decoder
and English screenshot reader, a multilingual interface, community reporting
backed by a real SQLite database, and a live analytics dashboard.

It is an independent public-awareness tool. It is **not affiliated with NPCI,
RBI or any bank**, and a low risk score does not guarantee safety.

## Features

- **Rule-based fraud detection engine** (TypeScript, separate from the UI):
  urgency, fake KYC / credential requests, payment fraud, impersonation and
  suspicious-link indicators. Weighted 0–100 score, one finding per rule group,
  combination bonuses, configurable thresholds, and a full explanation of every
  rule that contributed. Text analysis runs entirely in the browser.
- **Scam Checker** with three working input modes:
  - **Message**: paste an SMS / WhatsApp message, use sample suspicious messages,
    clear and analyse.
  - **UPI details**: UPI ID, amount and payment note. Unknown UPI IDs are never
    labelled fraudulent; they get 0 points plus a clear "unverified" note.
  - **Image**: upload a payment screenshot or QR image (PNG / JPG / WebP, up to
    5 MB). The app first tries to decode a QR code in the browser; if there is
    no QR, it reads English text on the device with Tesseract.js.
- **QR Code Check**: decodes QR images with `jsqr`, parses `upi://pay` and
  `upi://mandate` URIs, extracts payee name, UPI ID, amount and note, and
  compares what the QR actually does with what the user was told. Scanning a
  payment QR when told it is to "receive money" produces a high-risk warning.
  A payment QR by itself is never called malicious.
- **Analysis result page**: risk score and classification (Low 0–25, Caution
  26–50, Suspicious 51–75, High 76–100), scam category, exact quoted phrases,
  red flags with points, risk combinations, recommended actions, QR details,
  important limits, and a **Copy analysis report** button.
- **Multilingual interface**: all 23 languages (English + 22 scheduled Indian
  languages) have complete dictionaries in their native scripts, with English
  technical terms preserved (UPI, QR, KYC, OTP, PIN, CVV, 1930). The selected
  language is saved and persists across pages and reload.
- **Voice input and output**: a mic button in the message checker uses the
  browser Speech Recognition API to turn speech into text for the existing
  engine. The result page can read the score, red flags, recommendations and
  language note aloud with a Stop button. Manual typing always works.
- **Explainable hybrid scoring**: every result shows rule points, combination
  points, model points, the final score and the classification reason. A text
  model interface exists, but no text model is configured in this build, so
  the UI honestly shows the model as **Not active**. Rules-only results are
  never called machine learning.
- **Wrong-result feedback and review queue**: users can report a false positive
  or false negative from a result page or the `/review` page. Feedback is stored
  in a separate table, never changes the score, and is never used to train a
  model automatically. Authorised reviewers open the queue with
  `RAKSHAK_ADMIN_TOKEN`, inspect the message, rules and score, mark the
  classification correct or incorrect, and suggest rule adjustments.
- **Chrome MV3 extension**: select text on any page, right-click and choose
  **Check with UPI Rakshak**. The local engine bundle analyses the text and
  shows a compact panel with score, classification, red flags and recommended
  action. **Open full analysis** opens the main site and auto-analyses the
  text. Text leaves the page only when the user clicks that button.
- **Community Scam Reporting**: report a suspicious UPI ID and/or Indian mobile
  number, category, description and report date. Validated on client and
  server, de-duplicated within 24 hours, stored in SQLite, shown in a recent
  reports list with phone numbers masked. Reporter details are not collected.
- **Community Dashboard**: live KPIs, scam category donut chart, 14-day
  reporting activity chart, most reported UPI IDs and frequently reported phone
  numbers (masked), built only from real submitted reports, with a clear empty
  state when there are no reports.
- **Responsive, accessible UI**: mobile-first layout, large touch targets,
  semantic landmarks, labelled inputs with inline errors, visible focus states,
  reduced-motion support and no decorative animation.

## Quick start

Requirements: **Node.js 22.5 or newer** (uses the built-in `node:sqlite`
module; developed and tested on Node 26.5.1) and npm.

```bash
npm install
npm run dev
```

`npm run dev` runs two processes with `concurrently`:

- API + SQLite server on `http://127.0.0.1:8787` (`npm run dev:api`)
- Vite dev server on `http://127.0.0.1:5173` (`npm run dev:web`), which proxies
  `/api` to the API server

Open `http://127.0.0.1:5173`.

### Production mode

```bash
npm run build     # TypeScript check + Vite production build into dist/
npm start         # Express serves dist/ and the API on http://127.0.0.1:8787
```

The database is created automatically at `data/rakshak.db` on first start
(ignored by git). The dashboard starts empty until real reports are submitted.

### Tests

```bash
npm test          # runs all 58 tests with Vitest
npm run build:extension   # rebuilds extension/rakshak-engine.js from the engine
```

- `src/engine/fraudEngine.test.ts` — 29 tests: the 10 required scenarios plus
  false-positive checks (normal bank SMS, ordinary chat, legitimate UPI
  reminder), scoring/threshold behaviour, UPI handles, URLs, QR intents and
  selected Hindi/Telugu patterns.
- `src/engine/hybrid.test.ts` — 7 tests: explainable score breakdown, model
  guardrails (cap, confidence, no lowering), and honest inactive-model results.
- `src/i18n/i18n.test.ts` — 7 tests: all 23 dictionaries registered and
  complete, all keys non-empty with no broken tokens, placeholder parity,
  technical terms preserved, native-script ratio, untranslated-sentence limit,
  engine/rule/combo/recommendation coverage and interpolation.
- `server/reports.test.mjs` — 8 tests: validation, phone normalisation and
  masking, duplicate handling, empty and populated dashboard, JSON errors,
  security headers and rate limiting (uses an in-memory SQLite database).
- `server/feedback.test.mjs` — 4 tests: feedback validation, separate storage,
  admin auth (missing/wrong/unset/valid key), review decisions, stats and
  misclassified rule patterns.
- `server/extension.test.mjs` — 3 tests: extension manifest permissions and
  local engine bundle analysis.

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | API / production web server port (invalid values fall back to 8787) |
| `HOST` | `127.0.0.1` | Bind address |
| `RAKSHAK_DB_PATH` | `data/rakshak.db` | SQLite file path |
| `RAKSHAK_DISABLE_RATE_LIMIT` | unset | Set to `1` only for tests/development to disable the POST limit |
| `RAKSHAK_ADMIN_TOKEN` | unset | Reviewer access key for `/api/admin/feedback` and the `/review` dashboard. When unset, admin endpoints return `503 ADMIN_NOT_CONFIGURED` |

Risk thresholds are in `src/engine/config.ts` (`DEFAULT_THRESHOLDS`) and can
also be passed per call as `analyzeMessage(text, { thresholds })` /
`analyzeQrContent(raw, { claim, thresholds })`.

### Resetting community data

Stop the server, then delete the database files:

```bash
rm -f data/rakshak.db data/rakshak.db-wal data/rakshak.db-shm
```

The next start creates a fresh, empty database. There are no seed or demo
reports anywhere in the codebase.

## Chrome extension (MV3)

The extension is a separate folder deliverable in `extension/`.

1. Run `npm start` (or `npm run dev`) so the website runs on
   `http://127.0.0.1:8787`.
2. In Chrome or Edge, open `chrome://extensions`, switch on **Developer mode**
   and click **Load unpacked**. Select the `extension/` folder.
3. Select text on any web page, right-click and choose
   **Check with UPI Rakshak**. A compact panel shows the score, classification,
   red flags and recommended action.
4. Click **Open full analysis** to open the checker with the same text. Only
   then is the text sent to the website URL configured in the popup.

Permissions: `contextMenus`, `activeTab`, `scripting`, `storage`. There are no
host permissions, no browsing history access and no password access. Analysis
uses the local bundled engine (`extension/rakshak-engine.js`, built from
`src/extension/engineEntry.ts` with `npm run build:extension`). The default
website is `http://127.0.0.1:8787`; the popup lets you change it.

## How it works

```text
Browser
  ├─ Pages / components (React + TypeScript + Tailwind CSS v4)
  ├─ Fraud engine (src/engine)         ← pure functions, no network, no UI
  ├─ QR decoder (jsqr) and OCR (tesseract.js, lazy-loaded)
  └─ Reports API client (src/lib/api.ts)
          │  /api/reports, /api/dashboard
          ▼
Express 5 server (server/index.mjs)
  ├─ Validation, duplicate check, in-memory rate limit, security headers
  ├─ node:sqlite database (data/rakshak.db, WAL mode)
  └─ Serves the built frontend (dist/) in production
```

### Fraud detection engine (`src/engine/`)

- `rules.ts` — weighted text rules in five groups (urgency, fake KYC, payment
  fraud, impersonation, suspicious links) and four QR rules. English patterns
  plus a limited set of Hindi and Telugu patterns. Negated safety warnings
  ("never share your OTP") are skipped by credential/KYC rules.
- `engine.ts` — collects findings (deduplicated per rule group), adds
  combination bonuses, caps the score at 100 and produces an explained
  `AnalysisResult`. Key-safety checks keep legitimate bank notifications,
  ordinary chat and legitimate UPI reminders at low risk.
- `qr.ts` — parses UPI QR instructions and compares them with the user's claimed
  intent (receive money / pay / unsure) and any claimed amount.
- `upi.ts` — UPI ID validation and careful handle checks. Common PSP handles are
  recognised, and look-alike/copycat handles get a caution-level signal. Unknown
  handles get **zero** risk points and an "unverified" note.
- `urls.ts` — URL extraction, shorteners, IP-address URLs, suspicious TLDs,
  look-alike brand domains, obfuscation and redirect patterns.
- `config.ts` — thresholds, category labels and known lists.

### QR and image analysis

QR decoding uses `jsqr` on an in-browser canvas. Image text reading uses
`tesseract.js` with the `eng` language pack. The Tesseract library, worker and
trained data are loaded lazily on first OCR use from public CDNs
(`cdn.jsdelivr.net`, `tessdata.projectnaptha.com`, `unpkg.com`); the uploaded
image itself never leaves the browser. QR decoding and all text analysis need
no network once the page is loaded. The production Content-Security-Policy
allows only these origins for OCR assets.

### Community reports API

All `/api` responses are JSON. Request bodies are limited to 16 KB.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/reports` | Submit a report |
| `GET` | `/api/reports?limit=5` | Public recent reports and total (limit 1–20) |
| `GET` | `/api/dashboard` | Aggregated totals, categories, top IDs/phones, 14-day activity, recent reports |
| `POST` | `/api/feedback` | Submit false-positive or false-negative feedback; returns a receipt only |
| `GET` | `/api/admin/feedback` | Reviewer queue, stats and most misclassified rule patterns (requires admin token) |
| `PATCH` | `/api/admin/feedback/:id` | Mark a case correct or incorrect and add a note or suggested rule adjustment (requires admin token) |

Admin endpoints accept `Authorization: Bearer <RAKSHAK_ADMIN_TOKEN>` or
`X-Admin-Token: <RAKSHAK_ADMIN_TOKEN>`. Feedback never changes the engine and is
never used for training. The public feedback endpoint returns only the receipt
(`id`, `resultId`, `category`, `status`, `createdAt`). The UI keeps the
reviewer key only in `sessionStorage` for the current tab session.

`POST /api/reports` accepts:

```json
{
  "upiId": "name@bank",
  "phone": "9876543210",
  "category": "fake_refund_qr",
  "description": "What happened (10 to 500 characters)",
  "reportDate": "2026-12-16"
}
```

- Provide a valid UPI ID, a valid Indian mobile number, or both.
- Categories: `fake_kyc`, `electricity_scam`, `fake_refund_qr`,
  `lottery_prize`, `job_investment_scam`, `impersonation`, `otp_pin_theft`,
  `suspicious_link`, `suspicious_payment_request`, `other`.
- `reportDate` is a real calendar date between `2020-01-01` and today in India
  Standard Time.
- A repeat report for the same UPI ID or phone plus the same category within 24
  hours returns `200` with `duplicate: true` and is not added again.
- New reports return `201`. Validation failures return `400` with
  `error: "VALIDATION"` and per-field codes.
- At most 15 POST requests per IP address per 10 minutes are accepted in memory;
  the IP is never stored in the database.
- Phone numbers are stored normalised (`+91XXXXXXXXXX`) and returned publicly
  only in masked form, for example `+91 98••••••10`.
- No reporter name, email, IP, OTP, UPI PIN or other credential is collected or
  stored.

SQLite table: `reports(id, upi_id, phone, category, description, report_date,
created_at, dedupe_key)` with indexes on creation time, UPI ID, phone, category
and dedupe key.

## Multilingual support — honest status

All **23 languages** (English plus the 22 scheduled Indian languages) have
complete dictionaries with all 550 interface keys: navigation, buttons,
labels, placeholders, checker, risk levels, explanations, scam categories, red
flags, recommendations, QR results, reports, dashboard, errors, voice controls,
explainable scoring, feedback and review screens. Each language is a separate
file in `src/i18n/dictionaries/`, loaded by the central registry
(`src/i18n/index.tsx`). The selected language is saved in `localStorage` and
persists across pages and reload.

Scripts: Hindi, Marathi, Sanskrit, Konkani, Dogri, Maithili, Nepali and Bodo
use Devanagari; Meitei uses Meetei Mayek; Santali uses Ol Chiki; Urdu, Sindhi
and Kashmiri use Perso-Arabic (RTL). Technical terms UPI, QR, KYC, OTP, PIN,
CVV and 1930 stay in Latin script.

**Drafting note:** 20 dictionaries were translated with a public translation
endpoint and then repaired for placeholders and terms. **Kashmiri (`ks`) and
Bodo (`brx`) are AI-drafted** because the endpoint does not support them. All
non-English dictionaries are machine/AI drafts and would benefit from review
by native speakers before public release.

Risk analysis logic is language-neutral, but the engine's scam-keyword rules
are currently implemented and tested for **English, with selected Hindi and
Telugu patterns**. Detection in the other languages is **not** claimed.

## Voice support — honest status

Voice input uses the browser `SpeechRecognition` / `webkitSpeechRecognition`
API (Chrome and Edge). It works best in English, Hindi and Telugu; other
languages depend on the browser and the device. If speech recognition is not
available, the UI shows a message and manual typing still works. Voice output
uses `SpeechSynthesis` and picks a voice for the selected language when the
device has one; otherwise it uses the closest available voice. No paid or
cloud voice service is used.

## Verification and known limitations

What was verified during development:

- TypeScript check (`npx tsc --noEmit`), production build (`npm run build`),
  extension bundle build (`npm run build:extension`) and all 58 Vitest tests
  pass: engine, hybrid scoring, i18n (all 23 dictionaries), reports API,
  feedback/review API and extension bundle.
- Server smoke test against the production build on a local port: static page,
  reports/dashboard API, feedback submit, admin auth (missing/wrong/valid key),
  reviewer PATCH and updated stats/patterns.
- Earlier browser journey checks: homepage → sample suspicious message →
  analyse → result; QR image upload and decode → receive-money mismatch
  warning; image upload → English OCR → result; UPI details validation and
  unknown-UPI low-risk result; community report validation, submission,
  duplicate handling and live dashboard.
- Not checked in this environment: real microphone speech recognition,
  browser voice output, loading the unpacked extension in Chrome, and manual
  clicks through the new `/review` UI. These need a manual browser check.

Limitations that are intentional and stated in the UI:

- **Rule-based checks can miss new or unusual scam wording.** A low score means
  few known warning signs were found, not that content is safe.
- **UPI IDs, payee names, phone numbers and QR recipients cannot be verified.**
  Recognising a handle (for example `@okaxis`) does not prove ownership. A
  community report is unverified and is not proof of fraud.
- **QR analysis reads the payment instruction.** It does not contact the payee,
  bank or NPCI, and a UPI payment QR is not malicious by itself.
- **Image text reading (OCR) is English-only** and downloads a language pack on
  first use. QR decoding works offline; OCR needs network access for that first
  download.
- **Community data lives in a local SQLite database** (`node:sqlite`), not a
  managed cloud database. Running it as a public multi-user service requires a
  Node host with persistent storage, HTTPS, and additional moderation/abuse
  controls. Reports are not verified by moderators, and there is no admin
  review or delete UI.
- **Rate limiting is in-memory** and resets when the server restarts. It is
  suitable for a single instance, not a distributed deployment.
- **All 23 UI dictionaries are complete, but non-English strings are
  machine/AI drafts.** Kashmiri and Bodo were written by hand by an AI because
  the translation endpoint does not support them. Native-speaker review is
  needed before public release.
- **No text-classification model is active in this build.** The hybrid scoring
  interface is implemented with guardrails (a model could add at most 12
  points, needs confidence >= 0.6 and `scam_like`, never removes rule points or
  lowers a result). Remaining results use rules only and the UI says so.
- **Browser voice support varies.** Speech recognition needs Chrome/Edge and
  usually internet; speech synthesis depends on voices installed on the
  device. Manual typing always works.
- **Feedback is reviewed by humans, not used for automatic training.** There is
  no automatic rule change, no auto-labelling and no model retraining.
- No paid AI or third-party verification APIs are used, and no scam statistics
  are invented. All dashboard numbers come from reports actually stored in the
  database.

## Emergency help

If money has already left your account or you shared an OTP, UPI PIN or bank
password, call the national cybercrime financial fraud helpline **1930** and
report at **cybercrime.gov.in** without delay. Also inform your bank. UPI
Rakshak never asks for your OTP, UPI PIN or bank password.

## Project structure

```text
src/
  App.tsx                  hash-route switch and layout
  main.tsx                 React entry + I18nProvider
  index.css                Tailwind v4 theme and reusable component classes
  engine/                  pure fraud detection engine + tests
  i18n/                    language registry, 23 complete dictionaries, tests
  lib/                     router, storage, API client, QR/OCR image tools, voice helpers, formatters
  components/              Layout, UI primitives, ImageDropzone, AnalysisResultView, ScoreBreakdown, FeedbackPanel, Charts
  pages/                   Home, Checker (message/UPI/image), QR, Result, Reports, Dashboard, Review
  extension/engineEntry.ts Entry point for the local extension engine bundle
scripts/
  build-extension.mjs      Builds extension/rakshak-engine.js from the engine
  generate-translations.mjs / repair-translations.mjs  Dictionary generation and repair
  make-extension-icons.ps1 Icon generator
server/
  index.mjs                Express API, SQLite storage, validation, feedback/review, admin auth, static dist
  reports.test.mjs         Reports API/database tests
  feedback.test.mjs        Feedback and review queue tests
  extension.test.mjs       Extension manifest and engine bundle tests
extension/                 Chrome MV3 extension (load unpacked)
  manifest.json background.js content.js popup.html popup.js rakshak-engine.js icons/ README.md
public/favicon.svg
index.html
```

## Tech stack

Free and open source only: React 19, TypeScript, Vite 7, Tailwind CSS v4,
Express 5, Node built-in `node:sqlite`, `jsqr`, `tesseract.js`,
`lucide-react`, `@fontsource-variable/manrope` (self-hosted Manrope font), and
Vitest.
