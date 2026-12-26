# Public Housing Allotment Draw Result & Waitlist Correction Explorer (#6130)

## 1. Existing Repository Review (Non-Duplication Check)
Before adding this module, existing housing-related features were inspected:
- `src/pages/CooperativeHousingWorkspace.jsx`: Covers cooperative housing society registration, AGM/SGBM minutes, statutory audits, and Cooperative Registrar complaints.
- `src/data/publicHousingSchemeData.js`: Static PMAY-G and PMAY-U 2.0 beneficiary criteria and vocabulary (not a routed interactive explorer).
- `src/features/nsoc26-3735-accessible-housing-modification-scheme-directory/`: Home-retrofit and accessible modification grants (ramps, rails, accessible toilets).
- `src/data/nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference.js`: Static slum rehabilitation transit-rent reference guide.

**Gap addressed:** No existing feature organizes official public housing allotment draw notices, waitlist records, correction/objection windows, source version/amendment history, freshness/conflict flags, and authority-specific grievance procedures across separated jurisdiction tiers.

## 2. Architecture & File Inventory
### New Feature Files
- `src/data/publicHousingAllotmentData.js` — Jurisdiction tiers (`national`, `state`, `district`, `municipal`, `agency`), verification statuses, reference catalog, guided journey steps, required/optional evidence checklist, and plain-language glossary.
- `src/services/publicHousingAllotmentService.js` — Validation, freshness/expiry evaluation, duplicate detection, sensitive-data blocking/redaction (reusing `utils/dataMinimization.js` and `utils/safeContent.js`), user-note tagging, progress computation, printable summary builder, governance engine with hash-chained audit history (reusing `services/accessControl.js`), and schema migration/rollback (`v0` ↔ `v1`).
- `src/services/publicHousingAllotmentStorage.js` — Consent-gated, account-isolated `localStorage` draft persistence using `chs_public_housing_allotment_v1` via `sensitiveStorageGuardService.js`.
- `src/pages/PublicHousingAllotmentExplorer.jsx` & `.css` — Accessible, responsive explorer UI with plain-language toggle, low-bandwidth compact mode, printable summary review gate, keyboard `tablist` navigation, and `loading`/`empty`/`offline`/`error`/`retry` states.
- Tests:
  - `src/services/publicHousingAllotmentService.test.js`
  - `src/services/publicHousingAllotmentStorage.test.js`
  - `src/pages/PublicHousingAllotmentExplorer.test.jsx`

### Shared Integration Edits (Minimal)
- `src/App.jsx` — Lazy import and routes (`/public-housing-allotment`, `/housing-allotment-explorer`, `/waitlist-correction-explorer`).
- `src/pages/Services.jsx` — Discoverable link pill next to Cooperative Housing.
- `src/components/Navbar.jsx` — Search/navigation link entry (`nav.publicHousingAllotment`).
- `src/components/RouteMetadata.jsx` — Document title and meta description.
- `src/utils/diagnostics.js` — Route patterns added to `ROUTE_PATTERNS`.
- `src/services/accessControl.js` & `src/services/accessControl.test.js` — `publicHousingAllotment.review` and `publicHousingAllotment.audit` permissions.
- `src/services/sensitiveStorageGuardService.js` — Allowlist registration for `chs_public_housing_allotment_v1`.
- `src/locales/{en,hi,bn,ta}.json` — `nav.publicHousingAllotment` key.

## 3. Data Provenance, Freshness & Non-Fabrication Policy
Every public record tracks:
- `issuingAuthority`, `jurisdiction` (`level`, `region`, `district`, `localBody`)
- `sourceUrl` (validated `http(s)` via `safeHttpUrl`), `publicationDate`, `effectiveDate`, `lastVerifiedAt`, `reviewIntervalDays`
- `contentKind` (`official_source` vs `general_guidance`)
- `verificationStatus`: `verified`, `stale`, `conflicting`, `superseded`, `incomplete`, `unavailable`, `unverified`
- `versionHistory`, `amendments`, `reviewerNotes`

Rules:
- Never fabricate live draw results, waitlist serials, deadlines, fees, eligibility decisions, approvals, or phone/email contacts.
- Incomplete records missing `sourceUrl`, `publicationDate`, or `effectiveDate` and records with unresolved conflicts cannot be transitioned to `verified`.
- User-entered notes always carry `sourceKind: 'user_note'`, `isOfficialStatus: false`, and are labelled **"Your Personal Note — Not Official Status"**.

## 4. Privacy & Security Safeguards
- No passwords, OTPs, full Aadhaar/PAN/Voter ID/passport numbers, bank account numbers, IFSC codes, phone numbers, email addresses, or document uploads are requested or stored.
- Real-time detection (`detectSensitiveData`) blocks sensitive entries from personal notes, proposals, reviewer notes, and `localStorage`.
- Redaction (`redactSensitiveText`) reuses `minimizeForExternal` from `src/utils/dataMinimization.js`.
- Browser draft storage (`chs_public_housing_allotment_v1`) requires explicit opt-in consent, isolates buckets per account (`user:<actorId>` vs `guest`), and purges immediately on withdrawal.

## 5. Sources Referenced
- MoHUA PMAY-Urban: `https://pmay-urban.gov.in/`
- Housing Department, Government of Maharashtra: `https://housing.maharashtra.gov.in/`
- RGRHCL / Karnataka Housing Portal: `https://ashraya.karnataka.gov.in/`
- MHADA Official Portal: `https://housing.mhada.gov.in/`
- Delhi Development Authority (DDA): `https://dda.gov.in/`

Reviewers should periodically re-check all URLs against their configured `reviewIntervalDays` and record status transitions through the governance engine so amendment and audit history remain complete.

## 6. Explicit Non-Goals
- Does not impersonate a government authority.
- Does not submit applications, objections, or grievances to external portals.
- Does not determine eligibility, adjudicate disputes, or guarantee allotment outcomes.
- Does not store or expose private applicant files or credentials.
