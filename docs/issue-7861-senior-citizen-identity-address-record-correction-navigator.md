# Senior Citizen Identity and Address Record Correction Navigator

Issue: #7861

Route: `/nsoc26-guides/senior-citizen-identity-address-record-correction-navigator` (auto-discovered via `NSOC26GuideCatalogue` — no edits to `src/App.jsx`, `src/components/Navbar.jsx`, or `src/data/services.js` required).

## Scope

A plain-language, mobile-responsive, keyboard-accessible preparation guide for older residents seeking corrections to identity or address records across public services:

- **Step-by-step navigator** across 9 services (Aadhaar, Voter ID / Form 8, PAN Card, Passport, Driving Licence, Ration Card / PDS, Pension / PPO, Bank KYC, and State/UT Senior Citizen Identity Card).
- **Authority & jurisdiction matrix** clearly separating National authorities, State/UT departments, and Local/Disbursing authorities.
- **Printable preparation list** with interactive step tracking, progress bar, `@media print` layout, plain-text `.txt` download, copy-to-clipboard, and session-only state.
- **Text-size controls** (`Standard`, `Large`, `Extra large`), high-contrast accessible styles, `44px` minimum touch targets, `prefers-reduced-motion`, and roving-tabindex keyboard tab navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`).
- **Privacy & safety guardrails**: does not ask for name, age, Aadhaar, PAN, PPO, bank account, OTP, or phone numbers; scans personal reminder notes and blocks printing/downloading if possible sensitive identifiers are detected.
- **Freshness & unavailable-data handling**: evaluates each source dynamically (`verified`, `jurisdiction-specific`, `outdated` when > 180 days, `unavailable`, or `invalid-url` with unsafe links withheld). State/UT-specific portal URLs, fees, and timelines that cannot be verified uniformly are explicitly marked unavailable/state-dependent without inventing details.

## Authoritative Sources

| Service | Authority | Jurisdiction | Official URL | Last Verified |
| --- | --- | --- | --- | --- |
| Aadhaar Card | UIDAI | National | https://myaadhaar.uidai.gov.in/ | 2026-12-30 |
| Voter ID (Form 8) | Election Commission of India / ERO | National portal · Constituency ERO | https://voters.eci.gov.in/ | 2026-12-30 |
| PAN Card | Income Tax Dept via Protean / UTIITSL | National | https://www.incometax.gov.in/ | 2026-12-30 |
| Passport | MEA (Passport Seva / PSK / POPSK) | National · Regional Passport Office | https://www.passportindia.gov.in/ | 2026-12-30 |
| Driving Licence | MoRTH Sarathi & State Transport Dept / RTO | State / UT-specific | https://sarathi.parivahan.gov.in/ | 2026-12-30 |
| Ration Card / PDS | State / UT Food & Civil Supplies Dept (via NFSA) | State / UT-specific | https://nfsa.gov.in/ | 2026-12-30 (directory only; State portals vary) |
| Pension Record (PPO / Address) | Disbursing Authority (Bank/CPPC/Post Office) or HOO/PAO | Scheme & disbursing-authority specific | https://pensionersportal.gov.in/ | 2026-12-30 |
| Bank Account KYC | Bank / Post Office (RBI KYC Directions) | National rules · Branch execution | https://www.rbi.org.in/ | 2026-12-30 |
| State/UT Senior Citizen Card | State/UT Social Welfare Dept | State / UT-specific | https://www.socialjustice.gov.in/ | Unavailable (no universal card; confirm locally) |

Support channels: Elderline `14567` (https://dosje.gov.in/, verified 2026-12-30), UIDAI `1947` (https://uidai.gov.in/, verified 2026-12-30), CPENGRAMS (https://pgportal.gov.in/pension, verified 2026-12-30), and National Government Services Portal (https://services.india.gov.in/, repo reference 2026-03-01 — flagged as outdated past 180 days).

## Files Added

- `src/data/nsoc26-guides/senior-citizen-identity-address-record-correction-navigator.js`
- `src/components/nsoc26-guides/seniorCitizenRecordCorrectionHelpers.js`
- `src/components/nsoc26-guides/SeniorCitizenIdentityAddressNavigator.jsx`
- `src/components/nsoc26-guides/senior-citizen-identity-address-record-correction-navigator.css`
- `tests/senior-citizen-identity-address-navigator.test.jsx`
- `docs/issue-7861-senior-citizen-identity-address-record-correction-navigator.md`

## Testing

Covered in `tests/senior-citizen-identity-address-navigator.test.jsx` (Vitest + React Testing Library, `jsdom`):
- Catalogue route integration (`/nsoc26-guides/senior-citizen-identity-address-record-correction-navigator`)
- Core filtering, selection, checklist progress, and text-size adjustment flows
- Keyboard-only tablist navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`)
- Authority table, jurisdiction labels, official links, and unavailable State/UT card handling
- Sensitive-data detection and blocking in notes
- Source freshness evaluation (`verified`, `jurisdiction-specific`, `outdated`, `unavailable`, `invalid-url`)
- Failure states (`window.print()`, clipboard write rejection, download error, empty printable list)
