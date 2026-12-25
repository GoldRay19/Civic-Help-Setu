# Public Childcare Service Quality, Capacity and Inspection Record Explorer (`#4900`)

## 1. Objective & Entry Points

Delivers a provenance-aware explorer for comparing publicly supported childcare facilities (Palna Anganwadi-cum-Crèche, Palna Standalone Crèche, Workplace Maternity Benefit Sec. 11A Crèche, BOCW Construction Worksite Crèche, State/Municipal Day-Care Crèche) using verified facility metadata, legally-published inspection summaries, moderated community feedback, and official authority complaint pathways.

- **Feature module**: `src/features/4900-public-childcare-explorer/`
  - `publicChildcareExplorerModel.js` — schemas and validators (`validateAuthorityRecord`, `validateChildcareFacilityRecord`, `validateInspectionSummaryRecord`, `validateCommunityFeedbackRecord`), official `.gov.in`/`.nic.in` HTTPS provenance checker (`isOfficialChildcareUrl`), exact-boundary freshness evaluator (`evaluateSourceStatus`), inspection/notice ingestion & supersession engine (`ingestOfficialInspectionOrNotice`), strict public projections (`projectPublicFacilityProfile`, `projectPublicInspectionRecord`, `projectPublicCommunityFeedback`), child-privacy & PII scanner (`scanChildPrivacyAndSensitiveInput`), `< 5` small-cell aggregate summary (`buildFeedbackAndCorrectionSummary`), explorer filter/comparison snapshot builder (`buildChildcareExplorerSnapshot`), printable concern packet builder (`buildPrintableChildcareConcernPacket`), and auditable correction ledger (`buildAuditableCorrectionLedger`).
  - `__fixtures__/publicChildcareFixtures.js` — curated official authorities, facility profiles (`ageRange`, `capacity`, `operatingAuthority`, `accessibility`, `serviceScope`), legally-published inspection summaries & compliance notices (including superseded clearance chains, unpublished/missing inspection summaries, stale portals, broken PDF links, and conflicting departmental capacity figures), and moderated community feedback fixtures.
  - `publicChildcareExplorerLocales.js` — multilingual UI labels (`en`, `hi`, `bn`, `ta`) and childcare oversight terminology glossary.
  - `publicChildcareExplorerStorage.js` — memory-only by default; explicit consent-gated browser persistence (`chs_public_childcare_explorer_v1`) via `safeStorageWrite` (`src/services/sensitiveStorageGuardService.js`) plus sanitized JSON draft export/import with automatic checklist reset on facility revision changes.
  - `PublicChildcareExplorer.jsx` + `PublicChildcareExplorer.css` — WAI-ARIA keyboard-navigable explorer (`ArrowLeft`, `ArrowRight`, `Home`, `End`), jurisdiction & accessibility filters, side-by-side comparison matrix (up to 3 facilities), separated official vs. community feedback views, responsible authority pathway & printable concern packet, and safe correction/feedback form.
- **Page & Routes**:
  - `src/pages/PublicChildcareExplorerPage.jsx`
  - `/public-childcare-explorer`, `/childcare-facility-explorer`, `/services/public-childcare-explorer` (registered in `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, and `src/utils/diagnostics.js`).
- **Moderation Queue & Serverless API**:
  - `/api/public-childcare-reports` (`api/_lib/handlers/public-childcare-reports.js`, registered in `api/[...path].js`)
  - Admin moderation console queue: `src/components/admin/PublicChildcareReviewQueue.jsx` rendered in `src/pages/Admin.jsx`.

## 2. Child Privacy & Source-Separation Invariants

- **Zero child-level data**: Neither the UI, local storage, JSON exports, nor API endpoints collect, store, accept, or display children's names, photos/videos, dates of birth, immunization cards, or individual child attendance registers. `scanChildPrivacyAndSensitiveInput` rejects these patterns and forbidden keys fail-closed across client, storage, intake `POST`, and moderator `PATCH` notes.
- **Official vs. user-submitted separation**: Official `.gov.in` / `.nic.in` inspection summaries and compliance notices (`data-origin="official_record"`) are strictly separated from user-submitted, human-moderated community feedback (`data-origin="user_submitted"`). Community submissions default to `pending_review` (`moderated: false`) and never auto-modify official facility or inspection records. Public aggregate counts `< 5` are suppressed.
- **Service scope boundary**: Explicitly distinguishes day-care / crèche services from formal school admissions (RTE / Balvatika) and residential Child-Care Institutions (CCIs under the Juvenile Justice Act, 2015), and never guesses admission vacancies or overrides conflicting departmental counts.

## 3. Verification Commands

```bash
npx vitest run \
  src/features/4900-public-childcare-explorer/publicChildcareExplorerModel.test.js \
  src/features/4900-public-childcare-explorer/publicChildcareExplorerStorage.test.js \
  src/features/4900-public-childcare-explorer/PublicChildcareExplorer.test.jsx \
  src/pages/PublicChildcareExplorerPage.test.jsx \
  src/components/admin/PublicChildcareReviewQueue.test.jsx \
  api/_lib/handlers/public-childcare-reports.test.js
npx eslint -c eslint.security.config.js --max-warnings 0 \
  src/features/4900-public-childcare-explorer/publicChildcareExplorerModel.js \
  src/features/4900-public-childcare-explorer/__fixtures__/publicChildcareFixtures.js \
  src/features/4900-public-childcare-explorer/publicChildcareExplorerLocales.js \
  src/features/4900-public-childcare-explorer/publicChildcareExplorerStorage.js \
  src/features/4900-public-childcare-explorer/PublicChildcareExplorer.jsx \
  src/pages/PublicChildcareExplorerPage.jsx \
  src/components/admin/PublicChildcareReviewQueue.jsx \
  src/App.jsx src/components/Navbar.jsx src/components/RouteMetadata.jsx \
  src/pages/Admin.jsx src/pages/Services.jsx \
  src/services/sensitiveStorageGuardService.js src/utils/diagnostics.js
npm run contracts:check
npm run build
```

## 4. Manual Fallback

If offline or if `/api/public-childcare-reports` is unavailable, families can still filter and compare all embedded facility profiles, inspect verified `.gov.in` / `.nic.in` inspection summaries and source dates, use the caregiver visit checklist, export sanitized JSON drafts, and print/download privacy-safe concern packets routing directly to the responsible CDPO / DPO / Labour / Municipal authority, State WCD / SCPCR, NCPCR (`https://ncpcr.gov.in/`), CPGRAMS (`https://pgportal.gov.in/`), or Childline `1098`.
