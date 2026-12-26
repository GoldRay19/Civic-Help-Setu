# Public Weights and Measures Verification Camp Schedule and Certificate Lookup Guide (#6219)

## Overview
- **Issue**: #6219
- **Route**: `/learn/weights-and-measures-verification-guide`
- **Route Registry Entry**: `src/learn/routes/weights-and-measures-verification-guide.js` (auto-discovered by `src/learn/LearnRoutes.jsx` — zero changes to `src/App.jsx`)
- **Feature Directory**: `src/features/weightsAndMeasuresGuide/`
  - `data.js` — verified official `.gov.in` sources, state jurisdiction profiles, instrument class guidance, explicitly labelled illustrative camp schedule records with amendment/superseded/cancellation history, checklists, officer verification guidance, packaged commodity declarations, and async loader
  - `engine.js` — pure domain logic for date parsing & boundaries, staleness evaluation, schema validation, conflict/superseded detection, multi-facet filtering, gated certificate reference validation, PII screening, accusatory-language detection, print-ready checklist formatting, and local consumer observation notes
  - `WeightsAndMeasuresGuide.jsx` — responsive, keyboard-navigable, print-ready React UI
  - `styles.css` — scoped CSS (`wm-` prefix) including mobile breakpoints and `@media print` checklist styling
  - `engine.test.js` — unit tests
  - `WeightsAndMeasuresGuide.test.jsx` — integration tests
  - `WeightsAndMeasuresGuide.ssr.test.jsx` — SSR safety smoke test

## Data Provenance & Integrity Rules
1. **Verified Official Sources** (verified `2026-12-26`):
   - Department of Consumer Affairs (Legal Metrology Division): `https://consumeraffairs.gov.in`
   - National Legal Metrology Portal (eMaap): `https://emaap.gov.in`
   - Legal Metrology e-Governance Portal: `https://lm.doca.gov.in`
   - National Consumer Helpline (NCH — helpline `1915`): `https://consumerhelpline.gov.in`
   - CPGRAMS Escalation Portal: `https://pgportal.gov.in`
   - Maharashtra Vaidhmapan: `https://www.vaidhmapan.maharashtra.gov.in`
   - Maharashtra Aaple Sarkar Grievance Portal: `https://grievances.maharashtra.gov.in`
   - Delhi Weights & Measures (GNCTD): `https://weightnmeasures.delhi.gov.in`
   - Tamil Nadu Labour Department (Legal Metrology services): `https://labour.tn.gov.in`
2. **Separation of Verified Law vs. Educational Examples**:
   - Statutory principles under the Legal Metrology Act, 2009, General Rules, 2011, and Packaged Commodities Rules, 2011 carry `contentClass: 'verified-legal-requirement'`.
   - All sample camp schedule records carry `contentClass: 'educational-example'` and `isLiveOfficialRecord: false` so illustrative schedules are never presented as live official camps.
3. **No Fabricated Details**:
   - Exact rupee fee schedules, live district camp dates, officer names, phone numbers, and unverified state portal URLs are never invented. Where a state-specific portal or fee schedule is not verified locally, the UI states `published-on-portal-not-indexed` or `state-specific-unverified` and links directly to the relevant `.gov.in` authority.
4. **Gated Certificate Lookup**:
   - Certificate lookup guidance is surfaced only where an official public lookup exists (Central eMaap for Model Approval, LMPC, Importer Certificate, Nominated Director; Maharashtra Vaidhmapan / Delhi / Tamil Nadu portals where verified).
   - Format validation runs purely in-browser; Civic Help Setu never queries government databases or fabricates a "valid" status.
5. **Privacy & Data Minimization**:
   - Zero backend calls and zero `localStorage` persistence.
   - All free-text inputs screen against email, phone, Aadhaar, PAN, GSTIN, IFSC, long bank account numbers, OTP/PIN/password patterns, and personal name declarations.

## Editorial Review Responsibilities & Maintenance Expectations
- **Review Cadence**: Every `90` days (`GUIDE_METADATA.staleAfterDays`). Records with `lastVerifiedDate` older than 90 days relative to the active reference date are automatically flagged as stale in the UI.
- **Reviewer Role**: Designated Civic Help Setu Legal Metrology Content Maintainer.
- **Updating Sources**:
  1. Verify the target `.gov.in` URL is reachable and official.
  2. Update `OFFICIAL_SOURCES`, `STATE_JURISDICTIONS`, or `INSTRUMENT_CLASSES` in `src/features/weightsAndMeasuresGuide/data.js`.
  3. Update `publicationDate`, `effectiveDate`, `lastVerifiedDate`, and `editorialReviewDate` in ISO `YYYY-MM-DD` format.
  4. When updating any camp schedule entry, **do not overwrite history**: increment `revision`, append a new entry to `changeHistory[]` with `eventType` (`amended`, `superseded`, or `cancelled`), and set `supersededById` when replacing a notice.
  5. Run the automated verification suite before opening a PR.

## Verification Commands
```bash
npx vitest run src/features/weightsAndMeasuresGuide src/learn/LearnRoutes.test.jsx
npm run lint:security
npm run build
```

## Manual Verification Checklist
1. Open `/learn/weights-and-measures-verification-guide` on both narrow mobile (`375px`) and desktop (`1280px`) viewports.
2. Confirm a single `<h1>`, logical heading hierarchy, visible `:focus-visible` outlines, and keyboard-only tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`).
3. Verify every camp card shows the `Educational Example · Not Live` badge, jurisdiction, dates, official source link, and expandable source history timeline (including amended, superseded, cancelled, and stale records).
4. Test `Preview stale snapshot`, `Preview unavailable source`, and `Preview load error` controls and verify recovery buttons restore normal state.
5. Switch active jurisdiction between Maharashtra (`MH`) and Karnataka (`KA`) and confirm certificate lookup availability changes transparently.
6. Test print-ready checklist (`Print checklist`, `Copy text`, `Download .txt`).
7. Enter PII (phone, email, Aadhaar, GSTIN) into the lookup or consumer note forms and confirm validation blocks generation.
