# Unorganised Worker Scheme Enrollment and Duplicate Profile Resolution (#6103)

## Overview
- **Issue**: #6103 (`[NSOC26][level3][feature]`)
- **Route**: `/unorganised-worker-scheme-resolution`
- **Page**: `src/pages/UnorganisedWorkerSchemeResolutionPage.jsx`
- **Feature module**: `src/features/unorganisedWorkerResolution/`
- **Cross-links**: Connected from `/unorganised-worker-welfare`, `/unorganised-worker-profile-update`, `/eshram-profile-correction`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, and `src/App.jsx`.

Civic Help Setu is an independent civic-information platform. This workspace helps residents understand published registration processes, compare non-sensitive profile snapshots for duplicate risk, review required-vs-optional evidence, and locate verified service-centre routes. It does **not** submit applications, access live government databases, make eligibility decisions, merge duplicate profiles, or guarantee outcomes.

## Architecture
- `src/features/unorganisedWorkerResolution/privacy.js` — Reuses `src/utils/safeContent.js` and `src/utils/dataMinimization.js`. Detects and redacts passwords, OTPs, full 12-digit UAN/Aadhaar numbers, PAN, Voter ID, Passport, bank account numbers, IFSC, UPI IDs, emails, and phone numbers.
- `src/features/unorganisedWorkerResolution/catalog.js` — Source-linked records separated across 5 jurisdiction tiers (`national`, `state`, `district`, `municipal`, `agency`), plain-language journey steps, required-vs-optional evidence items, duplicate scenarios, myth-vs-fact boundaries, plain-language glossary, and multilingual-ready UI copy (`en`, `hi`).
- `src/features/unorganisedWorkerResolution/engine.js` — Pure validation, freshness evaluation (`verified`, `unverified`, `stale`, `conflicting`, `incomplete`, `unavailable`, `superseded`), jurisdiction separation, duplicate detection (both public rule records and non-sensitive worker profile snapshots), non-authoritative readiness check, role permission boundaries (`citizen` vs `reviewer`), versioned amendment history, chronology origin separation, and redacted printable summary builder.
- `src/features/unorganisedWorkerResolution/storage.js` — Local draft recovery, reviewer overrides, and redacted audit trail persistence with safe in-memory fallback.
- `src/features/unorganisedWorkerResolution/workspace.css` — Responsive, high-contrast, keyboard-focus-visible, `prefers-reduced-motion`, and print-friendly styles.

## Verified vs Unverified Sources
Only official portals already recorded in this repository are marked `verified`:
- `https://eshram.gov.in/` (Ministry of Labour & Employment)
- `https://eshram.gov.in/e-shram-objectives`
- `https://eshram.gov.in/faqs`
- `https://gms.eshram.gov.in/`
- `https://labour.gov.in/grievance-redressal`
- `https://csc.gov.in/`
- `https://locator.csccloud.in/`

Historical, unresolved, or local records are explicitly flagged rather than fabricated:
- `nat-social-security-code` — `stale` (last verified `2025-08-01`)
- `nat-eshram-legacy-guidelines` — `superseded` (archived version)
- `state-board-enrolment` — `unverified` (State/UT circulars must be verified directly)
- `state-portability-conflict` — `conflicting` (inter-state rules vary)
- `district-csc-verification` — `unavailable` (no invented addresses/phone numbers)
- `municipal-facilitation-desk` — `incomplete` (missing local circular/fee schedule)

## Privacy & Permissions
- Full identity numbers, OTPs, passwords, bank credentials, IFSC, UPI IDs, emails, and phone numbers are rejected on profile-snapshot entry and deterministically redacted from chronology notes, drafts, exports, reviewer notes, and audit logs.
- Reference comparisons accept only the final 4 alphanumeric characters.
- User-entered chronology notes are explicitly labelled as **not official case status**.
- Local `citizen` vs `reviewer` role toggle demonstrates explicit deny-by-default permission enforcement for public-record notes, flags, and amendments.

## Verification
```bash
npx vitest run src/features/unorganisedWorkerResolution/privacy.test.js src/features/unorganisedWorkerResolution/engine.test.js src/pages/UnorganisedWorkerSchemeResolutionPage.test.jsx src/pages/UnorganisedWorkerWelfareGapAnalyzerPage.test.jsx
```
