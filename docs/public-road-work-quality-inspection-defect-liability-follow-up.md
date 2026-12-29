# Public Road Work Quality Inspection and Defect Liability Follow-Up (#6926)

## Overview & Non-Impersonation Scope
Route: `/learn/public-road-work-quality-inspection-defect-liability-follow-up`

This self-contained civic workflow helps residents, commuters, RWA/ward-committee volunteers, Gram Sabha members, and privacy-sensitive observers navigate **central, state, district, and local-body** authorities for public road work quality inspection and Defect Liability Period (DLP) follow-up across India.

**Scope boundary:** This feature is an **information and navigation aid only**. Civic Help Setu is **not** a government agency, does **not** inspect roads, does **not** file or approve complaints, does **not** enforce contractor warranties, does **not** make engineering or legal determinations, is **not** an emergency dispatch system (call `112`, or `1033` on National Highways, directly for active life-safety hazards), and provides **no** guarantee of outcome.

## Architecture & Data Flow
No shared application files (`src/App.jsx`, `package.json`, etc.) are modified. `src/learn/LearnRoutes.jsx` auto-discovers the route file:

- `src/learn/routes/public-road-work-quality-inspection-defect-liability-follow-up.js` — lazy-loaded route entry.
- `src/features/publicRoadWorkQualityDlpFollowUp/schema.js` — domain enumerations, freshness thresholds (`AGING_AFTER_DAYS = 90`, `STALE_AFTER_DAYS = 180`), and strictly allowlisted official government hosts (`ALLOWED_OFFICIAL_HOSTS`).
- `src/features/publicRoadWorkQualityDlpFollowUp/privacy.js` — allowlist-enforced `safeHttpsUrl()`, PII/location/vehicle/financial auto-redaction (`redactSensitiveText()`), `detectRedactionChanges()`, `maskReferenceId()`, `stripForbiddenKeys()`, and sanitizers for tracker entries and source correction drafts.
- `src/features/publicRoadWorkQualityDlpFollowUp/catalog.js` — official-source-backed snapshots across central agencies (MoRTH, NHAI, PMGSY/OMMS, CPWD, MoHUA, CPGRAMS, RTI Online, CVC, ERSS 112, NALSA, IGOD, eProcure), 10 state/UT profiles plus national fallback (`OTHER`), tailored document checklist, 6-stage process flow, technical/status glossary, escalation ladder, verified internal cross-links, and purely synthetic demo entries.
- `src/features/publicRoadWorkQualityDlpFollowUp/engine.js` — pure deterministic routing (`buildJurisdictionPlan()`), source freshness evaluation (`evaluateSourceFreshness()`), directory filtering (`filterSources()`), redacted local-only exports (`buildSafeExportText()`, `buildSafeExportJson()`), and local correction draft builder (`buildCorrectionDraft()`).
- `src/features/publicRoadWorkQualityDlpFollowUp/storage.js` — safe `localStorage` persistence with automatic in-memory fallback for SSR, private browsing, or restricted environments. Every load and save re-sanitizes all records.
- `src/features/publicRoadWorkQualityDlpFollowUp/translations.js` — English (`en`) and Hindi (`hi`) UI copy.
- `src/features/publicRoadWorkQualityDlpFollowUp/WorkflowPanels.jsx` & `PublicRoadWorkQualityDlpWorkflow.jsx` — responsive, accessible 5-tab workspace supporting loading, empty, validation, offline, and error/retry states.
- `src/features/publicRoadWorkQualityDlpFollowUp/workspace.css` — mobile-first, high-contrast, reduced-motion, and print-friendly scoped styles.

### Runtime Data Flow
1. Resident selects state/UT, road category (NH, PMGSY rural, SH/MDR, urban municipal, utility road-cut, village/panchayat, or unknown/overlapping corridor), local-body type (MC, council, Gram Panchayat, Cantonment Board, Development Authority/SPV, highway corridor), observed defect, DLP window, and role/privacy sensitivity.
2. `buildJurisdictionPlan()` deterministically produces:
   - contextual safety, privacy, handover, utility-DLP, expiry, and source-freshness alerts,
   - the 4-tier authority map (Central → State → District → Local Body) highlighting the likely primary start,
   - a tailored document checklist, 6-stage inspection/DLP process, status glossary, safe escalation ladder, and point-of-use official sources displaying authority, URL, last-verified date, geography, rule version, freshness badge, caveat, and offline fallback.
3. Optional checklist ticks, masked follow-up notes, and source correction drafts stay strictly on-device (`localStorage` or session memory). Zero network calls or server uploads occur.
4. Text/JSON exports and correction drafts always set `transmitted: false` and `officiallyConfirmed: false`.

## Privacy & Sensitive Submission Protection
- Collects **no** names, emails, phone numbers, Aadhaar, PAN, EPIC, passport, vehicle registration plates, IFSC/bank account details, exact house/plot numbers, GPS coordinates, or photo uploads.
- `redactSensitiveText()` strips control characters and redacts personal identifiers, URL credentials, GPS coordinates, PIN codes, vehicle plates, bank/account refs, unit numbers, and named person labels before saving locally or exporting.
- `maskReferenceId()` retains only the last 4 alphanumeric characters of optional work-order or grievance reference codes.
- `safeHttpsUrl()` enforces credential-free `https:` links strictly matching `ALLOWED_OFFICIAL_HOSTS` (or exact subdomains).
- One-click **Clear Local Data** wipes both `localStorage` and in-memory fallback immediately.

## Source Provenance, Freshness & Maintenance
Every entry in `OFFICIAL_SOURCES` specifies:
- `authority`, `sourceUrl` (allowlisted HTTPS root), `lastVerifiedDate` (`YYYY-MM-DD` or blank when incomplete), `geography`, `ruleVersion`, `reportedStatus`, `caveat`, and `fallbackChannel`.

### Freshness Classification Priority
1. Explicit `unavailable` → **Unavailable (Use Offline Fallback)**
2. Explicit `conflicting` → **Conflicting Guidance Flagged**
3. Explicit `incomplete`, missing metadata/date, blocked URL, or future date → **Incomplete Metadata / Date Check Needed**
4. Age > 180 days → **Stale (>180 days)**
5. Age > 90 days → **Aging (>90 days)**
6. Otherwise → **Verified Snapshot**

### Maintenance Checklist
1. Verify portal roots, quality manuals, and DLP policies directly on official `.gov.in` / `.nic.in` domains.
2. Update `lastVerifiedDate`, `ruleVersion`, `caveat`, `fallbackChannel`, and `reportedStatus` in `catalog.js`.
3. Add new hosts to `ALLOWED_OFFICIAL_HOSTS` in `schema.js` only after verifying authenticity.
4. Keep differing contract/circular DLP durations flagged as `conflicting` rather than asserting a single universal default.
5. Re-run tests, ESLint, `npm run lint:security`, and `npm run build`.

## Correction Reporting
Use **5. Tracker & Feedback → Draft a Source Correction Report (Local Only)** to log a broken link, outdated DLP rule, conflicting guidance, missing metadata, or unreachable portal.
- Drafts stay strictly local (`isLocalDraftOnly: true`, `transmitted: false`, `officiallyConfirmed: false`).
- Replacement URLs must be allowlisted official HTTPS domains; invalid or non-official URLs are stripped and flagged transparently.
- Summaries are auto-redacted to prevent leaking personal data before a contributor copies the note into a repository issue.

## Accessibility & Offline Support
- Single `<h1>`, skip link, explicit `<label htmlFor>` associations, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), `aria-live="polite"` announcements, validation `role="alert"`, `:focus-visible` outlines, reduced-motion, high-contrast, and print CSS.
- Listens to browser `online`/`offline` events (plus `simulateOffline` prop) while keeping local routing, checklists, glossary, and notes functional.
- English (`en`) and Hindi (`hi`) language toggle plus Compact / Print View.

## Related Internal Guides
- `/learn/public-works-completion-dlp-explorer`
- `/learn/public-works-quality-portal`
- `/learn/rural-road-maintenance-monitor`
- `/learn/road-excavation-utility-restoration-explorer`
- `/learn/road-pothole-complaint-evidence`
- `/learn/civic-grievance-redaction-assistant`
- `/learn/rti-application-transfer-first-appeal-checklist`
- `/learn/public-legal-aid-eligibility-lawyer-assignment-tracker`

## Verification Commands
```bash
npx vitest run src/features/publicRoadWorkQualityDlpFollowUp src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicRoadWorkQualityDlpFollowUp src/learn/routes/public-road-work-quality-inspection-defect-liability-follow-up.js
npm run lint:security
npm run build
```
