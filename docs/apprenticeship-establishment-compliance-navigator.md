# Apprenticeship Establishment Compliance and Training Record Verification Navigator (`#6217`)

## 1. Overview & Route

Registered as an isolated Learn route with zero edits to shared routing tables:

- **Route**: `/learn/apprenticeship-establishment-compliance-navigator`
- **Route registry file**: `src/learn/routes/apprenticeship-establishment-compliance-navigator.js`
- **Feature directory**: `src/features/apprenticeshipEstablishmentNavigator/`

### Distinction from Existing Apprenticeship Features
- `#4904` (`4904-apprenticeship-compliance-explorer`): Employer opportunity comparison & moderated discrepancy reporting API.
- `#5477` (`apprenticeshipCertificateNavigator`): NAC / CoP certificate verification & correction workflow.
- `#6217` (this module): Unified public guide for **both apprentices and establishments** covering Trade (NAPS), Graduate (NATS 2.0), and Technician (NATS 2.0) pathways, published obligations, records to retain, 4-stage milestone checklist, employer compliance checklist, scheme circular tracker, lifecycle scenarios (amendments, transfers, delayed certification), and local-only acknowledgement logging.

## 2. Data Provenance & Separation of Rules vs Editorial Examples

- **Authoritative source records** live strictly in `AUTHORITATIVE_SOURCE_RECORDS` (`catalog.js`) with `recordKind: 'authoritative_rule'` and `isEditorialExample: false`.
- **Editorial explanations & worked examples** live strictly in `EDITORIAL_GUIDES` (`catalog.js`) with `recordKind: 'editorial_example'` and `isEditorialExample: true`.
- Every record requires explicit governance fields validated by `validateSourceRecord()` / `validateCatalog()`:
  - `id`
  - `jurisdiction` (`IN`, `MH`, `TN`, `KA`, `UP`)
  - `sourceUrl` (HTTPS only, allowlisted `.gov.in` / `.nic.in` hosts via `safeOfficialUrl`)
  - `publicationDate` (ISO `YYYY-MM-DD`)
  - `effectiveDate` (ISO `YYYY-MM-DD`, cannot precede `publicationDate`)
  - `lastVerifiedDate` (ISO `YYYY-MM-DD`)
  - `authority`
  - `status` (`current`, `stale`, `superseded`, `conflicting`, `upcoming`)
- Official rule summaries remain in English even when UI language is switched to Hindi (`hi`) or Marathi (`mr`) to preserve legal accuracy.

## 3. Privacy Safeguards

- No backend transmission, no authentication required, no tracking of applicants.
- Does **not** collect or accept bank account numbers, IFSC codes, Aadhaar numbers, PAN, OTPs, passwords, CVVs, or identity document scans.
- `scanProhibitedSensitiveData()` blocks sensitive inputs in both form validation (`validateAcknowledgementEntry`) and storage writes (`saveNavigatorState`).
- All user-entered dates and masked acknowledgement references (e.g., `ACK-****-42`) stay strictly in browser `localStorage` under `chs_apprenticeship_establishment_nav_v1` with automatic in-memory fallback when storage is unavailable.
- Users can export a sanitized JSON copy or wipe all locally stored entries at any time.

## 4. Configuration

- **Stale review threshold**: `DEFAULT_STALE_THRESHOLD_DAYS = 180` in `catalog.js` (overridable via component prop `staleThresholdDays` or `evaluateFreshness` options).
- **Reference date**: `DEFAULT_REFERENCE_DATE = '2026-12-26'` (overridable via `referenceDate` prop for deterministic testing).
- **Allowed official hosts**: `ALLOWED_OFFICIAL_HOSTS` in `catalog.js`.
- **Supported UI languages**: `en` (English), `hi` (Hindi), `mr` (Marathi) in `translations.js`.

## 5. Manual Review & Source Update Workflow

1. Check linked `.gov.in` / `.nic.in` portals (`apprenticeshipindia.gov.in`, `nats.education.gov.in`, `dgt.gov.in`, `msde.gov.in`, `indiacode.nic.in`, `skillindiadigital.gov.in`, `pgportal.gov.in`, and regional RDSDE/DVET portals).
2. **Never overwrite historical superseded rules silently**: set `status: 'superseded'` and `supersededBy: '<new-record-id>'` on the old record so audit trails remain visible.
3. Flag conflicting public summaries with `status: 'conflicting'` and a shared `conflictGroup` so the UI surfaces a warning banner automatically.
4. Update `lastVerifiedDate` only after human verification of the official source URL.
5. Run the verification suite below before opening a PR.

## 6. Verification Commands

```bash
npx vitest run \
  src/features/apprenticeshipEstablishmentNavigator/engine.test.js \
  src/features/apprenticeshipEstablishmentNavigator/ApprenticeshipEstablishmentNavigator.test.jsx \
  src/features/apprenticeshipEstablishmentNavigator/ApprenticeshipEstablishmentNavigator.ssr.test.jsx \
  src/learn/LearnRoutes.test.jsx
npm run lint:security
npx eslint src/features/apprenticeshipEstablishmentNavigator src/learn/routes/apprenticeship-establishment-compliance-navigator.js
npm run build
```

## 7. Known Limitations

- Does not connect live to government APIs, verify portal logins, certify employer compliance, or submit grievances automatically.
- Exact minimum stipend rupee amounts vary by notification and contract date and are intentionally not hardcoded — verify active gazette notifications on the official portal.
