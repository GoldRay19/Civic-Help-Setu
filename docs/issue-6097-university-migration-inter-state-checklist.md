# University Migration Certificate Inter-State Recognition Checklist (#6097)

## Overview

Extends the existing `/college-migration-eligibility-guide` workspace (`src/pages/CollegeMigrationEligibilityWorkspace.jsx`) with a modular, provenance-aware **Inter-State Recognition & Institution Checklist** (`src/features/universityMigrationChecklist/`) instead of creating a duplicate page or route.

Civic Help Setu is an independent civic-information platform. This module never represents itself as a government authority, submits applications, fabricates live fees/deadlines/contacts, or makes official eligibility determinations.

## Architecture & Files

| File | Responsibility |
| --- | --- |
| `src/features/universityMigrationChecklist/schemas.js` | Data model, provenance validation, PII detection/redaction, duplicate detection, freshness/health evaluation, jurisdiction separation, reviewer notes, append-only audit logging, least-privilege role helpers. |
| `src/features/universityMigrationChecklist/catalog.js` | Seeded multi-tier reference records (`national`, `state`, `district`, `municipal`, `agency_specific`), required/conditional/optional evidence checklist, plain-language glossary, transition options, and initial audit entries. |
| `src/features/universityMigrationChecklist/i18n.js` | Multilingual-ready dictionary reusing repository language codes (`en`, `hi`, `bn`, `ta`) from `src/utils/languagePreference.js` with English fallback. |
| `src/features/universityMigrationChecklist/storage.js` | Safe on-device `localStorage` draft persistence/recovery with automatic redaction and corrupted/blocked storage resilience. |
| `src/features/universityMigrationChecklist/engine.js` | Pure filtering, transition checklist builder, role-gated amendments, review flags, sync state handling (`loading`, `empty`, `offline`, `error`, `retry`), and printable/downloadable summary generator. |
| `src/features/universityMigrationChecklist/checklist.css` | Responsive, high-contrast, low-bandwidth, and print-friendly styles reusing Civic Help Setu CSS custom properties. |
| `src/features/universityMigrationChecklist/InterStateRecognitionSection.jsx` | Accessible React UI module integrated into `CollegeMigrationEligibilityWorkspace.jsx`. |
| `src/pages/CollegeMigrationEligibilityWorkspace.jsx` | Extended existing workspace (preserving existing heading, privacy notice, inputs, and 8-item checklist order). |
| `src/pages/Services.jsx` | Added discoverable link to `/college-migration-eligibility-guide` next to `School Transfer & Equivalence Guide`. |

## Reused Routes & Navigation

- **Existing route reused:** `/college-migration-eligibility-guide` (no changes to `src/App.jsx`).
- **Existing Navbar entries reused:** already present in `src/components/Navbar.jsx` (no changes needed).
- **Cross-links:** links to `/student-support/migration-transfer-certificates` and `/school-transfer-guide`.

## Official Reference Sources

All URLs are starting points only — residents must confirm the latest notice directly with the named authority:

- DigiLocker / NAD (Rule 9A, IT Rules 2016): `https://www.digilocker.gov.in/`
- Academic Bank of Credits (UGC): `https://www.abc.gov.in/`
- Association of Indian Universities (Equivalence): `https://www.aiu.ac.in/`
- CBSE: `https://www.cbse.gov.in/`
- Ministry of Education: `https://www.education.gov.in/`
- Civil Registration System (municipal boundary note): `https://crsorgi.gov.in/`
- Higher Education Department, Maharashtra: `https://highereducation.maharashtra.gov.in/`
- Tamil Nadu Higher Education: `https://www.tn.gov.in/department/12`
- West Bengal Higher Education: `https://banglaruchchashiksha.wb.gov.in/`
- Savitribai Phule Pune University: `https://www.unipune.ac.in/`
- University of Delhi: `https://www.du.ac.in/`
- Anna University: `https://www.annauniv.edu/`
- University Grants Commission: `https://www.ugc.gov.in/`

## Data Quality, Freshness & Governance Rules

- Records require `issuingAuthority`, `jurisdictionLevel`, `jurisdictionName`, `sourceUrl` (`https://`), `effectiveDate`, `lastVerifiedAt`, `verificationStatus`, and `sourceTier` (unless explicitly marked `incomplete` or `unavailable`).
- Records whose `lastVerifiedAt` exceeds **180 days** (`STALE_AFTER_DAYS`) are automatically flagged `stale`.
- Superseded, conflicting, incomplete, unavailable, and unverified records are clearly badged and never merged with verified rules.
- National, state, district, municipal, and university/agency rules are displayed in separate tier groups.
- Duplicate detection checks normalized `(issuingAuthority, jurisdictionLevel, jurisdictionName, certificateType, programmeScope)` and URL/title overlap within jurisdiction.
- **Role-preview caveat:** the UI role selector (`public_viewer`, `contributor`, `reviewer`, `editor`) is strictly a client-side permission-boundary demonstration. Production deployments must enforce permissions with server-verified identity claims.

## Privacy & Redaction

- No Aadhaar, PAN, OTP, password, bank account/IFSC, passport number, phone, or email values are requested or included in fixtures.
- `detectSensitiveContent`, `redactSensitiveText`, and `sanitizeLogPayload` automatically redact matching values in citizen notes, chronology entries, review notes, draft storage, and audit logs.
- User-entered notes are explicitly badged `User-entered note — NOT official status` and exported in a separate section from published official references.

## Verification

- Unit, integration, and SSR tests live in:
  - `src/features/universityMigrationChecklist/schemas.test.js`
  - `src/features/universityMigrationChecklist/engine.test.js`
  - `src/features/universityMigrationChecklist/InterStateRecognitionSection.ssr.test.jsx`
- Run:
  - `npx vitest run src/features/universityMigrationChecklist/`
  - `npm run lint:security`
  - `npx eslint src/features/universityMigrationChecklist src/pages/CollegeMigrationEligibilityWorkspace.jsx src/pages/Services.jsx`
  - `npm run build`
