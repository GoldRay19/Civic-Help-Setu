# Stray Animal Bite Incident Referral and Municipal Response Coordination

## Purpose

Extends the existing `/animal-bite-official-care-locator` workspace (`AnimalBiteCareLocatorWorkspace`) rather than creating a duplicate page. It provides first-response signposting, jurisdiction-separated official health-facility links and municipal contacts, a privacy-safe incident chronology, and review controls with auditable change history.

Civic Help Setu is an **independent civic-information platform**. This workspace does not impersonate a government authority, diagnose medical conditions, dispatch ambulances, submit complaints on a resident's behalf, verify live vaccine stock, or guarantee outcomes.

## Companion Workspaces (No Duplication)

- `/stray-animal-workspace`: Rabies PEP protocol calculator, ABC Rules 2023 ward compliance auditor, Rule 20 feeder charter, and statutory requisition drafter.
- `/learn/municipal-stray-animal-sterilization-vaccination-contacts`: Municipal sterilisation and vaccination contact checklist.

## Architecture

- **Data catalog**: `src/data/animalBiteReferralData.js`
  - Jurisdiction-separated records (`national`, `state`, `district`, `municipal`, `agency`)
  - Structured provenance metadata: `issuingAuthority`, `jurisdictionLevel`, `jurisdictionScope`, `sourceUrl`, `publishedDate`, `effectiveDate`, `lastVerifiedAt`, `verificationStatus`, `version`, and `amendmentHistory`
  - Explicit flags for `verified`, `unverified`, `stale`, `conflicting`, `superseded`, `unavailable`, and `incomplete` records
  - Bilingual (`en` / `hi`) plain-language copy and glossary
- **Domain service**: `src/services/animalBiteReferralService.js`
  - PII detection and redaction (`redactSensitiveText`)
  - Form and public-record validation, duplicate detection, and freshness evaluation (`STALE_THRESHOLD_DAYS = 180`)
  - Status integrity (`entryOrigin: 'user_entered'`, `isOfficialStatus: false`)
  - Governance engine (`createAnimalBiteReferralGovernanceEngine`) gated by `accessControl.requirePermission` (`animalBiteReferral.review`, `animalBiteReferral.audit`)
- **Storage adapter**: `src/services/animalBiteReferralStorage.js`
  - Registered under `chs_animal_bite_referral_v1` in `STORAGE_INVENTORY_ALLOWLIST` (`consentRequired: true`)
  - Redacts sensitive text prior to saving locally and supports in-memory fallback
- **UI components**: `src/components/animalBite/`
  - `FirstResponseBanner.jsx`
  - `OfficialSourcePanel.jsx`
  - `IncidentChronologyPanel.jsx`
  - `ReviewControlsPanel.jsx`
  - `GlossaryPanel.jsx`
- **Page & styles**: `src/pages/AnimalBiteCareLocatorWorkspace.jsx` and `src/pages/AnimalBiteCareLocatorWorkspace.css`

## Source Provenance

Referenced public portals:
- `https://mohfw.gov.in/` (MoHFW)
- `https://ncdc.mohfw.gov.in/` (NCDC / NRCP)
- `https://ors.gov.in/` (ORS Hospital Directory)
- `https://nhm.gov.in/` (NHM — intentionally marked stale pending periodic re-check)
- `https://112.gov.in/` (ERSS 112)
- `https://awbi.gov.in/` (AWBI — ABC Rules, 2023 and superseded 2001 reference)
- `https://pgportal.gov.in/` (CPGRAMS — caveat for municipal scope)

State/UT, district, and municipal contact numbers are intentionally **not fabricated**; those boundary entries are flagged `incomplete`, `unavailable`, or `conflicting` until verified directly from an authoritative local `.gov.in` / `.nic.in` portal.

## Verification Commands

```bash
npx vitest run src/services/animalBiteReferralService.test.js src/services/animalBiteReferralStorage.test.js src/pages/AnimalBiteCareLocatorWorkspace.test.jsx src/services/accessControl.test.js src/services/sensitiveStorageGuardService.test.js
npx eslint src/data/animalBiteReferralData.js src/services/animalBiteReferralService.js src/services/animalBiteReferralStorage.js src/components/animalBite src/pages/AnimalBiteCareLocatorWorkspace.jsx src/pages/AnimalBiteCareLocatorWorkspace.test.jsx src/services/animalBiteReferralService.test.js src/services/animalBiteReferralStorage.test.js src/services/accessControl.js src/services/accessControl.test.js src/services/sensitiveStorageGuardService.js src/pages/Services.jsx src/components/RouteMetadata.jsx
npm run build
```
