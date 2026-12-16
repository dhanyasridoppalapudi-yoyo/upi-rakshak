# Handoff notes — UPI Rakshak (stretch goals + 22-language work)

Use this file to continue the work in a new chat or from another account.
Read this whole file before you start. It has the task, the current state,
the exact remaining steps, and a copy-paste prompt at the end.

## Project facts

- Folder: `C:\Users\ASUS\OneDrive\Desktop\exp` (Windows, Git Bash on Windows).
- Node 26.x. Use forward-slash paths in bash. Write paths with `/`.
- Stack: Vite 7 + React 19 + TypeScript + Tailwind CSS v4, Express 5,
  Node built-in `node:sqlite` (`data/rakshak.db`), `jsqr`, `tesseract.js`.
- No git repository exists. There is no commit history.
- Do not rebuild the app. Keep the design, database, rule engine, reports,
  dashboard, and existing pages. Do not remove working features.
- Style: simple English like ASD-STE100. Short sentences, active voice.

## Original task (keep this scope)

1. Complete translations for all 22 scheduled Indian languages + English (23
   total): homepage, nav, buttons, labels, placeholders, checker, risk levels,
   explanations, scam categories, red flags, recommendations, QR results,
   reports, dashboard, errors, success/loading messages, instructions.
   Separate dictionaries, central registry, native scripts/Unicode, saved
   language preference, language persists across pages, fraud explanations
   translated. No placeholder/partial claims. Be honest about gaps.
2. Stretch 1 — Accessibility: browser voice input (mic button in checker,
   speech -> text -> existing engine), voice output on results (score,
   indicators, recommendations, selected language, stop control), large
   buttons, high contrast, keyboard and screen-reader friendly. Free browser
   APIs only. Manual input always works.
3. Stretch 2 — Chrome MV3 extension: select text -> context menu "Check with
   UPI Rakshak" -> local engine analysis -> compact panel (score,
   classification, red flags, recommended action) + "Open full analysis" on
   the main site. Minimal permissions. No history/passwords. No sending text
   to a server without user action. Reuse the engine. Installation
   instructions. Separate folder deliverable.
4. Stretch 3 — Hybrid explainable scoring: rules + model-based interface.
   Free options only. If no model can be integrated, keep the interface and
   honestly show the model as not active. Never pretend rules-only is ML.
   Show rules triggered, evidence, model classification/confidence when
   available (not fraud probability), final score, and reason. The model
   must not override strong safety rules without justification.
5. Part 5 — False-positive review screen: two feedback options (incorrectly
   flagged / suspicious classified safe), save analysis reference,
   category, reason, date; queue; admin dashboard (pending, confirmed
   FP/FN, reviewed, most misclassified patterns). Reviewers inspect message,
   rules, score; mark correct/incorrect; suggest rule adjustments. Feedback
   never auto-labels fraud and never auto-trains. Protect user data.
6. Test all stretch goals and mandatory features. Final checklist of
   implemented / partial / not implemented.

## Current state

### Done (code written, NOT yet checked together)

- Rule engine (35 text rules, 4 QR rules, 7 combos), QR/OCR,
  reports/dashboard SQLite/Express from earlier work.
- Translations infrastructure:
  - `src/i18n/dictionaries/en.ts` = source of truth, 550 keys. New key groups:
    `nav.review`, `nav.tagline`, `nav.primary`, `nav.mobile`, `voice.*` (17),
    explainability `result.howTitle`, `result.rulePoints/comboPoints/modelPoints/finalScore/scoreCapped/finalReasonTitle/finalReason/thresholds/evidenceLabel/modelTitle/model.*`, `feedback.*` (19), `review.*` (~60).
  - `src/i18n/languages.ts`: all 23 languages marked `complete`; `mni` uses
    Meetei Mayek.
  - `src/i18n/index.tsx`: central registry imports all 23 dictionary files.
  - `src/i18n/i18n.test.ts`: rewritten. Requires for each non-English
    dictionary: all 550 keys non-empty, no broken tokens, placeholder parity,
    terms UPI/QR/KYC/OTP/PIN/CVV/1930 preserved, native-script ratio > 0.75,
    English-identical long sentences (en[key].length > 24) at most 8,
    engine rule/combo/rec/unverified keys present.
- Stretch 3 (hybrid explainable scoring):
  - `src/engine/types.ts`: `inputText`, `ModelAssessment`, `ScoreExplanation`,
    `FeedbackType` added to result types.
  - `src/engine/model.ts`: `TextModelProvider` interface, registry,
    `createHttpTextModelProvider` (optional), guardrails: model adds max 12
    points, needs confidence >= 0.6 and `scam_like`; adds 0 when provisional
    level is suspicious/high; never removes rule points or lowers result.
  - `src/engine/engine.ts`: `buildResult` fills `explanation` + `inputText`;
    `applyModelAssessment`; `inactiveModelAssessment`; analyzers store
    `inputText` (max 5000 chars).
  - `src/engine/hybrid.ts`: `analyzeMessageHybrid` (rules first, then optional
    model). Exported from `src/engine/index.ts`.
  - No provider registered by default -> every result shows model
    `status: "not_active"` honestly.
  - UI: `src/components/ScoreBreakdown.tsx` (used in
    `AnalysisResultView.tsx`).
  - Test: `src/engine/hybrid.test.ts`.
- Stretch 1 (voice):
  - `src/lib/voice.ts` (SpeechRecognition + SpeechSynthesis helpers, BCP-47
    tags for all 23 languages, dictation, voice picker, speak/stop).
  - `src/lib/speech.ts` (`buildSpeechText`).
  - `src/pages/CheckerPage.tsx`: mic button in Message tab, live dictation,
    stop, errors, typing fallback, `voice.*` keys; also reads
    `#/check/message?text=...` and auto-analyses shared text (used by the
    extension); uses `analyzeMessageHybrid`.
  - `src/pages/ResultPage.tsx` rewritten for "Read result aloud" / "Stop
    reading", language note, unsupported/error notices, stops on unmount or
    language change, and includes `FeedbackPanel`.
  - `src/components/Layout.tsx`: banner removed, translated brand tagline and
    aria labels, nav item `nav.review`.
- Stretch 2 (extension):
  - `extension/manifest.json`, `background.js`, `content.js`, `popup.html`,
    `popup.js`, `README.md`, icons `extension/icons/icon{16,48,128}.png`,
    built `extension/rakshak-engine.js` (103092 bytes, global
    `RakshakEngine`).
  - Source: `src/extension/engineEntry.ts`, build script
    `scripts/build-extension.mjs` (`npm run build:extension`), icon script
    `scripts/make-extension-icons.ps1`.
  - Manifest permissions: `contextMenus`, `activeTab`, `scripting`, `storage`.
    No host permissions. Context menu -> local analysis -> shadow-DOM panel ->
    "Open full analysis" opens `#/check/message?text=...`.
  - Default website `http://127.0.0.1:8787`; popup stores `webBaseUrl` in
    `chrome.storage.sync`.
  - Test: `server/extension.test.mjs`.
- Part 5 (feedback + review):
  - `server/index.mjs`: separate `feedback` table; `validateFeedbackInput`;
    `validateReviewInput`; `POST /api/feedback`; `GET /api/admin/feedback`;
    `PATCH /api/admin/feedback/:id`; admin token middleware
    (`RAKSHAK_ADMIN_TOKEN` or `options.adminToken`; SHA-256 +
    timingSafeEqual; `503 ADMIN_NOT_CONFIGURED` when unset, `401 UNAUTHORIZED`
    when wrong); stats + misclassified rule pattern aggregation. Feedback
    never changes the engine and is never used for training.
  - `src/lib/api.ts`: feedback/admin client functions; `src/lib/router.ts`:
    `getHashQuery`.
  - `src/components/FeedbackPanel.tsx` (two options, reason, submit, receipt,
    errors), shown on ResultPage and `/review`.
  - `src/pages/ReviewPage.tsx` + `/review` route in `src/App.tsx`:
    public feedback section + reviewer dashboard. Key kept in
    `sessionStorage` key `rakshak.reviewAccess`.
  - Tests: `server/feedback.test.mjs`, `server/extension.test.mjs`.
- Translation scripts:
  - `scripts/generate-translations.mjs` (old `{n}` tokens, generator).
  - `scripts/repair-translations.mjs` (robust `XQ<id>QX` tokens; `--verify`
    only checks; `--code <lang>` limits to one language; concurrency 2).
  - `scripts/build-extension.mjs`, `scripts/make-extension-icons.ps1`.

### Translation state RIGHT NOW

- Generator FINISHED (`/tmp/rakshak-translate.log` ends with
  `TRANSLATION_DONE exit=0`). No background process needs to keep running.
- Dictionaries on disk:
  `as bn doi en gu hi kn kok ks mai ml mni mr ne or pa partials sa sat sd ta te ur`.
  All 18 endpoint-supported languages exist:
  `as bn gu hi kn kok ml mr ne or pa sa sd ta te ur doi mai mni sat`.
- Endpoint supports: hi, te, ta, kn, ml, bn, mr, gu, pa, or, as, ur, sa,
  gom (Konkani), sd, ne, mni-Mtei, doi, mai, sat. Endpoint does NOT support
  `ks` (Kashmiri) or `brx` (Bodo) -> these must be written by hand.
- The 18 generated files were generated BEFORE 3 nav keys
  (`nav.tagline`, `nav.primary`, `nav.mobile`) were added to `en.ts`. Generated
  files have 547 keys; `hi` has 623 raw quoted lines and `te` 624, so hi/te
  may miss one new key. They also have old-token breakage (e.g. `{100`,
  `{100-এর`) and missing technical terms in some languages (bn, gu, or seen
  earlier). The repair script must be run.
- `src/i18n/dictionaries/ks.ts` (Kashmiri, Perso-Arabic) is WRITTEN and has
  536 of 550 keys. Missing 14 keys:
  `copy.generatedBy copy.title notFound.desc notFound.title
  reportCategory.electricity_scam reportCategory.fake_kyc
  reportCategory.fake_refund_qr reportCategory.impersonation
  reportCategory.job_investment_scam reportCategory.lottery_prize
  reportCategory.other reportCategory.otp_pin_theft
  reportCategory.suspicious_link reportCategory.suspicious_payment_request`.
  Read their English values from `en.ts` and add them in the matching part
  (`part1`..`part6`) of `ks.ts`. `ks.ts` is AI-drafted and not yet validated
  by tests.
- `src/i18n/dictionaries/brx.ts` (Bodo, Devanagari) is NOT created yet.
  Write all 550 `TranslationKey`s with placeholders and technical terms
  intact. Follow the same part-structure as `ks.ts` (small chunks, merge part
  objects, export `brx`).
- `src/i18n/dictionaries/partials.ts` still exists, is unused, delete it.
  `partial.banner` key can stay unused; if you remove it, remove it from all
  23 dictionaries in the same change.
- `src/i18n/index.tsx` already imports all 23 dictionaries, so `tsc` and
  tests FAIL until `brx.ts` exists and `ks.ts` has all 550 keys.

### Not done yet

- No typecheck, tests, or build have been run since today's changes.
  This is the first thing to run after the dictionaries are fixed.
- `README.md` is NOT updated for the new features.
- Extension `rakshak-engine.js` was built earlier; rebuild only if engine code
  changes.
- Manual browser checks and final checklist message are not done.
- This handoff file: update the "Current state" section when work is done.

## Remaining work, in order

1. Delete `src/i18n/dictionaries/partials.ts`:
   `rm src/i18n/dictionaries/partials.ts`.
2. Fix the 18 generated dictionaries:
   - Run `node scripts/repair-translations.mjs` (SYNC, can take minutes; it
     retries broken/missing keys and new nav keys). Log to
     `/tmp/rakshak-repair.log` if run in background:
     `node scripts/repair-translations.mjs > /tmp/rakshak-repair.log 2>&1`.
   - Then run `node scripts/repair-translations.mjs --verify` until invalid
     counts are 0. Check no `{digit` remains and all technical terms exist.
   - If `hi`/`te` miss a key, repair handles keys present in `en.ts`; check
     with the key diff command below.
3. Key diff check (bash):
   ```
   grep -oE '^\s*"[^"]+"\s*:' src/i18n/dictionaries/en.ts | tr -d ' "' | tr -d ':' | sort -u > /tmp/en.keys
   for f in src/i18n/dictionaries/*.ts; do
     grep -oE '^\s*"[^"]+"\s*:' "$f" | tr -d ' "' | tr -d ':' | sort -u > /tmp/lang.keys
     echo "$f $(comm -23 /tmp/en.keys /tmp/lang.keys | wc -l) missing"
   done
   ```
   (Ignore `en.ts` itself. Every non-English dictionary must show 0 missing.)
4. Add the 14 missing keys to `ks.ts` (list above). Read `en.ts` for exact
   English values and placeholders.
5. Create `src/i18n/dictionaries/brx.ts` with all 550 keys in Devanagari Bodo.
   Keep UPI, QR, KYC, OTP, PIN, CVV, 1930 in Latin script. Keep all
   `{placeholders}` exact. Write it in small chunks (about 100 keys per call)
   because one huge `write_file` call can hit the output limit. Use the part
   pattern from `ks.ts`.
6. Run checks:
   - `npx tsc --noEmit`
   - `npx vitest run`
   - `npm run build`
   - `npm run build:extension` (only if engine changed)
   Fix failures. Likely i18n test failures: script ratio, >8 untranslated
   long sentences, placeholder/term parity, missing keys. Fix the dictionaries
   or repair script, never weaken the tests to hide real gaps.
   Test files now include: existing engine/QR/i18n tests,
   `src/engine/hybrid.test.ts`, `server/feedback.test.mjs`,
   `server/extension.test.mjs`.
7. Quick server start smoke test: `npm start` on `http://127.0.0.1:8787`
   (background). For admin/review testing:
   `RAKSHAK_ADMIN_TOKEN=<local-secret> npm start`. Default DB is
   `data/rakshak.db`; delete `data/rakshak.db*` only when the server is
   stopped and you want clean runtime data. If the shell has `PORT=0`, the
   server falls back to 8787.
8. Update `README.md`:
   - all 23 languages complete; `ks` and `brx` are AI-drafted and need
     native-speaker review;
   - voice input (EN/HI/TE work best, others depend on browser) and voice
     output;
   - extension install (load unpacked `extension/`), usage, permissions;
   - hybrid explainable scoring and honest note that no text model is active
     in this build;
   - feedback form, `/review` reviewer dashboard, `RAKSHAK_ADMIN_TOKEN`,
     feedback API endpoints, privacy note;
   - test count and limitations/verification.
9. Manual checks in a browser (dev or production). There is no requirement
   to test every screen size; check the real flows:
   - language switch across pages with Tamil, Bengali, Kashmiri (RTL), Bodo,
     Santali (Ol Chiki), Meitei Mayek, Urdu (RTL); language persists across
     pages and reload;
   - voice input in Chrome/Edge with mic permission in EN/HI/TE; manual
     typing still works; unsupported-browser message;
   - result voice output + stop; language note;
   - score breakdown shows rules, combos, model as "not active";
   - feedback from result page and on `/review`; wrong key, unset key,
     correct key; mark correct/incorrect; stats and patterns update;
   - extension: load unpacked, select text on a page, context menu, panel
     "Open full analysis" opens site and auto-analyses;
   - existing flows: message, UPI detail, image OCR, QR, reports, dashboard.
10. Update `HANDOFF.md` with final status and send the final message with a
    checklist: implemented / partial / not implemented for mandatory
    translations and all three stretch goals, Part 5, tests, honest notes
    (model inactive, KS/BRX AI-drafted, browser voice support).

## Useful details and gotchas

- Translation endpoint that works: GET
  `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=<code>&q=<encoded>`.
  `translate.googleapis.com` returns 429, Yandex/HF/MyMemory are not usable
  (401/invalid key/bad results). Codes: `gom` Konkani, `mni-Mtei` Meitei,
  `doi`, `mai`, `sat`, `sd`, `ne`. `ks` and `brx` return HTTP 400.
- Repair script protects terms `["UPI","QR","KYC","OTP","PIN","CVV","1930"]`
  and placeholders with `XQ<id>QX` tokens. It checks broken tokens with
  `/\{\d/` and `/XQ\s*\p{Nd}/iu`, validates placeholder multiset, and appends
  dropped terms as ` (TERM)` fallback.
- Admin auth: env `RAKSHAK_ADMIN_TOKEN` or server option `adminToken`.
  UI stores key in `sessionStorage` `rakshak.reviewAccess`.
- Feedback table is separate from `reports`. Feedback rows store result id,
  input type/text, score, level, category (`false_positive` /
  `false_negative`), reason, rules JSON, combos JSON, model JSON, dates,
  status, review_decision (`correct`/`incorrect`), review_note,
  suggested_adjustment, reviewed_at. Public endpoint returns only a receipt.
- Engine guardrails (do not remove): model adds at most 12 points, needs
  confidence >= 0.6 and label `scam_like`, adds 0 when provisional level is
  suspicious/high; never removes rules or lowers the score.
- Extension sends text to the website only after the user clicks "Open full
  analysis". The engine bundle is built from `src/extension/engineEntry.ts`.
- Existing tests: 42 earlier; new test files may add more.
- Scripts: `npm run dev` (API 8787 + Vite 5173), `npm run build`,
  `npm start`, `npm test`, `npm run build:extension`.
- Env: `PORT` (default 8787), `HOST` (127.0.0.1), `RAKSHAK_DB_PATH`,
  `RAKSHAK_DISABLE_RATE_LIMIT=1` (tests only), `RAKSHAK_ADMIN_TOKEN`.
- `node scripts/repair-translations.mjs --code <lang>` limits work to one
  language if only one file fails.

## Copy-paste prompt for a new chat (new account)

```text
Continue the existing UPI Rakshak project in C:\Users\ASUS\OneDrive\Desktop\exp.
Read HANDOFF.md first and follow it. Do not rebuild the app and do not remove
working features. Preserve the design, database, engine and existing pages.

Current state: the translation generator finished. All 18 generated language
dictionaries exist but still need `node scripts/repair-translations.mjs` and
verification. `src/i18n/dictionaries/ks.ts` has 536 of 550 keys (14 keys
missing, listed in HANDOFF.md). `src/i18n/dictionaries/brx.ts` does not exist
yet. `partials.ts` still exists.

Do these in order without asking me questions:
1) delete partials.ts;
2) run the repair script and verify until invalid counts are 0;
3) add the 14 missing keys to ks.ts;
4) write the complete brx.ts dictionary (Bodo, Devanagari, all 550 keys,
   AI-drafted is fine, keep placeholders and UPI/QR/KYC/OTP/PIN/CVV/1930);
5) run npx tsc --noEmit, npx vitest run, npm run build, and
   npm run build:extension only if the engine changed; fix real failures
   without weakening tests;
6) smoke test the server and key flows;
7) update README.md for the new features (23 languages complete with KS/BRX
   native-review note, voice input/output, MV3 extension, hybrid scoring with
   model honestly inactive, feedback and /review dashboard with
   RAKSHAK_ADMIN_TOKEN);
8) update HANDOFF.md and give me the final checklist of implemented / partial
   / not implemented features, with honest limits.
```

## Quick facts for the next assistant

- User wants: complete work with no further questions when possible, honest
  limits, simple English, batched tool calls, no broad extra features.
- Last full checks happened before today's edits; the only known work is the
  translation cleanup above.

## Final status (completed)

- Deleted `src/i18n/dictionaries/partials.ts`.
- Ran `scripts/repair-translations.mjs`: all 20 endpoint-supported languages
  repaired and `--verify` reports 0 invalid for each.
- Added the 14 missing keys to `ks.ts` (now 550 keys).
- Created `brx.ts` (Bodo, Devanagari, all 550 keys, AI-drafted).
- Key diff: every non-English dictionary has 0 missing keys.
- Fixed an unused `Notice` import in `src/components/FeedbackPanel.tsx`.
- Checks passed: `npx tsc --noEmit`, `npx vitest run` (58/58 tests in 6 files),
  `npm run build`, `npm run build:extension` (103092 bytes).
- Server smoke test on port 8899 with `RAKSHAK_ADMIN_TOKEN` and a temporary DB:
  static index, `/api/reports`, `/api/dashboard`, feedback validation and
  submit, admin auth (401 without/wrong key, valid list), reviewer PATCH,
  stats and misclassified patterns all worked. Note: an older server instance
  was already listening on 8787 in the environment; use another `PORT` for a
  clean smoke test or stop that process first. No project data was changed.
- `README.md` updated: 23-language status with KS/BRX native-review note, voice
  input/output and limits, MV3 extension install/permissions, hybrid scoring
  with inactive model, feedback + `/review` + `RAKSHAK_ADMIN_TOKEN`, API table,
  58 tests, updated limitations and project structure.
- Still not done here (needs a manual browser check): microphone speech input,
  browser voice output, loading the unpacked extension, manual clicks through
  `/review`, and visual checks in a real browser.
