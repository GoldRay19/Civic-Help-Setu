# Disability Certification Camp Accommodation & Assistive Support Logistics Directory (#6236)

Route: `/learn/disability-certification-camp-directory`

Auto-discovered via [disability-certification-camp-directory.js](../src/learn/routes/disability-certification-camp-directory.js) so no shared routing or navigation files (`src/App.jsx`, `Navbar.jsx`, `src/locales/*.json`, etc.) had to be modified.

## Overview

Provides an accessible, responsive, multilingual (`en` / `hi`), and plain-language directory workflow for disability certification camp logistics:

- Indexes camps by **state, district, authority, date window, and venue**.
- Displays **appointment requirements, limited-slot warnings, and official registration channels**.
- Tracks **venue accessibility** (step-free access, accessible toilets, seating/shade, quiet waiting area, signage, drinking water) and **communication support** (ISL interpreter, written/captioned instructions, local-language helpdesk, reader/large-print support).
- Explicitly flags **missing or unconfirmed accessibility details** for pre-visit confirmation.
- Provides a browser-memory-only **document checklist** grounded in issuing-authority instructions, with **zero file uploads**.
- Explains the statutory distinction between **camp registration** and **final certification** by the designated Medical Board / CMO.
- Links to verified **official application, tracking, correction, renewal, lost-card, assistive-device, and CCPD grievance channels**.
- Supports **caregiver and authorized representative** guidance where officially permitted.
- Provides a **structured accommodation query template** with automatic PII/medical redaction (draft only — never auto-submitted).
- Preserves **cancellation, rescheduling, and changed-venue notice history** (superseded entries retained).
- Surfaces explicit **loading, empty, error/retry, stale-data (>90 days), and unavailable-source** states.

## Data Provenance & Official Source Registry

All sources live in `src/features/disabilityCertificationCampDirectory/data.js`. Only HTTPS URLs matching `OFFICIAL_HOST_ALLOWLIST` pass validation. Every record carries explicit `jurisdiction`, `sourceId`/`url`, `publicationDate`, `effectiveDate`, `lastVerifiedDate`, `version`, and `status`.

| Source ID | Official Portal | Jurisdiction | Status | Last Verified |
| --- | --- | --- | --- | --- |
| `src-udid-swavlamban` | `https://www.swavlambancard.gov.in/` | India (Central) | verified | `2026-12-26` |
| `src-depwd-main` | `https://depwd.gov.in/` | India (Central) | verified | `2026-12-26` |
| `src-adip-portal` | `https://adip.depwd.gov.in/` | India (Central) | verified | `2026-12-26` |
| `src-ccpd-main` | `https://www.ccdisabilities.nic.in/` | India (Central) | verified | `2026-12-26` |
| `src-ccpd-court` | `https://ccpdcourt.gov.in/` | India (Central) | verified | `2026-12-26` |
| `src-mh-sjsa` | `https://sjsa.maharashtra.gov.in/` | Maharashtra (State) | verified | `2026-12-26` |
| `src-mh-pune-district` | `https://pune.gov.in/` | Maharashtra > Pune | verified | `2026-12-26` |
| `src-mh-nagpur-stale` | `https://sjsa.maharashtra.gov.in/` | Maharashtra > Nagpur | **stale (>90 days)** | `2026-08-10` |
| `src-up-commissioner` | `https://www.cmsdivyangjan.up.gov.in/` | Uttar Pradesh (State) | verified | `2026-12-26` |
| `src-up-lucknow-district` | `https://lucknow.nic.in/` | Uttar Pradesh > Lucknow | verified | `2026-12-26` |
| `src-up-kanpur-unavailable` | `https://www.disabilityaffairs.gov.in/` | Uttar Pradesh > Kanpur Nagar | **unavailable** | `2026-08-01` |
| `src-tn-scd` | `https://www.scd.tn.gov.in/` | Tamil Nadu (State) | verified | `2026-12-26` |
| `src-tn-chennai-district` | `https://chennai.nic.in/` | Tamil Nadu > Chennai | verified | `2026-12-26` |

> **Important:** All camp schedule records in `SAMPLE_CAMP_RECORDS` are explicitly marked `recordType: 'illustrative-sample'` and `isOfficialLiveSchedule: false`. No phone numbers, emails, live government camp dates, or official slot counts are invented; `officialHelpline` and `officialEmail` remain `null` until verified from an official notice.

## Privacy & Non-Collection Policy

- **No file uploads:** The directory contains zero `<input type="file">` elements and never accepts diagnosis reports, prescriptions, or disability certificate scans.
- **Public record sanitization:** `sanitizePublicCampRecord` strips forbidden personal/medical fields (`attendeeName`, `aadhaarNumber`, `diagnosis`, `certificateScan`, `disabilityPercentage`, etc.).
- **Client-memory only:** Checklist progress and query drafts live strictly in React component state memory and are not persisted to `localStorage` or sent to any server.
- **Query template scrubbing:** `redactSensitiveText` and `detectSensitiveMedicalInput` redact phone numbers, emails, Aadhaar/UDID/PAN-like identifiers, and omit detected medical diagnosis terms with visible warnings.

## Editorial Review & Maintenance Procedures

1. **Verification cadence:** Re-verify official HTTPS URLs, portal workflows, and live district circulars at least every **90 days** (`CATALOG_METADATA.staleAfterDays`). Entries older than 90 days automatically render with stale-data banners and badges.
2. **Adding or updating a source:**
   - Ensure the URL uses HTTPS and its hostname is listed in `OFFICIAL_HOST_ALLOWLIST`.
   - Record `publicationDate`, `effectiveDate`, and `lastVerifiedDate` as strict `YYYY-MM-DD`.
   - Use `null` for unverified phone numbers, emails, or accessibility attributes so the UI flags them for pre-visit confirmation instead of inventing values.
   - If a source fails retrieval, mark `status: 'unavailable'` with an `availabilityNote`.
3. **Recording changed venues, reschedules, or cancellations:**
   - Never delete prior notices. Append a new entry to `noticeHistory` with an incremented `version`, `supersedesNoticeId`, `type` (`venue-change`, `rescheduled`, `cancelled`), `previousVenue`/`updatedVenue`, and `sourceId`.
   - Mark prior entries `status: 'superseded'` so the notice history timeline stays transparent.
4. **Pull request review accountability:** Every source update or amendment should cite the authoritative `.gov.in` / `.nic.in` notice URL and effective date in the PR description.

## Verification

```bash
npx vitest run src/features/disabilityCertificationCampDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/disabilityCertificationCampDirectory src/learn/routes/disability-certification-camp-directory.js
npm run lint:security
npm run build
```
