# Wildlife Conflict Compensation and Forest Department Response Guide (`#7320`)

## Overview & Scope
An independent, safety-first, state-aware civic-service guide that helps residents:
- Prioritize **official emergency and Forest Department responders** (`ERSS 112`, Range Forest Officer / Wildlife Wing, medical care) before paperwork.
- Avoid dangerous or unlawful wildlife handling (no chasing, capturing, feeding, tranquilizing, retaliatory traps, or sharing exact den/nest GPS coordinates).
- Navigate **jurisdiction-aware routing** across central, state/UT, district/forest division, and local-body tiers without borrowing rules across states.
- Prepare tailored **evidence & document checklists** and **redacted local preparation notes** (`local_draft_unverified`) without uploading sensitive personal data.
- Understand **six-stage compensation procedures**, official portal freshness, safe escalation steps, and plain-language terminology.

> **Independent Platform Safeguard:** Civic Help Setu is **not** affiliated with any Forest Department or government body. It does **not** dispatch responders, submit claims, approve compensation, guarantee outcomes, or display live government case status.

## Conflict-Free File Scope (15 New Files, Zero Shared Files Modified)
Uses the auto-discovered `/learn/*` plugin architecture (`src/learn/LearnRoutes.jsx`):
- Route registry: [`src/learn/routes/wildlife-conflict-compensation-response-guide.js`](../src/learn/routes/wildlife-conflict-compensation-response-guide.js) -> `/learn/wildlife-conflict-compensation-response-guide`
- Feature module: [`src/features/wildlifeConflictResponseGuide/`](../src/features/wildlifeConflictResponseGuide/)
  - `catalog.js` — Verified official `.gov.in` / `.nic.in` URLs already present in this repository, 3 urgency tiers, safety do-not rules, 6 incident branches, 5 zone contexts, 4 jurisdiction tiers, 10 state/UT profiles + `other_unlisted` fallback, tailored evidence checklists, 6 process stages, escalation ladder, and plain-language glossary.
  - `translations.js` — English (`en`) and Hindi (`hi`) UI labels.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds redaction for OTP/PIN, IFSC, UPI, bank digits, DMS GPS, FIR/MLC refs, vehicle plates, and medical diagnosis snippets; enforces safe URL checks.
  - `schema.js` — Strict validators for ISO dates, official sources, local incident notes (rejecting future dates and missing privacy consent), and source-correction drafts.
  - `engine.js` — Pure logic for 90-day freshness evaluation, safety triage branching, jurisdiction routing & transparent quality flags (`verified`, `stale`, `incomplete`, `conflicting`, `unavailable`, `missing`), evidence checklist assembly, escalation planning, and redacted plain-text exports.
  - `storage.js` — Offline-first `localStorage` persistence (`chs_hwc_response_guide_v1`) with defensive redaction, corrupt-JSON recovery, and in-memory fallback.
  - `GuidePanels.jsx`, `WildlifeConflictResponseGuide.jsx`, `workspace.css` — Accessible keyboard-navigable workspace reusing `StandardPageHeader` and `AsyncStatePanel`.
  - Tests: `engine.test.js`, `privacyAndSchema.test.js`, `WildlifeConflictResponseGuide.test.jsx`, `WildlifeConflictResponseGuide.ssr.test.jsx`.

> **Distinct from existing routes:** This guide runs at `/learn/wildlife-conflict-compensation-response-guide` and does not modify `/learn/wildlife-conflict-compensation-claim-tracker` (`#6957`), `/wildlife-rescue-routing`, or `src/services/issue3310HumanWildlifeConflictClaimService.js`.

## Assumptions & Data Transparency Policy
1. **Zero invented values:** No rupee compensation amounts, application fees, filing day counts, phone numbers, or emails are invented. Missing state-level rules are explicitly marked `missing`, `incomplete`, `stale`, `conflicting`, or `unavailable`.
2. **Repository-resident official sources only:** Every URL in `OFFICIAL_SOURCES` is a `.gov.in` or `.nic.in` URL already present in this repository and checked via `validateOfficialSource()` and `safeHttpUrl()`.
3. **No live integration implied:** Every jurisdiction view explicitly notes that there is no live government portal status or online claim submission integration.
4. **Freshness threshold:** Any source whose `lastVerifiedAt` is older than **90 days** (`STALE_AFTER_DAYS`) relative to the reference date is automatically downgraded from `verified` to `stale`.
5. **Strict privacy minimization:** Identity documents, bank/DBT details, and medical records are listed as "present directly at the official government office only" and are never collected here.

## Official Source Update Process
1. Confirm the updated official `.gov.in` or `.nic.in` notification, circular, or Government Resolution (GR) URL directly.
2. Update the matching record in `src/features/wildlifeConflictResponseGuide/catalog.js` with `url`, `lastVerifiedAt` (`YYYY-MM-DD`), `ruleVersion`, `status`, and `jurisdiction` together.
3. Never delete historical caveats prematurely — mark unreachable portals `unavailable`, partial links `incomplete`, and overlapping rules `conflicting`.
4. Residents can record a factual, unsubmitted local correction draft under **4. Process & Sources** and copy it into a repository issue or PR.
5. Re-run the verification commands below before opening a PR.

## Verification Commands
```bash
npx vitest run src/features/wildlifeConflictResponseGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/wildlifeConflictResponseGuide src/learn/routes/wildlife-conflict-compensation-response-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/wildlifeConflictResponseGuide src/learn/routes/wildlife-conflict-compensation-response-guide.js
npm run build
```
