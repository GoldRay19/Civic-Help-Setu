# District Blood Bank Licence, Component Availability and Voluntary Donation Directory (`#6442`)

- **Issue:** `#6442` — `[NSOC26][level3][feature] District Blood Bank Licence, Component Availability and Voluntary Donation Directory`
- **Route:** `/learn/district-blood-bank-licence-directory` (auto-discovered via [`src/learn/routes/district-blood-bank-licence-directory.js`](../src/learn/routes/district-blood-bank-licence-directory.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`)
- **Feature Module:** [`src/features/districtBloodBankDirectory/`](../src/features/districtBloodBankDirectory/)
- **Schema Version:** `1.0.0` (with forward migration from `0.9.0` without inventing missing URLs or dates)

## Scope & Out-of-Scope Guarantees

This directory helps citizens:
- Browse multi-state blood centre reference records with **licensed component capabilities**, **operating details**, **official contact guidance**, **official e-RaktKosh availability links**, and **Form 28-C licence verification references**.
- Identify the **correct licensing or policy authority**, **steps**, and **documents** for checking stock, verifying a licence, understanding grant/renewal rules (`Rule 122-F`, `Rule 122-G`, `Form 27-C`, `Form 28-C`, `Form 26-G`, `Schedule F Part XII-B`), voluntary donation awareness (NBTC / Dte.GHS), or reporting a listing discrepancy.
- Inspect **data freshness and source-health states** (`Fresh`, `Due soon`, `Stale`, `Unavailable`, `Conflict`, `Missing`) with visible dates and official portal URLs.
- Draft **privacy-safe incorrect-listing reports** stored strictly in the browser with automatic PII scrubbing and copyable summaries.

**Explicit out-of-scope boundaries:**
- **No live inventory integration:** Component badges represent *licensed capability*, never live stock. Citizens are directed to e-RaktKosh and direct verification with the centre.
- **No live licence verification:** The Licence Reference Helper checks string format locally, rejects inputs matching personal/sensitive PII patterns, and links to CDSCO / State Licensing Authorities (SLA) with computed freshness badges. It does **not** certify active legal licence status.
- **No application or report submission:** The Incorrect Listing form saves redacted drafts locally in `localStorage` (`civicbridge_district_blood_bank_directory_v1`) and never transmits data externally.
- **No donor medical eligibility ruling:** General NBTC/Dte.GHS criteria are informational only; final suitability is decided solely by qualified medical staff at the blood centre.

## Relation to Existing Blood Bank Pages

Existing routes remain untouched and are cross-linked where helpful:
- `/blood-bank-licence-sources` (`#4771`, `src/pages/BloodBankLicenceSourceGuidePage.jsx`) — earlier generic source guide.
- `/learn/district-blood-donation-camp-directory` (`#6337`) — camp schedule workspace.
- `/learn/government-blood-bank-donation-eligibility-information` (`#6370`) — donor eligibility checklist.

## Official Government Sources Referenced

All source URLs are validated HTTPS `.gov.in` / `.nic.in` portals:

| Publisher | Jurisdiction | Portal URL | Last Verified |
| --- | --- | --- | --- |
| e-RaktKosh / MoHFW (Directory) | All India | `https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/nearByBloodBank.cnt` | `2026-12-20` |
| e-RaktKosh / MoHFW (Stock Search) | All India | `https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/transactions/bbPublicStock.jsp` | `2026-12-20` |
| CDSCO (CLAA / DCGI) | All India | `https://cdsco.gov.in` | `2026-12-18` |
| MoHFW / NBTC (Dte.GHS) | All India | `https://www.mohfw.gov.in` | `2026-12-15` |
| NACO Guidelines Repository | All India | `https://naco.mohfw.gov.in` | `2026-12-15` |
| FDA Maharashtra (SLA) | Maharashtra | `https://fda.maharashtra.gov.in` | `2026-12-10` |
| Karnataka Drugs Control (SLA) | Karnataka | `https://drugscontrol.karnataka.gov.in` | `2026-10-15` |
| Tamil Nadu Drugs Control (SLA) | Tamil Nadu | `https://drugscontrol.tn.gov.in` | `2026-12-12` |
| Drugs Control Kerala (SLA) | Kerala | `https://dckerala.gov.in` | `2026-07-10` (stale example) |
| UP FSDA (SLA) | Uttar Pradesh | `https://fsdaup.gov.in` | `2026-05-02` (unavailable example) |
| Delhi Drugs Control (SLA) | NCT of Delhi | `https://drugscontrol.delhi.gov.in` | `2026-12-08` |

## Sample Data & Privacy Policy

- **Zero real personal information:** Every blood centre entry in `catalog.js` uses `isSyntheticSample: true`, fictional centre names (`Sample ... Demo`), synthetic licence references (`MH-DEMO-28C-0001`, `KA-SYNTH-28C-0042`, etc.), and directs citizens to e-RaktKosh for live official phone numbers rather than fabricating plausible phone numbers or emails.
- **Automatic local PII redaction (`privacy.js`):** Scrubs ABHA IDs, Aadhaar-like 12-digit numbers, PAN-like identifiers, email addresses, Indian phone numbers, UHID/MRN/patient IDs, OTP/PIN/password tokens, and patient-linked blood-group requests before saving local drafts or generating copyable summaries.
- **Three separate data layers:**
  1. `Official source` — statutory `.gov.in` / `.nic.in` links and rule references.
  2. `Derived indicator` (`isOfficialFact: false`) — freshness age and licence validity date math; readiness summaries are withheld on conflicting, unavailable, or missing-provenance records.
  3. `Local draft report` (`verifiedOfficial: false`, `submittedToGovernment: false`) — isolated in browser overlay storage and excluded from default CSV/JSON exports.
- **Safe exports:** CSV exports neutralize formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) and preserve `official_source_url`, `official_availability_url`, `last_verified_date`, and the out-of-scope `disclaimer`.

## Source-Health Precedence Rules

1. `missing_provenance` — missing official HTTPS URL, valid `lastVerifiedDate`, or jurisdiction.
2. `conflicting` — two official disclosures disagree (rendered side-by-side without guessing a winner).
3. `unavailable` — upstream endpoint marked `unavailable` / `withdrawn`.
4. `stale` — `lastVerifiedDate` > 90 days before reference date.
5. `review_due_soon` — 61–90 days old or future verification date clock skew.
6. `healthy` — verified within 60 days against an official HTTPS government portal.

## Verification Commands

```bash
npx vitest run src/features/districtBloodBankDirectory/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtBloodBankDirectory/ src/learn/routes/district-blood-bank-licence-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtBloodBankDirectory/ src/learn/routes/district-blood-bank-licence-directory.js
npm run contracts:check
npm run build
```
