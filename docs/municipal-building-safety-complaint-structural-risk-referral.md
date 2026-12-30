# Municipal Building Safety Complaint and Structural Risk Referral (#6887 / #6927)

## Overview & Non-Impersonation Scope
Route: `/learn/municipal-building-safety-complaint-structural-risk-referral`

This self-contained civic workflow helps residents, tenants, housing society committees, and neighbours navigate **central, state, district, and local-body** authorities for building safety complaints, structural audits, dangerous-building notices, and safe escalation options in India.

**Scope boundary:** This feature is an **information and navigation aid only**. Civic Help Setu is **not** a government service, does **not** submit complaints or inspect buildings, does **not** issue structural safety certificates or demolition/vacate orders, does **not** make legal determinations, is **not** an emergency dispatch system (call `112` directly for active life-safety hazards), and provides **no** guarantee of outcome.

## Architecture & Data Flow
No shared application files (`src/App.jsx`, `package.json`, etc.) are modified. `src/learn/LearnRoutes.jsx` auto-discovers the route file:

- `src/learn/routes/municipal-building-safety-complaint-structural-risk-referral.js` — route registration (`lazy` loader).
- `src/features/municipalBuildingSafetyReferral/schema.js` — enumerations, governance tiers, freshness thresholds (`AGING_AFTER_DAYS = 90`, `STALE_AFTER_DAYS = 180`), and allowlisted official government hosts.
- `src/features/municipalBuildingSafetyReferral/privacy.js` — allowlist-enforced `safeHttpsUrl()`, PII/location auto-redaction (`redactSensitiveText()`), `maskReferenceId()`, forbidden-key stripping, and tracker/correction-draft sanitizers.
- `src/features/municipalBuildingSafetyReferral/catalog.js` — 11 state/UT municipal profiles plus national fallback (`OTHER`), official source snapshots with full provenance metadata (covering `verified`, `aging`, `stale`, `conflicting`, `incomplete`, and `unavailable` states), tailored document checklist, 6 process stages, status/notice glossary (including C-1 / C-2A / C-2B / C-3 and TAC review), safe escalation options, and verified internal cross-links.
- `src/features/municipalBuildingSafetyReferral/engine.js` — pure deterministic routing (`buildJurisdictionPlan()`), source freshness evaluation (`evaluateSourceFreshness()`), filtering, safe text/JSON exports, and local-only correction report draft builder.
- `src/features/municipalBuildingSafetyReferral/storage.js` — safe `localStorage` persistence with automatic in-memory fallback for SSR, private browsing, or restricted storage environments. All loaded and saved entries are re-sanitized.
- `src/features/municipalBuildingSafetyReferral/translations.js` — English (`en`) and Hindi (`hi`) UI copy.
- `src/features/municipalBuildingSafetyReferral/WorkflowPanels.jsx` & `MunicipalBuildingSafetyReferralWorkflow.jsx` — responsive, accessible tabbed workspace with loading, empty, validation, offline, and error/retry states.
- `src/features/municipalBuildingSafetyReferral/workspace.css` — mobile-first, high-contrast, reduced-motion, and print-friendly styles using repository CSS variables with safe fallbacks.

### Runtime Data Flow
1. Resident selects observed risk scenario, state/UT, local-body/planning area (including Cantonment Board, Development Authority overlap, Gram Panchayat, and unsure authority lookup), building type, approximate building age, role/privacy sensitivity, and current notice/report status.
2. `buildJurisdictionPlan()` deterministically produces:
   - contextual safety/privacy/jurisdiction alerts (immediate `112` precaution, retaliation-risk confidentiality reminder, building-type overlap notes for commercial/public-assembly, old/tenanted/heritage, and under-construction sites, MH >30-year s. 353B structural audit notice and non-MH age-threshold reminder, conflicting structural reports / TAC note, and special/unsure jurisdiction overlaps),
   - the 4-tier authority map (Central standards/NDMA/ERSS, State municipal statute & dept., District Collector/DDMA/Fire/DLSA, Local Body engineering desk),
   - tailored document checklist (including alteration/excavation permit checks for under-construction buildings and municipal notice copies for repair/audit notices), 6-stage lifecycle, status glossary, safe escalation ladder, and point-of-use official sources with freshness badges, caveats, and offline fallbacks.
3. Optional checklist ticks and masked tracker entries (max 30) stay strictly in browser `localStorage` (or in-memory session fallback). Zero network calls, backend submissions, or public views occur.
4. Exports (`Text` / `JSON`) and correction report drafts always set `transmitted: false` and `officiallyConfirmed: false`. Plain-text summaries include active contextual alerts and offline fallback channels for flagged sources.

## Privacy & Sensitive Submission Protection
- Collects **no** names, flat/door numbers, GPS coordinates, Aadhaar, PAN, passport, EPIC, phone numbers, emails, ownership deeds, or photo uploads.
- `redactSensitiveText()` normalizes line breaks and tabs to spaces (preserving regex word boundaries across multiline notes), strips remaining control characters, and redacts emails, Aadhaar, PAN, EPIC, passport, mobile numbers (contiguous, spaced, or hyphenated), GPS coordinates, PIN codes, flat/door/unit numbers, named person labels (`owner:`, `tenant:`, `complainant:`, etc.), and URL credentials.
- `maskReferenceId()` retains only the last 4 characters of optional municipal grievance/diary codes.
- `buildJsonExportPayload()` deduplicates/sanitizes `checkedDocs`, strips forbidden keys from top-level and nested `trackerEntries`, and re-sanitizes every tracker entry before export.
- `safeHttpsUrl()` enforces credential-free `https:` links strictly matching `ALLOWED_OFFICIAL_HOSTS` (or exact subdomains).
- Retaliation-risk / confidentiality-sensitive role selection surfaces guidance recommending anonymous/official desks and NALSA/DLSA (`15100`) awareness.
- One-click **Clear Local Data** removes both `localStorage` and in-memory state immediately.

## Source Provenance, Freshness & Maintenance
Every entry in `OFFICIAL_SOURCES` includes:
- `authority` — issuing government body or statutory portal
- `sourceUrl` — allowlisted HTTPS URL
- `lastVerifiedDate` — ISO date (`YYYY-MM-DD`) or blank when incomplete
- `geography` — jurisdiction scope (All India, state, or municipal limits)
- `ruleVersion` — snapshot/circular identifier
- `reportedStatus` — `verified`, `aging`, `conflicting`, `stale`, `incomplete`, or `unavailable`
- `caveat` & `fallbackChannel` — practical offline/in-person alternative

### Freshness Classification Priority
1. Explicit `unavailable` → **Unavailable (Use Offline Fallback)**
2. Explicit `conflicting` → **Conflicting Guidance Flagged**
3. Explicit `incomplete`, missing date, future date, or URL failing `safeHttpsUrl()` allowlist check → **Incomplete Metadata / Date Check Needed**
4. Age > 180 days → **Stale (>180 days)**
5. Age > 90 days → **Aging (>90 days)**
6. Otherwise → **Verified Snapshot**

### Maintenance Checklist
1. Verify any updated act, section number, audit interval, or portal URL directly on an official government/statutory domain (`bis.gov.in`, `ndma.gov.in`, `112.gov.in`, `indiacode.nic.in`, `igod.gov.in`, or state/ULB portals).
2. Update `lastVerifiedDate`, `ruleVersion`, `caveat`, `fallbackChannel`, and `reportedStatus` in `catalog.js`.
3. Add new hosts to `ALLOWED_OFFICIAL_HOSTS` in `schema.js` only after confirming they are authentic official government/municipal domains.
4. When local circulars or FAQs conflict (such as municipal structural audit intervals), flag `reportedStatus: 'conflicting'` transparently rather than guessing.
5. Re-run unit, privacy, UI, SSR tests, ESLint, security lint, and production build.

## Correction Reporting
Residents who notice a broken link, outdated municipal section, conflicting circular, or portal outage can use **5. Tracker & Feedback** → **Draft a Source Correction Report (Local Only)**.
- Drafts stay strictly local (`isLocalDraftOnly: true`, `transmitted: false`, `officiallyConfirmed: false`).
- Suggested replacement URLs are validated against `ALLOWED_OFFICIAL_HOSTS` and rejected if non-HTTPS or non-official.
- Free-text summaries are auto-redacted before display so personal data is not leaked into GitHub issue reports.

## Accessibility, Offline & Safety Support
- Single `<h1>`, skip link targeting `<main tabIndex={-1}>`, explicit `<label htmlFor>` associations, human-readable `aria-live="polite"` field-update announcements, `aria-invalid`/`aria-describedby` form validation wiring, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), screen-reader new-tab indicators, keyboard-scrollable export/draft boxes, one-click empty-state filter resets, visible `:focus-visible` outlines, dark/light theme token pairing (`--bg-surface`, `--bg-card`, `--text-primary`, `--text-secondary`, `--focus-ring`), reduced-motion CSS support, and print styles.
- Offline detection listens to browser `online`/`offline` events (plus `simulateOffline` prop) while keeping local rules, checklists, and tracker notes usable.
- Dedicated emergency notice banner highlights `112` without implying emergency dispatch.
- English (`en`) and Hindi (`hi`) language toggle for workspace chrome, banners, tabs, and storage labels (note: detailed jurisdiction profiles, checklist items, and glossary entries are currently English-only) plus Compact / Print View.

## Related Internal Guides
- `/learn/fire-safety-certificate-verification-building-complaint-navigator`
- `/learn/municipal-building-plan-approval-notice-explorer`
- `/learn/building-certificate-verification`
- `/learn/disaster-shelter-accessibility-capacity-directory`
- `/learn/civic-grievance-redaction-assistant`
- `/learn/public-legal-aid-eligibility-lawyer-assignment-tracker`
- `/learn/rti-application-transfer-first-appeal-checklist`
- `/learn/government-service-delivery-guarantee-deadline-compensation-guide`

## Verification Commands
```bash
npx vitest run src/features/municipalBuildingSafetyReferral src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalBuildingSafetyReferral src/learn/routes/municipal-building-safety-complaint-structural-risk-referral.js
npm run lint:security
npm run build