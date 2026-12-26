# Prison Legal Aid, Visit Rules & Family Information Service Navigator (#6239)

## Overview

Route: `/learn/prison-legal-aid-navigator` (registered automatically via `src/learn/routes/prison-legal-aid-navigator.js` without modifying `src/App.jsx`).

This feature provides a public, multilingual (`en`, `hi`, `bn`, `ta`), accessible guide to:
- Official national and state prison administration portals and public contact channels
- General visitor registration and ID guidance (`e-Mulakat` / NPIP and Model Prison Manual 2016 / 2023 Model Act context)
- Free legal aid entitlement under Section 12(g) of the Legal Services Authorities Act, 1987, Prison Legal Aid Clinics (PLACs), and Undertrial Review Committees (UTRCs)
- Clear separation between general family guidance and emergency or case-specific enquiries
- Official grievance, RTI, and human rights escalation channels (`CPGRAMS`, `RTI Online`, `NHRC`)
- Amendment, holiday-restriction, facility jurisdiction-change, and temporary visitor-suspension tracking schema
- Interactive lawful information request checklist with client-side sensitive-data scanning (never persisted or exported)
- Explicit privacy and non-disclosure rules keeping individual prisoner data out of public records
- Accessible print summary (`@media print`) and downloadable plain-text contact sheet

## Data Provenance & Authoritative Sources

Every substantive record in `src/features/prisonLegalAid/catalog.js` requires:
- `jurisdiction` (e.g. `IN-UNION`, `IN-DL`, `IN-MH`, `IN-TN`, `IN-WB`, `IN-KA`)
- `sourceUrl` (must be a valid `https://` URL)
- `publicationDate` (`YYYY-MM-DD`)
- `effectiveDate` (`YYYY-MM-DD`, cannot precede `publicationDate`)
- `lastVerifiedDate` (`YYYY-MM-DD`)

Verified portals cited in the bundled catalog:

| Authority / Channel | Jurisdiction | Official Source |
|---|---|---|
| ePrisons India / NPIP | `IN-UNION` | https://eprisons.nic.in |
| NPIP e-Mulakat Visit Registration | `IN-UNION` | https://eprisons.nic.in/NPIP/public/MyVisitRegistration.aspx |
| Ministry of Home Affairs (Prison Reforms) | `IN-UNION` | https://www.mha.gov.in |
| National Legal Services Authority (NALSA) | `IN-UNION` | https://nalsa.gov.in/ |
| Delhi Prisons Department | `IN-DL` | https://tiharprisons.delhi.gov.in/ |
| Delhi SLSA (DSLSA) | `IN-DL` | https://dslsa.org |
| Maharashtra Prisons & Correctional Services | `IN-MH` | https://mahaprisons.gov.in/ |
| Maharashtra SLSA | `IN-MH` | https://legalservices.maharashtra.gov.in |
| Tamil Nadu Prison & Correctional Services | `IN-TN` | https://prisons.tn.gov.in |
| West Bengal Correctional Administration | `IN-WB` | https://wbcorrectionalservices.gov.in |
| Karnataka SLSA (KSLSA) | `IN-KA` | https://kslsa.kar.nic.in |
| CPGRAMS (Public Grievances) | `IN-UNION` | https://pgportal.gov.in |
| RTI Online (Information Requests) | `IN-UNION` | https://rtionline.gov.in |
| National Human Rights Commission (NHRC) | `IN-UNION` | https://nhrc.nic.in |

Records derived from existing repository directories retain their honest `lastVerifiedDate` values (for example, `2026-03-01` / `2026-03-05` / `2026-02-28` from `src/data/legalAidDirectoryData.js`) so stale-data warnings fire transparently until re-verified.

## Privacy & Non-Disclosure Policy

The catalog validation pipeline (`validateRecord` + `sanitizePublicRecord` in `src/features/prisonLegalAid/engine.js`) rejects and strips disallowed personal/confidential fields including prisoner names, inmate IDs, barrack/cell/ward locations, case/FIR/CNR numbers, Aadhaar/PAN, dates of birth, personal phone/email, medical records, and visitor ID numbers.

Never add live individual prisoner details, unverified phone numbers, guessed clinic timings, or unconfirmed suspension orders.

## Editorial Review & Conflict Flagging

Records with jurisdiction-dependent ambiguity or competing official workflows carry a `conflictFlag`:

```js
conflictFlag: {
  status: 'needs-human-review',
  reason: 'Concise explanation of the conflict or jurisdictional difference.',
  competingSources: ['https://...'],
}
```

Examples flagged in the current catalog:
1. Central `e-Mulakat` workflow vs. state-specific ID/slot rules.
2. Model Prison Manual 2016 / 2023 Model Act vs. state-adopted jail manuals (Seventh Schedule State subject).
3. `CPGRAMS` grievance routing vs. `RTI Online` formal information requests.

Reviewers must verify both sources, update the record summary with exact state/effective dates, and remove or resolve `conflictFlag` only after human editorial sign-off.

## Maintenance & Source Update Procedure

1. **Review cadence**: Re-verify records at least every **90 days** (`STALE_AFTER_DAYS = 90`). Records exceeding 90 days since `lastVerifiedDate` automatically show stale badges and warning banners.
2. **Updating an existing source**:
   - Confirm the rule, URL, and effective date on the authoritative `.gov.in` / `.nic.in` / official SLSA portal.
   - Update `publicationDate`, `effectiveDate`, and `lastVerifiedDate` in `src/features/prisonLegalAid/catalog.js`.
   - If a local facility schedule or direct unit phone is not published on an authoritative portal, keep `availabilityStatus: 'unavailable'` or `'verify-at-source'`.
3. **Adding amended visitor rules, temporary suspensions, or jurisdiction transfers**:
   - Add verified entries to `OFFICIAL_AMENDMENTS` with `amendmentType: 'temporary-suspension'` (or `'rule-amendment'`), `jurisdiction`, `effectiveDate`, optional `expiresOn`, `supersededBy`, and `sourceUrl`.
   - Add verified facility jurisdiction transfers to `OFFICIAL_FACILITIES` with `jurisdictionHistory` entries specifying `effectiveDate`, `toJurisdiction`, `toAuthority`, `reason`, and `sourceUrl`.
4. **Verification before merge**:
   - `npx vitest run src/features/prisonLegalAid`
   - `npx vitest run src/learn/LearnRoutes.test.jsx`
   - `npx eslint src/features/prisonLegalAid src/learn/routes/prison-legal-aid-navigator.js`
   - `npx eslint -c eslint.security.config.js --max-warnings 0 src/features/prisonLegalAid src/learn/routes/prison-legal-aid-navigator.js`
