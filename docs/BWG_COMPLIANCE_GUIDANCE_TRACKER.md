# Municipal Bulk Waste Generator Compliance Guidance & Notice Tracker (#6111)

Routes: `/bwg-compliance-tracker` and `/services/bwg-compliance-tracker`  
Discoverability link: inside **Solid Waste & NGT Audit Workspace** (`/solid-waste-workspace` / `/bulk-waste-audit`)

## Purpose & Platform Boundary
Civic Help Setu is an independent civic-information platform. This module helps residents, housing societies, and establishments understand published bulk-waste generator (BWG) obligations, official notices, collection arrangements, and objection/clarification steps.

It does **not**:
- represent any government authority or municipal corporation;
- submit applications, replies, or objections on behalf of users;
- make legal or eligibility determinations;
- fabricate live status, deadlines, fees, approvals, or contacts.

## Modules
- **Data Model, Copy, Glossary & Seed Records**: `src/data/bwgComplianceData.js`
- **Validation, Provenance, Conflict, Permission & Storage Service**: `src/services/bwgComplianceService.js`
- **Accessible Feature Page & Responsive CSS**: `src/pages/BwgComplianceGuidancePage.jsx`, `src/pages/BwgComplianceGuidancePage.css`
- **Unit & Integration Tests**: `src/services/bwgComplianceService.test.js`, `src/pages/BwgComplianceGuidancePage.test.jsx`
- **No new npm dependencies added**; reuses `safeContent.js`, `correctionBannerService.js` (`isOfficialSource`), `accessControl.js`, and `sensitiveStorageGuardService.js` (`safeStorageWrite`).

## Jurisdiction Separation & Source-Provenance Rules
Records are strictly separated across five tiers:
1. `national` — Central ministries & statutory baselines (e.g., MoHUA, SWM Rules 2016)
2. `state` — State/UT Urban Development Departments & SPCBs/PCCs
3. `district` — District administration & monitoring committees
4. `municipal` — ULB bye-laws, notices, tariffs, and collection schedules
5. `agency` — Technical/processing agency guidance (e.g., CPCB)

Every public record models:
- `issuingAuthority`, `jurisdictionLevel`, `jurisdictionLabel`
- `sourceUrl`, `sourceName`
- `publicationDate`, `effectiveDate`, `lastVerifiedAt`
- `verificationStatus` (`verified`, `unverified`, `unavailable`, `incomplete`, `stale`, `superseded`, `conflicting`)
- `guidanceKind` (`verified_source` vs `general_guidance`)
- `version`, `supersededBy`, `amendmentHistory`, `reviewerNotes`, `changeHistory`

### Automatic Flags
- **Stale**: `lastVerifiedAt` older than 90 days (`aging` is 31–90 days).
- **Superseded**: preserved historical version linked to its replacement via `supersededBy`.
- **Conflicting**: multiple active records sharing jurisdiction + `topicKey` + `recordType` with disagreeing text.
- **Duplicate**: matching normalized `sourceUrl` + `recordType` + `effectiveDate`, or matching `issuingAuthority` + `jurisdictionLevel` + `title` (excluding explicit superseded pairs).
- **Incomplete / Unavailable**: missing official `.gov.in`/`.nic.in` source URL, effective date, or verification date; unknown local collection fields stay `null`.

## Privacy, Storage & Permission Governance
- **Storage key**: `chs_bwg_compliance_tracker_v1` registered in `STORAGE_INVENTORY_ALLOWLIST` (`consentRequired: true`, `OFFLINE_DRAFT`).
- **Zero-PII Guard**: `hasForbiddenBwgPII` and `redactBwgPII` block/redact Aadhaar, PAN, Indian phone numbers, emails, 9–18 digit bank/account numbers, JWT tokens, and secret keywords (`otp`, `password`, `passcode`, `biometric`, `fingerprint`, `cvv`, `pin code`).
- **User-Entered Separation**: Every tracked notice and chronology entry is stamped `origin: 'user_entered'` and `isOfficialStatus: false`, with the visible label **"User-entered note — not official case status"**.
- **Permissions**: Public record creation, amendment, and review require `bwgCompliance.review` (`roles: ['admin']`) via `requirePermission` in `src/services/accessControl.js`. Audit inspection is declared as `bwgCompliance.audit`.

## Adding or Updating Verified Sources
1. Only mark a record `verificationStatus: 'verified'` if `sourceUrl` is an `https://` link on a `.gov.in` or `.nic.in` domain and `lastVerifiedAt` is a valid non-future `YYYY-MM-DD` date.
2. Never overwrite historical versions in place: supersede the older record (`supersededBy`) and append to `amendmentHistory` and `changeHistory`.
3. Leave unknown local fees, pickup slots, vendor contacts, and deadlines as `null` / `unavailable`.
4. Never commit real citizen names, notice PDFs, phone numbers, IDs, or credentials in fixtures or docs.

## Multilingual Readiness
UI text is centralized in `BWG_COPY_EN` and accepted via the page's `copy` prop so translated locale dictionaries can be supplied without changing component logic.

## Verification Commands
```bash
npx vitest run src/services/bwgComplianceService.test.js src/pages/BwgComplianceGuidancePage.test.jsx src/pages/SolidWasteAuditWorkspace.test.jsx src/utils/diagnostics.test.js src/services/accessControl.test.js src/services/sensitiveStorageGuardService.test.js
npm run lint
npm run build
```
