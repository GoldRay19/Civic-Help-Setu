# Road Excavation Permit and Utility Restoration Accountability Tracker (`#7485`)

## Overview
- **Issue**: `#7485` — `[NSOC26][level3][feature] Road excavation permit and utility restoration accountability tracker`
- **Route**: `/learn/road-excavation-permit-utility-restoration-accountability-tracker` (auto-discovered via [`src/learn/routes/road-excavation-permit-utility-restoration-accountability-tracker.js`](../src/learn/routes/road-excavation-permit-utility-restoration-accountability-tracker.js) — no edits required to `src/App.jsx`)
- **Feature Directory**: [`src/features/roadExcavationAccountabilityTracker/`](../src/features/roadExcavationAccountabilityTracker/)
- **Schema Version**: `1.0.0`
- **Catalog Rule Version**: `2026.12-r1`

## Relationship to Existing Repository Features
Existing road-excavation routes remain untouched so this PR stays strictly scoped:
- `/learn/road-excavation-tracker` (`src/features/roadExcavation/`): SOP/grievance directory and private checklist.
- `/learn/road-cutting-utility-restoration` (`src/features/5557-road-cutting-utility-restoration/`): Lightweight single-page enquiry worksheet.
- `/learn/road-excavation-utility-restoration-explorer` (`src/features/roadExcavationUtilityExplorer/`): Permit amendment/explorer workspace.

This module adds an integrated **accountability tracker** combining:
1. Jurisdiction-aware routing across 6 separated authority tiers (`central`, `state`, `district`, `municipal`, `institutional`, `utility_agency`).
2. Strict side-by-side separation of **official/demo permit records** and **user-submitted unverified field reports**, with separate `excavationEndDate`, `restorationDueDate`, and `completionSignOffDate` evaluation.
3. Deterministic conflict detection (`restoration_overdue`, `contradictory_closure`, `missing_permit`, `safety_hazard`, `agency_mismatch`, `jurisdiction_overlap`) and a validated triage state machine.
4. Tamper-evident SHA-256 hash-chained local audit history reusing `canonicalStringify`, `GENESIS_AUDIT_HASH`, and `sha256Hex` from [`src/services/privacyIntegrityService.js`](../src/services/privacyIntegrityService.js).
5. Privacy-minimized local field report logging, automatic PII redaction, masked reference validation, and CWE-1236 formula-safe CSV/JSON exports.

## Configuration Reference

| Configuration | File | Default Value | Purpose |
| --- | --- | --- | --- |
| `STORAGE_KEY` | `storage.js` | `chs.road_excavation_accountability_tracker.v1` | Versioned browser `localStorage` key (falls back to in-memory when unavailable). |
| `DEFAULT_REFERENCE_DATE` | `schema.js` | `2026-12-29` | Reference ISO date for deterministic freshness and overdue calculations. |
| `FRESHNESS_POLICIES.grievance_helpline` | `schema.js` | review `21d` / stale `30d` | Review and staleness thresholds for helpline & portal entries. |
| `FRESHNESS_POLICIES.permit_procedure_sop` | `schema.js` | review `45d` / stale `60d` | Review and staleness thresholds for permit SOP documents. |
| `FRESHNESS_POLICIES.restoration_inspection_norm` | `schema.js` | review `60d` / stale `90d` | Review and staleness thresholds for reinstatement manuals. |
| `FRESHNESS_POLICIES.statutory_national_policy` | `schema.js` | review `120d` / stale `180d` | Review and staleness thresholds for central policy portals. |
| `ALLOWED_OFFICIAL_HOSTS` | `privacy.js` | 18 allowlisted `.gov.in` / `.nic.in` hosts | Enforces HTTPS-only official external links; blocks IPs, localhost, credentials, and shorteners. |
| `FORBIDDEN_SENSITIVE_KEYS` | `schema.js` | 19 personal/secret field keys | Blocks sensitive personal identifiers in structured record validation. |

### Component Props (`RoadExcavationAccountabilityTracker`)
- `initialTab`: `'pathway' | 'records' | 'conflicts' | 'log' | 'sources'` (default `'pathway'`)
- `initialLanguage`: `'en' | 'hi'` (default `'en'`)
- `initialLoadState`: `'ready' | 'loading' | 'error'` (default `'ready'`)
- `simulateOffline`: `boolean` (default `false`) — surfaces offline banner
- `simulateLoadError`: `boolean` (default `false`) — surfaces recoverable `ErrorState` with retry
- `referenceDate`: ISO `YYYY-MM-DD` string (default `DEFAULT_REFERENCE_DATE`)

## Data Provenance & Non-Determination Guarantee
- All external links point solely to verified HTTPS `.gov.in` / `.nic.in` destinations already present in this repository and display `(leaves Civic Help Setu)`.
- `publicationDate` is explicitly `null` wherever a landing page does not confirm a publication date (e.g., only BMC Comprehensive Trench Policy Guidelines records `2023-05-18`).
- District engineer directories are explicitly marked `missing` rather than invented.
- Central RTI Online (`rtionline.gov.in`) is explicitly marked `unsupported` for municipal street-cut records.
- Sample permits in `catalog.js` carry `dataOrigin: 'illustrative_demo'`. User-entered field reports are locked to `dataOrigin: 'user_submitted_unverified'` and `verificationStatus: 'unverified'`.
- Civic Help Setu never claims to issue permits, certify restoration quality, make official determinations, or submit government applications.

## Automated Tests
- `engine.test.js`: Source freshness windows, excavation vs. restoration timeline separation, jurisdiction & custodian routing (all tiers + missing/partial/unsupported), conflict detection, review state machine transitions, hash-chain integrity & tamper detection, formula-safe CSV/JSON exports.
- `privacyAndSchema.test.js`: Official HTTPS URL allowlist (rejects `http:`, credentials, IP literals, shorteners, unknown hosts), PII redaction (email, Aadhaar-like, PAN, IFSC, mobile, long account numbers, 5+ decimal GPS, labeled personal names), masked ref validation, CWE-1236 formula neutralization, schema rejections (including rejecting user/demo records asserting `verified`), `localStorage` corrupt-payload recovery & SSR memory fallback.
- `RoadExcavationAccountabilityTracker.test.jsx`: Full workspace interaction tests — disclaimer, EN/HI toggle, ARIA keyboard tab navigation, official vs. unverified separation, adding a local report with PII redaction, conflict review appending hash-chained audit entry, loading/error/retry/offline states, and empty filter states.
- `RoadExcavationAccountabilityTracker.ssr.test.jsx`: Verifies `renderToStaticMarkup` succeeds cleanly without browser globals, renders one `<h1>`, and displays the non-determination notice.

## Manual Verification Notes
1. Open `/learn/road-excavation-permit-utility-restoration-accountability-tracker` in desktop (`>= 1140px`) and mobile (`~375px`) viewports; confirm zero horizontal overflow.
2. Confirm the amber non-determination disclaimer banner is visible above the tabs.
3. On **1. Routing & Stages**, switch Road Custodian between `Municipal`, `State PWD`, `National Highway`, `District`, and `Institutional`; verify routing explanations, tier boundary notice, and uncertainty flags update immediately.
4. On **2. Permits vs Reports**, confirm `Official / Demo Permit Records` and `User-Submitted / Unverified Reports` appear in clearly separated columns, with `excavation window`, `restoration due`, and `completion sign-off` shown independently. Test filtering to an unmatched query to verify the `EmptyState`.
5. On **3. Conflict Review & Audit**, select a conflict, pick an allowed transition, enter a reason containing a fake email/phone pattern, submit, and confirm the audit chain stays `intact` with redacted text recorded.
6. On **4. Add Field Report**, try submitting a raw 12-digit number in the reference field (must be blocked), then submit a valid masked reference (`RD-W12-XX41`) and confirm it persists across page refresh under `user_submitted_unverified` / `unverified`. Test **Export CSV (Formula-Safe)** and **Export JSON Bundle**.
7. On **5. Sources & Checklist**, confirm every source row shows `publicationDate`, `lastVerifiedDate`, freshness badge, and scope limit, and every valid external link displays `(leaves Civic Help Setu)`.
8. Verify keyboard navigation: `Tab` to tablist, use `ArrowRight`, `ArrowLeft`, `Home`, and `End` to move between tabs; toggle **हिन्दी** and **Print summary view**.
9. Confirm `Clear All Local Data` resets local reports, checked checklist items, and audit history cleanly.
