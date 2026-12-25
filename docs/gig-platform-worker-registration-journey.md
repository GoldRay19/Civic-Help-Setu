# Gig and Platform Worker Social Security Registration Journey (#3780, #3800)

A guided civic navigation workspace helping gig and platform workers understand Central social security frameworks versus State-specific implementations, prepare eligibility evidence without legal eligibility decisions, walk through registration, correction, renewal, and grievance stages, maintain a local-only document readiness workspace, and track milestones on a manual status timeline.

## Routes & Key Files

- **Routes**: `/gig-worker-registration-journey`, `/gig-platform-worker-journey`, `/platform-worker-social-security` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Data, Official Sources, Coverage Gaps & Translations**: `src/data/gigWorkerJourneyData.js`
- **Domain Service & Guardrails**: `src/services/gigWorkerJourneyService.js`
- **Consent-Gated Local Storage**: `src/services/gigWorkerJourneyStorage.js` (allowlisted as `chs_gig_worker_journey_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Workspace UI & Print/Low-Bandwidth Styles**: `src/pages/GigWorkerJourneyPage.jsx`, `src/pages/GigWorkerJourneyPage.css`
- **Tests**:
  - `src/services/gigWorkerJourneyService.test.js`
  - `src/services/gigWorkerJourneyStorage.test.js`
  - `src/pages/GigWorkerJourneyPage.test.jsx`

## Scope & Acceptance Guardrails

1. **Central vs. State vs. District Context & Non-Active Guardrail**
   - `buildStateJourneyView()` strictly separates `CENTRAL_FRAMEWORK` provisions (Code on Social Security 2020 Sections 2/113/114, e-Shram NDUW, CPGRAMS/NALSA) from `STATE_IMPLEMENTATION` records.
   - `evaluateSchemeSourceStatus()` enforces that a scheme is **never** claimed active (`isClaimedActive: false`) unless it has a valid `safeHttpUrl` official source, valid `effectiveDate`/`versionDate`, healthy link status (`OK`), `ACTIVE_NOTIFIED` status, zero unresolved conflicts, and a `lastVerifiedAt` date within `STALE_VERIFICATION_DAYS` (90 days).
   - Draft/proposed bills, stale circulars (> 90 days), stale links (`STALE_LINK`), undated references, and states without notified boards explicitly render **State Coverage Gaps** and **Stale-Source Warnings**.
   - District is an optional user-provided context field. It is not used to infer a local authority or district-specific rule; the UI and printable summary state when district guidance is unverified.
2. **Distinct Work-Arrangement Pathways (`platform`, `independent`, `mixed`)**
   - Dedicated guidance, boundary notes, stage advice, and evidence filtering for Platform-Based Workers, Independent / Non-App Gig Workers, and Mixed-Work Arrangements, alongside a Statutory Welfare vs. Private Platform Perks comparison.
3. **Eligibility Evidence Checklist (Non-Determination)**
   - `buildEligibilityEvidenceChecklist()` returns `decidesLegalEligibility: false` and `legalEligibilityDecision: 'NOT_DECIDED'`, pairing evidence preparation items with official caveats.
4. **4-Stage Journey (`registration`, `correction`, `renewal`, `grievance`)**
   - Separate stage walkthroughs tailored to the selected work arrangement with official `.gov.in` portal links.
5. **Document Readiness Workspace & Transparent Manual Timeline (Local-Only Drafts)**
   - Zero file uploads (`<input type="file">`) and strict `validateNoCredentialsOrSensitivePII()` blocking Aadhaar, PAN, Voter ID, Passport, phone numbers, email addresses, IFSC/bank details, OTPs, passwords, and JWTs.
   - Users can add milestones, manually update statuses (`not_started` through `appealed`), export Markdown/JSON summaries, and purge local drafts anytime.
   - A source correction/review preparation list can record stale, broken, conflicting, or incomplete source concerns. Items are user-prepared local drafts only; they are never represented as sent or reviewed. Users can remove or export them.
6. **Accessibility & Low-Bandwidth Mode**
   - Screen-reader landmarks and labels, keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), multilingual copy (`en`, `hi`, `bn`, `ta`), plain-language toggle, `@media print` CSS, and a text-first Low-Bandwidth Mode.
7. **Privacy & Source Review Limits**
   - Storage remains opt-in and local to the browser. District text and review notes are checked by the same sensitive-data guard as other drafts. The source review list is not a backend moderation queue and requires user-controlled follow-up through the cited official channel.

## Verification

```bash
npx vitest run src/services/gigWorkerJourneyService.test.js src/services/gigWorkerJourneyStorage.test.js src/pages/GigWorkerJourneyPage.test.jsx
npm run lint
npm run lint:security
npm run contracts:check
npm run build
```
