# Tenant Deposit Dispute Evidence Ledger & Rent-Authority Route Finder (#3807)

A state-aware civic workflow for organizing tenant security-deposit evidence privately, reviewing separated Central, State, and Local tenancy rules linked to dated official sources, identifying Rent Authority / Rent Controller / Legal Aid routes, tracking application references, notices, responses, and appeals chronologically, generating printable case summaries, and flagging stale or conflicting rules for human verification.

## Routes & Key Files

- **Routes**: `/tenant-deposit-dispute`, `/deposit-dispute-ledger`, `/rent-authority-routes` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Data Model, Multilingual Copy & Edge-Case Fixtures**: `src/data/tenantDepositDisputeData.js`
- **Domain Service, Evidence Ledger, Chronology & Review Store**: `src/services/tenantDepositDisputeService.js`
- **Consent-Gated Local Storage**: `src/services/tenantDepositDisputeStorage.js` (allowlisted as `chs_tenant_deposit_dispute_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Workspace UI & Print / Low-Bandwidth Styles**: `src/pages/TenantDepositDisputePage.jsx`, `src/pages/TenantDepositDisputePage.css`
- **Tests**:
  - `src/services/tenantDepositDisputeService.test.js`
  - `src/services/tenantDepositDisputeStorage.test.js`
  - `src/pages/TenantDepositDisputePage.test.jsx`

## Architecture & Authoritative Guardrails

1. **Three-Tier Rule Separation (`CENTRAL`, `STATE`, `LOCAL`)**
   - `buildLayeredDisputePlan()` strictly separates Central rules (`RULE_SCOPE_TIER.CENTRAL`, including the advisory *Model Tenancy Act, 2021*, *Transfer of Property Act, 1882*, and *Legal Services Authorities Act, 1987* Section 12), State tenancy/rent-control statutes (`RULE_SCOPE_TIER.STATE` across Tamil Nadu, Uttar Pradesh, Maharashtra, Delhi, Karnataka, and West Bengal), and District/Local procedures (`RULE_SCOPE_TIER.LOCAL`).
   - Every rule carries `authority`, `geography`, `effectivePeriod` (`effectiveDate`, `lastVerifiedAt`, `expiresAt`, `supersededBy`, `supersedes`), and `officialSource` (`citation`, `publisher`, `url`, `linkHealth`).
2. **Dated Official-Source & Non-Inference Invariant**
   - `evaluateRuleAuthoritativeStatus()` and `projectSafeRuleView()` validate `safeHttpUrl(url)`, `effectiveDate`, `lastVerifiedAt`, `STALE_VERIFICATION_DAYS` (90 days), `EXPIRING_SOON_DAYS` (75 days), `linkHealth`, `lifecycleStatus`, and `conflictsWith`.
   - No deposit cap, eligibility criterion, refund timeline, appeal deadline, or filing fee is exposed when a rule is `STALE`, `STALE_LINK`, `CONFLICTING`, `INCOMPLETE`, `UNVERIFIED`, `CHANGED_SUPERSEDED`, `FUTURE_EFFECTIVE`, or missing for the selected State/UT. Unverified fields display `UNAVAILABLE` / `UNKNOWN` and set `humanVerificationRequired = true`.
3. **Informational Guidance vs. Official Submission / Legal Advice**
   - Persistent guardrail banners, route cards, and printable/exported summaries clearly state that Civic Help Setu provides **informational guidance only** — it does **not** submit complaints to any Rent Authority, Court, or Legal Services Authority and does **not** provide legal advice.
4. **Private Evidence Ledger, Event Chronology & Printable Case Summaries**
   - Users can record metadata-only evidence entries (category, date, possession status, non-PII reference label, and device-only private note), application references, notices, landlord responses, hearings, and appeal milestones.
   - `getChronology()` and `buildPrintableCaseSummary()` assemble a date-sorted chronology and printable / `.md` / `.json` packet, excluding device-only private notes by default unless explicitly opted in by the user.
5. **Zero-Credential Privacy, Accessibility & Human Review Queue**
   - `validateNoCredentialsOrSensitivePII()` rejects OTPs, passwords, PINs, JWT/bearer tokens, Aadhaar, PAN, Voter ID, Passport, phone numbers, emails, IFSC codes, bank account numbers, and raw base64 document blobs. There are zero file upload inputs (`input[type="file"]`).
   - Browser persistence requires explicit opt-in consent via `sensitiveStorageGuardService.js` and supports full purge on consent withdrawal.
   - Supports `en`, `hi`, `bn`, `ta`, Plain-Language Mode, keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), print CSS, and text-first Low-Bandwidth Mode with cached offline fixtures.
   - The Human Correction & Source-Verification Queue handles `CORRECTION`, `CONFLICT`, `STALE_SOURCE`, `BROKEN_LINK`, and `MISSING_RULE` reports with duplicate detection, role gating (`reviewer`, `moderator`, `archivist`, `admin`), mandatory written rationale, and immutable `auditHistory`.

## Maintainer Verification

```bash
npx vitest run src/services/tenantDepositDisputeService.test.js src/services/tenantDepositDisputeStorage.test.js src/pages/TenantDepositDisputePage.test.jsx
npx eslint src/data/tenantDepositDisputeData.js src/services/tenantDepositDisputeService.js src/services/tenantDepositDisputeStorage.js src/pages/TenantDepositDisputePage.jsx src/services/tenantDepositDisputeService.test.js src/services/tenantDepositDisputeStorage.test.js src/pages/TenantDepositDisputePage.test.jsx
npx eslint -c eslint.security.config.js --max-warnings 0 src/data/tenantDepositDisputeData.js src/services/tenantDepositDisputeService.js src/services/tenantDepositDisputeStorage.js src/pages/TenantDepositDisputePage.jsx src/services/sensitiveStorageGuardService.js src/utils/diagnostics.js src/App.jsx
npm run contracts:check
npm run build
```

## Issue #3787 — forum guide and letters

The existing ledger includes a state and arrangement-aware starting-point guide in `src/services/tenantDepositGuidance.js` and `src/components/tenantDeposit/TenantDepositRouteGuide.jsx`. Tamil Nadu, Uttar Pradesh and Maharashtra have linked state information. Other locations remain unverified. The National Legal Services Authority and National Consumer Helpline links are general support channels. Consumer jurisdiction must be confirmed. No forum or outcome is guaranteed.

Agreement details and tenancy type can be unknown. Missing details, a suspected exemption, or a licence with an incompatible statutory route require confirmation. The ledger supports receipt, clause, inspection and communication entries. Its document index and chronology appear in user-initiated exports. Letter templates are editable, remain in memory, and download only after an explicit action. They do not include ledger contents automatically.

Maintainers should recheck the linked authorities and update the checked dates when changing the guide. Verify local applicability before adding a state or district. Run `npx vitest run src/services/tenantDepositGuidance.test.js src/components/tenantDeposit/TenantDepositRouteGuide.test.jsx` alongside the regression tests above. Manually check keyboard navigation, screen-reader labels, narrow layouts, letter editing and download, and local-save consent and deletion.

## Issue #6131 — discoverability, provenance, audit history & accessibility polish

The existing workspace (`TenantDepositDisputePage`) was extended rather than duplicated to satisfy `#6131`:

- **Discoverability**: Linked in `src/pages/Services.jsx`, registered in `src/components/Navbar.jsx` (`PATH_ALIASES` and navigation list), and given page metadata in `src/components/RouteMetadata.jsx` (`/tenant-deposit-dispute`, `/deposit-dispute-ledger`, `/rent-authority-routes`).
- **Jurisdiction & Source Provenance**: Added explicit `JURISDICTION_LAYER` labels (`National`, `State`, `District`, `Municipal`, `Agency-specific`), `getJurisdictionBreakdown()`, `SOURCE_GUIDANCE_TYPE` (`Verified Official Source` vs. `General Guidance`), `version`, `officialSource.publicationDate`, `amendmentHistory` disclosures, and `VERIFICATION_STATUS.UNAVAILABLE` for unreachable sources.
- **Citizen Journey & Trust Boundaries**: Added guided step links, checklist `Required` vs. `Optional` progress bar (`getChecklistProgress()`), duplicate evidence detection (`detectDuplicateEvidenceItem()`), draft recovery and corrupted-draft warning/retry (`loadTenantWorkspaceDraftStatus()`), `redactSensitiveText()`, and explicit `User-Entered (Not Officially Confirmed)` labels across evidence, application references, chronology, and printable/Markdown summaries.
- **Review Governance & Accessibility**: Added role-gated `addReviewerNote()` with immutable `auditHistory` timelines rendered in Tab 6, milestone date-order validation, loading/retry states, multilingual strings (`en`, `hi`, `bn`, `ta`), and mobile responsive rules (`@media (max-width: 640px)`).

### Verification

```bash
npx vitest run src/services/tenantDepositDisputeService.test.js src/services/tenantDepositDisputeStorage.test.js src/services/tenantDepositGuidance.test.js src/components/tenantDeposit/TenantDepositRouteGuide.test.jsx src/pages/TenantDepositDisputePage.test.jsx
npx eslint src/data/tenantDepositDisputeData.js src/services/tenantDepositDisputeService.js src/services/tenantDepositDisputeStorage.js src/components/tenantDeposit/TenantDepositRouteGuide.jsx src/pages/TenantDepositDisputePage.jsx src/pages/Services.jsx src/components/Navbar.jsx src/components/RouteMetadata.jsx
npm run build
```
