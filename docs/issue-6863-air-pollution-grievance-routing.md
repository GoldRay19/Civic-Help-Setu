# Air Pollution Grievance Evidence and Multi-Authority Routing System

Issues: #6863, #6883, #6903, and #6923

## Purpose and Scope

This module helps residents identify the appropriate public authority for air-pollution grievances, prepare objective and privacy-safe observations, understand official process stages, and inspect source-freshness indicators before acting.

**Scope disclaimer:** Civic Help Setu is an independent information and navigation aid. It is not a government portal, legal determination, emergency dispatch service, or guarantee of eligibility, inspection, or outcome. No complaint is submitted from this workspace. For immediate danger, toxic gas leaks, active fires, or acute breathing distress in India, move to fresh air and dial **112** (or your local emergency number outside India).

## Entry Points

- Standalone Learn route: `/learn/air-pollution-grievance-routing` (registered in `src/learn/routes/air-pollution-grievance-routing.js`)
- International Support Hub journey: `src/data/international-support/issue-6863-air-pollution-grievance-routing.js` (reuses `Workspace.jsx` and the same catalog/privacy modules)

## Jurisdiction Variations and Multi-Authority Matrix

Rules and complaint portals vary across central, regional, state, district, and local levels. The routing engine in `src/features/airPollutionGrievanceRouting/engine.js` never applies one jurisdiction's rules universally:

| Tier | Representative Authority | Geographic Scope & Notes |
|---|---|---|
| Local / Municipal | MCD (Delhi), BMC (Mumbai), BBMP (Bengaluru), or generic fallback | Local portals are only attached when explicitly matched (e.g., BMC applies only to Mumbai municipal limits, not all of Maharashtra). |
| District | District Collector / SDM / District Transport / Block Office (`district-directory-fallback`) | Relevant for rural stubble burning, smoking vehicles, mixed sources, and inter-department escalation. Points to the National Government Directory rather than fabricating a district-level portal URL. |
| Regional | Commission for Air Quality Management (CAQM) | Applied only to NCT Delhi and user-confirmed notified NCR/adjoining districts in Uttar Pradesh, Haryana, and Rajasthan. |
| State / UT | DPCC, MPCB, TNPCB, KSPCB, UPPCB, HSPCB, WBPCB, GPCB, RSPCB | Unlisted states return an honest `unavailable` routing status with national fallback links rather than substituting another state's board. |
| Central / National | CPCB, MoEFCC, NAAQS 2009, India Code (Air Act, 1981), CPGRAMS, National Government Directory | National standards, policy context, and escalation/fallback references. |

## Data Flow and Privacy Model

1. **Client-side inputs:** Guided choices (`urgency`, `stateId`, optional `localBodyId` and `ncrZone`, `categoryId`, `stageId`) and optional non-sensitive notes (`generalArea`, `referenceId`, `factualSummary`).
2. **In-memory session only:** All form values, checklist progress, and drafts live strictly in React component memory. The module writes zero cookies, zero `localStorage`/`sessionStorage` entries, zero analytics events, and sends zero network requests.
3. **Emergency short-circuit:** Selecting immediate danger or unsure immediately displays India Dial 112 guidance without asking the resident to fill out grievance details.
4. **Sensitive-data protection:** `privacy.js` scans text inputs (including the Source Correction form notes) for Aadhaar-like numbers, PAN, email addresses, UPI payment handles, Indian phone numbers (including grouped and leading-`0` formats), IFSC codes, bank account numbers (including spaced/hyphenated formats), passport-like IDs, bearer tokens, and OTP/password/secret values. Detected values trigger an inline warning, offer one-click redaction, and are automatically redacted in generated packets and source-correction drafts. Packet previews clear on field edits so stale drafts are never shown after changing jurisdiction, urgency, or redaction.
5. **Public-view isolation:** `sanitizePublicSummaryRecord()` strips free-text notes, street landmarks, raw reference IDs, and personal identifiers, and redacts any unexpected sensitive strings in metadata fields so sensitive submissions cannot appear in any public view. The Evidence & Packet tab displays a side-by-side Private Session Packet vs Public-View Safeguard Preview (including NCR overlay status and linked source count) and repeats the Dial 112 emergency warning whenever immediate danger or unsure urgency is active.
6. **External link validation:** `safeOfficialHttpsUrl()` allows only `https://` URLs with no embedded credentials, no non-default ports (only empty or `443`), and an explicit official host allowlist (`ALLOWED_OFFICIAL_HOSTS`). `safeShareableOfficialUrl()` strips query strings and URL fragments from both rendered links/citations and copied/exported packets.

## Source Metadata and Freshness Maintenance

Each record in `src/features/airPollutionGrievanceRouting/catalog.js` stores:

- `title`, `authority`, `tier`, and `geography`
- `url` (validated HTTPS official domain)
- `publishedDate` (`null` when the official page does not publish a single canonical date — never fabricated)
- `lastVerifiedDate` (`YYYY-MM-DD`)
- `ruleVersion` (portal/notification version description)
- `status` (`active`, `stale`, `conflicting`, `expired`, `unverified`, or `unavailable`)

Freshness rules (`evaluateSourceFreshness`):

- `active`: Valid metadata, valid official HTTPS URL, verified within the 180-day review cycle (day 180 remains active).
- `stale`: Older than 180 days (day 181+). Remains visible with a prominent re-verification warning.
- `conflicting`, `expired`, `unverified`, `unavailable`: Clickable action links are withheld and the reason plus national fallback references are shown instead.
- Fail-closed integrity checks reject whitespace-only required metadata, unrecognized `status` values, non-default HTTPS ports, missing state-board catalog entries, invalid calendar dates (e.g., `2026-02-30`), future `lastVerifiedDate` values, `publishedDate > lastVerifiedDate`, and invalid or out-of-order `expiresOn` dates as `unverified` (or `unavailable` when a state source entry is missing). Negative or non-finite `maxAgeDays` thresholds fall back to the 180-day default.

**Maintainer review workflow:**

1. Open each official URL directly in a browser and confirm the issuing authority, active notice/version, and geographic scope.
2. Update `lastVerifiedDate` only after verifying the live page; leave `publishedDate` as `null` if no canonical date is published.
3. Set `status: 'conflicting'` (with `conflictNote`) or pass the ID in `conflictingIds` while conflicting official guidance is under review.
4. Note: Catalog entries retain `lastVerifiedDate: '2026-12-28'` (and `2026-12-29` for `rspcb-main`, aligned with existing repo metadata); live government portals were not re-checked in offline environments, so maintainers should verify live URLs when online.
5. Re-run the automated tests after any catalog or host-allowlist change.

## Reporting Incorrect Information

Use the **3. Sources & Report Issue** tab (or click **Report issue** on any source card to pre-select that entry) to build a privacy-safe source-correction draft (`buildCorrectionReportDraft`), then submit it through the repository issue tracker. The tab also shows a live result count and the accessible multi-authority tier comparison matrix. Include only:

- The public official URL and source entry name
- Applicable geography and rule/notice version
- Description of the broken link, jurisdiction mismatch, outdated notice, conflict, or accessibility issue

Do **not** attach Aadhaar/PAN details, complaint receipts, phone numbers, emails, private addresses, or case evidence.

## Verification

Run the focused test suite:

```bash
npm test -- src/features/airPollutionGrievanceRouting src/data/international-support/issue-6863-air-pollution-grievance-routing.test.jsx
```

Key checks covered by automated tests:

- Representative jurisdiction variations (Delhi + MCD + CAQM, Maharashtra + Mumbai BMC vs non-Mumbai, Tamil Nadu, Karnataka + BBMP, Uttar Pradesh NCR vs non-NCR, Haryana NCR vs non-NCR, Rajasthan NCR vs non-NCR, West Bengal, Gujarat, district-tier directory lookup, unlisted fallback)
- Source-freshness edge cases (`active` through day 180, `stale` at day 181+, `conflicting`, `expired`, `unverified`, `unavailable`, unrecognized statuses, whitespace-only metadata, missing state catalog records, invalid URLs/ports, invalid/future dates, invalid/out-of-order `expiresOn`, and invalid `maxAgeDays`)
- Sensitive-data detection, redaction (including grouped/leading-`0` phone numbers, UPI handles, spaced bank account numbers, and correction notes), shareable URL sanitization on rendered links and packets, live packet synchronization after edits, and public-view isolation (including metadata field redaction)
- Accessible keyboard tabs, clickable error-summary links, multi-authority tier matrix table, source count and one-click issue pre-selection, loading/empty/error/retry/offline states (including inline offline and stale/conflicting notices), emergency short-circuit on both Routing and Evidence tabs, dark-mode-safe light-card contrast, error boundary fallback, SSR rendering, and Learn route registration uniqueness
