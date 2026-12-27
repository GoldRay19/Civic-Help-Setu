# Public Skill Training Centre Accessibility & Batch Cancellation Disclosure (`#6099`)

## Overview
- **Issue**: `#6099` — `[NSOC26][level3][feature] Public Skill Training Centre Accessibility and Batch Cancellation Disclosure`
- **Route**: `/learn/skill-training-accessibility-cancellation-disclosure` (auto-discovered via [`src/learn/routes/skill-training-accessibility-cancellation-disclosure.js`](../src/learn/routes/skill-training-accessibility-cancellation-disclosure.js); zero edits to `src/App.jsx`)
- **Feature Module**: [`src/features/skillTrainingDisclosure/`](../src/features/skillTrainingDisclosure/)
- **Schema Version**: `1.0.0`

## Non-Duplication With Existing Pages
Before implementing, related pages were audited and left untouched:
- `/student-support/government-skill-training-centres` — general enrolment guide.
- `/learn/skill-training-attendance-certificate` — attendance certificate request checklist.
- `/learn/vocational-equipment-tracker` — workshop equipment procurement & commissioning register.

This module adds a distinct verified-schema directory for **training schedules, accessibility features, batch cancellation notices, amendment diffs, and learner grievance channels**, with cross-links to those related guides.

## Independence & Scope Guarantees
- Civic Help Setu is an **independent civic-information platform**, not a government authority, awarding body, or training provider.
- Makes **no** eligibility, refund, transfer, admission, or legal decisions and guarantees **no** outcomes.
- All bundled records are clearly marked `isIllustrative: true` with zero real personal data and zero fabricated live contacts, deadlines, or fees.

## Data Model & Provenance (`models.js`)
Every disclosure record validates:
- `id`, `title`, `issuingAuthority`, `jurisdiction` (`national`, `state`, `district`, `municipal`, `agency`), `sourceUrl` (HTTPS; official `.gov.in`/`.nic.in`/`.org.in`/statutory domain required for `verified` status), `publicationDate`, `effectiveDate`, `lastVerifiedAt`, `verificationStatus`, `sourceVersion`, `amendmentHistory`, `reviewNotes`, and `changeHistory`.
- **Freshness windows**: `fresh` (≤ 90 days), `review_due` (91–180 days), `stale` (> 180 days), `unavailable` (source unreachable), `incomplete` (missing/invalid timestamp).
- **Flags**: `superseded`, `conflicting`, `stale`, `review_due`, `unavailable`, `incomplete`, `unverified`.
- **Duplicate detection**: `computeDuplicateKey()` + `detectDuplicates()` distinguish explicit version lineage (`logicalSeriesId` + `supersedesId`/`supersededBy`) from colliding records that require editorial review.
- **Version diffing**: `diffVersions()` surfaces field-level and accessibility-feature changes between original and amended notices.

## Privacy, Redaction & Role Boundaries (`privacy.js`)
- Automatically redacts passwords, OTPs, Aadhaar-format numbers, PANs, IFSC codes, bank account numbers, emails, phone numbers, learner/roll/enrollment IDs, and long numeric IDs in local drafts, reviewer notes, printable summaries, and exports.
- Recursively strips forbidden personal-data keys (`stripForbiddenKeys()`).
- Neutralizes CSV formula-injection prefixes (`neutralizeCsvCell()`).
- Keeps **Published Source Information** strictly separated from **User-Entered Private Notes (Not Official Case Status)**.
- Least-privilege client-side role preview (`public_viewer`, `contributor`, `reviewer`, `editor`, `maintainer`; unknown roles fail closed to `public_viewer`). Production deployments must enforce authorization from server-verified identity claims.

## Multilingual-Ready & Accessibility Support
- Flat translation catalog (`translations.js`) ships with English (`en`) and Hindi (`hi`) strings.
- Single `<h1>`, semantic landmarks, keyboard-only tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), visible `:focus-visible` outlines, `aria-live` announcements, light/dark token contrast, responsive mobile layouts, low-bandwidth styling, `@media print` summary formatting, and loading / empty / offline / retry / error states.
- Local draft recovery uses `localStorage` with automatic in-memory fallback (`storage.js`).

## Sources Referenced (Official Portals)
- `https://www.msde.gov.in/` — Ministry of Skill Development and Entrepreneurship
- `https://www.skillindiadigital.gov.in/` — Skill India Digital Hub
- `https://dgt.gov.in/` — Directorate General of Training
- `https://nsdcindia.org/` — National Skill Development Corporation
- `https://pgportal.gov.in/` — CPGRAMS Public Grievance Portal

## Maintenance & Verification
```bash
npx vitest run src/features/skillTrainingDisclosure/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/skillTrainingDisclosure/ src/learn/routes/skill-training-accessibility-cancellation-disclosure.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/skillTrainingDisclosure/ src/learn/routes/skill-training-accessibility-cancellation-disclosure.js
npm run build
```
