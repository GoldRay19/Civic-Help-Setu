# Birth and Death Registration: Delayed Entry and Certificate Correction (#6928)

## Overview & Non-Impersonation Scope
Route: `/learn/birth-death-delayed-entry-certificate-correction`

This self-contained civic workflow helps residents identify the correct **central, state, district, and local-body** authority for delayed birth/death registration and certificate correction under the **Registration of Births and Deaths Act, 1969** (including the **2023** and **2026** Amendment Acts, effective 1 October 2026).

**Scope boundary:** This feature is an **information and navigation aid only**. Civic Help Setu is **not** a government service, does **not** submit registrations or corrections, cannot issue certificates or Magistrate/JMFC orders, does **not** make legal determinations, is **not** an emergency dispatch system, and provides **no** guarantee of outcome.

## Architecture & Data Flow
No shared application files (`src/App.jsx`, `package.json`, etc.) are modified. `src/learn/LearnRoutes.jsx` auto-discovers the route file:

- `src/learn/routes/birth-death-delayed-entry-certificate-correction.js` — route registration (`lazy` loader).
- `src/features/birthDeathDelayedCorrection/schema.js` — enumerations, governance tiers, freshness thresholds (`AGING_AFTER_DAYS = 90`, `STALE_AFTER_DAYS = 180`), and allowlisted official government hosts.
- `src/features/birthDeathDelayedCorrection/privacy.js` — allowlist-enforced `safeHttpsUrl()`, PII auto-redaction (`redactSensitiveText()`), `maskReferenceId()`, forbidden-key stripping, and entry/draft sanitizers.
- `src/features/birthDeathDelayedCorrection/catalog.js` — statutory references, 11 state/UT profiles plus national fallback, official sources with full provenance metadata (including intentional `conflicting`, `stale`, `aging`, `incomplete`, and `unavailable` snapshots), tailored document checklist, process stages, status explanations, escalation ladder, safety resources, and verified internal cross-links.
- `src/features/birthDeathDelayedCorrection/engine.js` — pure deterministic routing (`buildJurisdictionPlan()`), source freshness evaluation (`evaluateSourceFreshness()`), filtering, safe text/JSON exports, and local-only correction report draft builder.
- `src/features/birthDeathDelayedCorrection/storage.js` — safe `localStorage` persistence with automatic in-memory fallback for SSR, private browsing, or restricted environments. All loaded and saved entries are re-sanitized.
- `src/features/birthDeathDelayedCorrection/translations.js` — English (`en`) and Hindi (`hi`) UI copy and plain-language glossary.
- `src/features/birthDeathDelayedCorrection/WorkflowPanels.jsx` & `BirthDeathDelayedCorrectionWorkflow.jsx` — accessible, responsive tabbed workspace with offline, loading, empty, validation, and error/retry states.
- `src/features/birthDeathDelayedCorrection/workspace.css` — mobile-first, high-contrast, reduced-motion, and print-friendly styling using repository CSS variables with safe fallbacks.

### Runtime Data Flow
1. Resident selects event type (birth, death, stillbirth), service pathway (delayed entry, correction/cancellation, name insertion, NAC/certified copy), delay window or correction type, occurrence setting, state/UT, local-body tier, and optional urgent/disputed support highlight.
2. `buildJurisdictionPlan()` deterministically computes:
   - the 4-tier authority breakdown (Central, State/UT, District/Magistrate/JMFC, Local Body at the **place of occurrence**),
   - statutory basis (highlighting the **RBD Amendment Act, 2026** split between 1–2y DM/SDM/Executive Magistrate orders under s.13(3) and >2y JMFC orders under s.13(3A), plus legacy portal conflict warnings),
   - tailored document checklist, 6 process stages, and point-of-use official sources with freshness badges.
3. Optional checklist ticks and masked tracker notes stay strictly in browser `localStorage` (or session memory fallback). Zero network calls or backend submissions occur.
4. Exports (`Text` / `JSON`) and correction report drafts always set `transmitted: false` and `officiallyConfirmed: false`.

## Privacy & Data Minimization
- The planner collects **no** names, dates of birth/death, Aadhaar/PAN/passport/EPIC numbers, phone numbers, emails, street addresses, or document uploads.
- Free-text tracker notes and correction report drafts pass through `redactSensitiveText()`, stripping control characters and redacting emails, Aadhaar, PAN, EPIC, passport, mobile numbers, DOB/DOD phrases, PIN codes, named person labels, and URL credentials.
- Optional diary/acknowledgement codes are masked via `maskReferenceId()` to retain only the last 4 characters.
- External links pass through `safeHttpsUrl()` enforcing `https:` protocol, no embedded credentials, and strict allowlist matching on official Indian government/statutory hosts.
- A one-click **Clear Local Data** button wipes both `localStorage` and in-memory fallback state immediately.

## Source Provenance, Freshness & Maintenance
Every entry in `OFFICIAL_SOURCES` includes:
- `authority` — issuing government body or statutory portal
- `sourceUrl` — allowlisted HTTPS URL
- `lastVerifiedDate` — ISO date (`YYYY-MM-DD`) or blank if incomplete
- `geography` — jurisdiction scope (All India, State/UT, Municipal limits)
- `ruleVersion` — snapshot/circular identifier
- `reportedStatus` — `verified`, `aging`, `conflicting`, `stale`, `incomplete`, or `unavailable`
- `caveat` & `fallbackChannel` — practical office/offline alternative

### Freshness Classification Rules
1. Explicit `unavailable` → **Unavailable (Use Offline Fallback)**
2. Explicit `conflicting` → **Conflicting Guidance Flagged**
3. Explicit `incomplete`, missing date, or future date → **Incomplete Metadata / Date Check Needed**
4. Age > 180 days → **Stale (>180 days)**
5. Age > 90 days → **Aging (>90 days)**
6. Otherwise → **Verified Snapshot**

### Maintenance Checklist
When updating a statutory rule or state portal:
1. Confirm the change directly on the official government domain (`egazette.gov.in`, `crsorgi.gov.in`, state portals, or `igod.gov.in`).
2. Update `lastVerifiedDate`, `ruleVersion`, `caveat`, and `reportedStatus` in `catalog.js`.
3. Add any new official domain to `ALLOWED_OFFICIAL_HOSTS` in `schema.js` only after verifying it is an authentic government/statutory host.
4. Note any transition lag between central statutory amendments (such as the Oct 2026 JMFC rule) and state/district FAQ wording using `reportedStatus: 'conflicting'` rather than silently guessing.
5. Re-run unit, privacy, UI, SSR tests, lint, security lint, and build.

## Correction Reporting
Residents who notice a broken link, outdated pre-2026 rule wording, conflicting district circular, or portal outage can use **Local Tracker & Feedback** → **Draft a Source Correction Report (Local Only)**.
- Drafts remain strictly local (`transmitted: false`, `isLocalDraftOnly: true`, `officiallyConfirmed: false`).
- Suggested replacement URLs are checked against `ALLOWED_OFFICIAL_HOSTS` and rejected if non-official or non-HTTPS.
- Maintainers reviewing a reported correction should verify the cited official source before changing `catalog.js`.

## Accessibility, Offline & Safety Support
- Single `<h1>`, skip link, explicit `<label htmlFor>` associations, ARIA `tablist` keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), `aria-live="polite"` announcements, and visible `:focus-visible` outlines.
- Offline mode activates automatically from browser `online`/`offline` events (or `simulateOffline` prop) while keeping rules, checklists, and local tracker notes usable.
- Dedicated Escalation & Glossary tab surfaces NALSA/DLSA Free Legal Aid (`15100`), Emergency Response (`112` — with clear disclaimer Civic Help Setu cannot dispatch emergencies), CPGRAMS, RTI, and Service Guarantee remedies.
- English (`en`) and Hindi (`hi`) toggle plus Compact / Print view.

## Related Guides
- `/learn/municipal-birth-registration-delayed-entry`
- `/learn/death-certificate-delayed-registration-guide`
- `/learn/death-certificate-registration-delay-record-reconciliation`
- `/learn/municipal-birth-certificate-name-correction-checklist`
- `/learn/birth-certificate-digital-copy-access`
- `/learn/public-legal-aid-eligibility-lawyer-assignment-tracker`
- `/learn/rti-application-transfer-first-appeal-checklist`
- `/learn/government-service-delivery-guarantee-deadline-compensation-guide`

## Verification Commands
```bash
npx vitest run src/features/birthDeathDelayedCorrection src/learn/LearnRoutes.test.jsx
npx eslint src/features/birthDeathDelayedCorrection src/learn/routes/birth-death-delayed-entry-certificate-correction.js
npm run lint:security
npm run build
```
