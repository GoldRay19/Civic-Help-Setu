# Public Cemetery Land Record, Plot Allocation and Maintenance Grievance Evidence Navigator (#4901)

## 1. Existing Codebase Audit & Differentiation
Before implementing #4901, existing cemetery/cremation features were audited:
- `src/pages/CrematoriumDirectory.jsx` (#728) and `src/pages/PublicCrematoriumBooking.jsx` (#4784) support immediate bereavement facility discovery and booking prep.
- `src/pages/CremationBookingFeeAuditWorkspace.jsx` (#3830) audits immediate cremation/burial booking fees and receipts.

**Gap addressed by #4901:** None of the existing modules catalog municipal/cantonment/panchayat/Waqf/trust cemetery governance and underlying revenue land-record separation, separate plot-record enquiries, maintenance complaints, access concerns, and fee disputes into upload-free checklists (receipts, correspondence, reference numbers), track multi-authority handoffs and user-entered response milestones, route unknown local rules to official confirmation, or enforce explicit non-ownership/non-title boundaries alongside family and deceased-person privacy protection.

## 2. Architecture & Routes
- **Routes**: `/cemetery-navigator`, `/cemetery-land-records`, `/cemetery-grievance-guide`
- **Workspace UI**: `src/pages/CemeteryNavigatorWorkspace.jsx` (`CemeteryNavigatorWorkspace.css`)
- **Catalogue & Seed Data**: `src/data/cemeteryNavigatorData.js`, `src/data/__fixtures__/cemeteryNavigatorFixtures.js`
- **Domain Service**: `src/services/cemeteryNavigatorService.js` (pure ESM shared by browser and Node API)
- **Consent-Gated Storage**: `src/services/cemeteryNavigatorStorage.js` (`chs_cemetery_navigator_v1` in `STORAGE_INVENTORY_ALLOWLIST`)
- **API Handler & Store**: `api/_lib/handlers/cemetery-navigator.js`, `api/_lib/cemeteryNavigatorStore.js`, wired in `api/[...path].js`

## 3. Core Guarantees & Privacy Controls
1. **Likely Managing Authority & Land-Record Separation**: Distinguishes burial register & site maintenance custody (ULB Health/Burial Wing, Cantonment Board, Gram Panchayat, State Waqf Board, Registered Trust) from underlying land survey/title records (District Revenue / Tehsildar / Municipal Estate / Defence Estates).
2. **Source-Backed Steps & Review Dates**: Every process track (`plot_record_enquiry`, `maintenance_complaint`, `access_concern`, `fee_dispute`) and step links to dated official sources (`lastReviewedAt`, `reviewDueDate`, `bindingNature`, and freshness classification).
3. **Unknown Local Procedures Routed to Official Confirmation**: Unlisted jurisdictions, unknown custody types, expired sources, missing local fields, or conflicting notices deterministically trigger `officialConfirmationRequired: true` and present official confirmation channels (local inward desk, Revenue/Tehsildar, RTI Section 6(1), CPGRAMS).
4. **No Ownership Claims & No Plot Title Validation**: Surfaces a non-dismissible non-ownership/non-title boundary disclaimer in UI, API responses (`claimsOwnership: false`, `validatesPlotTitle: false`), and exports, and rejects forbidden title-validation fields.
5. **Upload-Free Checklists & Family/Deceased Privacy**: Tracks receipts, correspondence, and masked reference suffixes without requiring file uploads (`requiresFileUploads: false`). Blocks deceased-person names, `Late`/kinship markers (`s/o`, `d/o`, `w/o`), cause of death, next-of-kin details, death certificate IDs, Aadhaar, PAN, phone, email, IFSC, bank digits, and exact grave GPS coordinates from public submissions, public projections, and local storage.

## 4. Verification
Run targeted unit, storage, API, UI, and regression tests:
```bash
npx vitest run src/services/cemeteryNavigatorService.test.js src/services/cemeteryNavigatorStorage.test.js src/pages/CemeteryNavigatorWorkspace.test.jsx api/_lib/cemeteryNavigatorStore.test.js tests/cemetery-navigator-api.test.js tests/cemetery-navigator-regression.test.jsx
```
