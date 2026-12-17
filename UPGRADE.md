# UPI Rakshak — Advanced Fraud Intelligence Upgrade

This upgrade adds independent fraud-intelligence modules on top of the existing
app. The original design, colour palette, typography, navigation, engine rules,
APIs, database tables and all 550-key translations are preserved.

## Version management and rollback

| Item | Value |
| --- | --- |
| Original version | Branch `main`, tag `v1.0-original` (commit `21d82cd`) |
| Upgraded version | Branch `upgrade-v2` (committed locally; deployed to `https://upi-rakshak-egz755.freebuff.site` on 2026-12-17) |
| Archive backup | `backups/upi-rakshak-v1.0-original.tar.gz` (source code and config; no `node_modules`, `dist`, `data`, `.env`) |
| Published site | Live site now runs the upgraded version. Roll back with `git switch main`, rebuild, and deploy the `main` build again. |

The original database file (`data/rakshak.db`) was not copied into the archive
and is never deleted by a rollback.

### Compare the two versions

```bash
git diff v1.0-original..upgrade-v2 --stat
git log --oneline v1.0-original..upgrade-v2
```

### Restore the original version

Option A — tested script (needs a clean working tree):

```bash
bash scripts/rollback-to-original.sh
# The script switches to branch main. Local data/ and .env files stay in place.
# To return to the upgrade later: git switch upgrade-v2
```

Option B — manual with git:

```bash
git switch main
```

Option C — manual without git:

1. Stop the server.
2. Extract `backups/upi-rakshak-v1.0-original.tar.gz` into a separate folder.
3. Keep your existing `data/` folder and `.env` file. Do not copy them from the
   archive.
4. Run `npm install`, `npm run build` and `npm start` in that folder.

Rollback was tested: the script switched to `main`, the new modules were gone,
the old tests still passed, and `data/` still contained `rakshak.db`.

## Features

### Implemented

1. **Payment Intent Intelligence** (`#/intent`)
   - Input: message, QR image, claimed purpose, claimed amount.
   - Decodes the QR on the device with the existing `jsqr` decoder. Extracts
     payee address, payee name, amount, note, currency, reference and QR type.
   - Detects receive-money claims paired with a payment QR, amount mismatch,
     recipient mismatch, refund claims with payment requests, suspicious QR
     notes, autopay mandates and non-UPI QR content.
   - Shows decoded fields, claimed fields, evidence, risk score, category and
     recommended actions. Never verifies bank transactions and never pays.

2. **Scam Conversation Intelligence** (`#/conversation`)
   - Input: paste many messages, upload a `.txt` file, or add messages one by
     one with an optional approximate time. Order is preserved.
   - Detects stages: impersonation, fake credibility/KYC, urgency and
     intimidation, credential theft, suspicious payment instruction, payment
     approval manipulation.
   - Shows risk score, scam category, stage evidence, timeline, overall
     explanation and recommended actions.
   - Ordinary conversations stay low risk. The UI states that a result is not
     proof of crime.

3. **Before You Pay** (`#/before-pay`)
   - Input: recipient UPI ID, amount, purpose and optional message.
   - Detects unexpected upfront payments, government impersonation
     indicators, inconsistent claims, amount mismatch, suspicious claims,
     message red flags and look-alike UPI IDs.
   - Shows score, indicators, evidence and action. An unfamiliar UPI ID is not
     treated as fraudulent. No bank access.

4. **Regional Language Intelligence**
   - Language detection from script plus transliterated words, with a
     code-mixed flag.
   - Regional phrase detection for English, Hindi, Telugu, Tamil, Kannada,
     Malayalam, Bengali and Marathi, including common code-mixed/transliterated
     lines. Findings reuse existing rule IDs and explanations.
   - Shown as a panel on the existing result page with language chips, quoted
     evidence and the original message preserved.

5. **Emergency Protection Mode** (`#/emergency` and an "Already Scammed?"
   section on the home page)
   - Option A: steps for users who have not paid.
   - Option B: steps for users who lost money, with clickable `tel:1930`,
     `https://cybercrime.gov.in`, and bank contact guidance.

6. **Scam Intelligence Report (PDF)**
   - "Download PDF report" button on the existing result page and on each new
     module result.
   - Includes analysis ID, timestamp, detected language, category, risk score,
     red flags, evidence, QR results when present, recommendations and limits.
   - PDF pages are rendered on the device with the browser canvas, then packed
     into a real `.pdf` file with a small built-in writer. Indian scripts render
     with system fonts. No new dependency.
   - A privacy note tells users not to share the report publicly.

7. **Community Scam Intelligence** (`/api/intelligence` plus a new section on
   the existing dashboard)
   - Repeated scam-message keyword patterns counted from real report
     descriptions.
   - Emerging categories: this week vs last week, from real report counts.
   - Recently reported suspicious handles: UPI IDs and masked phone numbers
     from the last 7 days.
   - Report frequency chart for the last 30 days.
   - Same endpoint exists in both the Node server and the Cloudflare Worker
     adapter. All reports are labelled unverified.

8. **New "Tools" navigation link** that opens `#/tools` with cards for the new
   modules. Existing navigation items and layout are unchanged. The home page
   also shows the tools and the "Already Scammed?" section.

### Partially implemented / honest limits

- **New-module interface translations:** 20 of the 22 non-English languages
  have generated translations for the 307 new-module keys (same machine-draft
  approach as the existing dictionaries). **Kashmiri (`ks`) and Bodo (`brx`)**
  are not supported by the translation endpoint, so the new-module text falls
  back to English for those two languages. The existing 550-key dictionaries
  for all 23 languages are complete and were not changed.
- **Regional phrase detection** is implemented and tested for the eight named
  languages only. Other languages still get the existing interface and base
  engine, not regional phrase detection.
- **PDF download:** the PDF builder is unit-tested and the project builds, but
  the actual browser download and print layout were not viewed in a real
  browser in this environment. The user should click the button once and check
  the saved PDF.
- **UI visual check:** new pages reuse existing responsive components and
  classes, but were not visually reviewed in a browser or on mobile sizes.

### Not implemented

- Bank/payment verification through any external service (deliberately not
  added; the app never contacts banks or NPCI).
- Regional phrase rules for the other 15 scheduled languages.
- Automatic publishing of the upgrade (intentionally not done).

## Files created

- `src/upgrade/en.ts`, `src/upgrade/i18n.tsx`, `src/upgrade/translations.generated.ts`
- `src/engine/regional.ts`, `src/engine/intent.ts`, `src/engine/conversation.ts`, `src/engine/beforePay.ts`
- `src/lib/pdfReport.ts`, `src/lib/report.ts`
- `src/components/LanguageAnalysisPanel.tsx`, `src/components/UpgradePdfButton.tsx`, `src/components/CommunityIntelligence.tsx`
- `src/pages/IntentPage.tsx`, `src/pages/ConversationPage.tsx`, `src/pages/BeforePayPage.tsx`, `src/pages/EmergencyPage.tsx`, `src/pages/ToolsPage.tsx`
- `src/engine/upgrade.test.ts`, `server/intelligence.test.mjs`, `server/worker.intelligence.test.mjs`
- `scripts/generate-upgrade-translations.mjs`, `scripts/verify-upgrade-translations.mjs`, `scripts/rollback-to-original.sh`
- `UPGRADE.md`

## Files modified

- `src/engine/types.ts` (optional `languageAnalysis` field)
- `src/engine/engine.ts` (appends regional findings and language analysis to message results; existing rules untouched)
- `src/engine/index.ts` (exports new modules)
- `src/App.tsx` (new hash routes; existing routes unchanged)
- `src/components/Layout.tsx` (one new "Tools" nav link)
- `src/pages/HomePage.tsx` (tools section and "Already Scammed?" section added)
- `src/pages/ResultPage.tsx` (PDF button and language panel added)
- `src/pages/DashboardPage.tsx` (community intelligence component added below existing dashboard)
- `src/lib/api.ts` (client for `/api/intelligence`; existing functions unchanged)
- `server/index.mjs` and `server/worker.mjs` (new `/api/intelligence` endpoint; existing routes unchanged)
- `extension/rakshak-engine.js` (rebuilt from the updated engine; extension test passes)
- `.gitignore` (ignores local `backups/`)

## Database changes

None. No table or column was added, removed or renamed. The intelligence
endpoint reads the existing `reports` table only. Existing data is preserved.

## External dependencies

None added. No new npm package, no paid API, no external service. The existing
`jsqr`, React, Express and `node:sqlite` are reused. Upgrade translations were
generated with the same public translation endpoint already used for the
existing dictionaries.

## Testing results

- `npx tsc --noEmit` — passed.
- `npx vitest run` — 79 tests in 9 files passed:
  existing 58 tests (engine, hybrid, i18n, reports, feedback, extension) plus
  21 new tests (regional detection, payment intent, conversation, before you
  pay, PDF builder, Node intelligence endpoint, Worker intelligence endpoint).
- `npm run build` — passed (Vite production build).
- `npm run build:extension` — passed (`extension/rakshak-engine.js`, 122,332 bytes).
- `node scripts/verify-upgrade-translations.mjs` — 307 keys, 20 languages, 0 problems (placeholders and terms intact).
- Server smoke test on a temporary database (port 8899): health 200, index 200,
  `/api/intelligence` empty state, report POST 201, `/api/intelligence` with
  real counts/pattern/trend/handle, `/api/dashboard` 200.
- Rollback test — passed (see above).
- Browser checks on the upgraded build: Tools page, Conversation example (score 100, 5 stages), Before You Pay validation and scam result (score 100), Payment Intent with a QR image (score 100, decoded fields and mismatches), Emergency page links, Dashboard community intelligence with real reports, Result page language panel, and the PDF download button (a valid PDF file was created). Console had no errors.
- Fixes after the browser check: (1) the Regional language panel showed "Explanation language: Language" instead of the selected language name; it now shows the real language name. (2) Native-script OTP requests such as "OTP बताएं" were not matched by the regional rule and were wrongly treated as negated by "नहीं तो"; both are fixed and covered by a new test. The suite now has 80 tests and all pass.
- Production deploy checked after publishing: page, new JS bundle, `/api/health`, `/api/dashboard` and `/api/intelligence` all return 200, and the production Conversation example works in the browser. Production data in D1 was not changed.
