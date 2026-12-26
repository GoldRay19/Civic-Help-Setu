# Public University Degree Certificate Dispatch and Duplicate Issuance Escalation Tracker (`#5503`)

## Existing Route and Conflict-Free Scope

Issue `#5503` builds directly on the existing tracker integrated at `/degree-certificate-tracker` and `/services/degree-certificate-tracker` (`src/pages/DegreeCertificateTrackerPage.jsx`, originally added under `#5483`). No duplicate routes, navigation entries, or shared catalogue files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/data/services.js`) are modified, preventing merge conflicts.

## Implemented Capabilities

- **Structured Case Tracking (`trackerModel.js`, `DegreeCertificateTracker.jsx`)**: Records examination year, programme, result publication date, application reference and date, official fee receipt reference, dispatch/collection mode and status, affiliated-college forwarding details, and dated communication history.
- **Document Distinctions (`universityPolicies.js`, Document Guide tab)**: Explains the purpose, issuer, prerequisites, common use, original-degree equivalence, and common confusions across **Provisional Certificate**, **Degree Certificate (Original)**, **Official Academic Transcript**, and **Duplicate Degree Certificate**, with quick path selection.
- **Separate, Versioned University Policies (`universityPolicies.js`)**: Maintains independent versioned policy records (`sppu`, `university_of_mumbai`, `delhi_university`, `anna_university`, `bhu`, plus `generic_public_university`) with `policyVersion`, `effectiveDate`, `lastReviewedDate`, `policyHistory`, per-path rules, dispatch-mode compatibility checks, and `evaluatePolicyFreshness()`. Switching universities resets policy-dependent proof confirmations and incompatible dispatch modes so rules never silently bleed across institutions.
- **Registrar, Examination Branch & Official Grievance Links**: Links to official examination branch portals, Registrar/SGRC/Ombudsperson portals, UGC e-Samadhaan (`https://samadhaan.ugc.ac.in/`), and CPGRAMS (`https://pgportal.gov.in/` for central universities), clearly labeling portal-homepage links that require checking current circulars directly.
- **Non-Guarantee, Payment Safety & Zero-Credential Guarantees**:
  - Never promises or guarantees issuance, verification, or postal dispatch timelines.
  - Flags and blocks unofficial payment instructions (`upi://pay`, personal UPI handles, bidirectional WhatsApp/Telegram payment requests, agent/middleman/tatkal/cash-to-clerk claims).
  - Identifies missing application, fee, college-forwarding, tracking, convocation-notice, or name-mismatch proofs without collecting passwords, passcodes, OTPs, PINs, Aadhaar, PAN, or bank card numbers.
  - Blocks copying, downloading, exporting, and letter preview output whenever a credential or unofficial payment instruction is detected.
- **Separate Paths**: Supports **Standard Issuance**, **Convocation Delay**, **Returned Mail**, **Duplicate Request**, **Name Mismatch / Correction**, and **Lost / Damaged Document** as explicitly distinct paths with path-specific checklists and follow-up letter outlines.
- **Printable, Accessible, Mobile-Friendly Output (`DegreeCertificateTracker.css`)**:
  - Works in both default dark mode (`:root`) and light mode (`[data-theme='light']`) with WCAG-compliant contrast.
  - Includes keyboard skip-link, `tablist`/`tab`/`tabpanel` arrow/Home/End navigation, `44px` touch targets, responsive stacked tables on narrow viewports, `<caption class="dct-sr-only">` + `<th scope="col">`, and a consolidated `@media print` follow-up packet.

## Verification

```bash
npx vitest run src/features/degreeCertificateTracker/
npx eslint src/features/degreeCertificateTracker/ src/pages/DegreeCertificateTrackerPage.jsx
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/degreeCertificateTracker/ src/pages/DegreeCertificateTrackerPage.jsx
npm run build
```
