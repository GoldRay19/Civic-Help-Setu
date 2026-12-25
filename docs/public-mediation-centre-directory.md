# Public Community Mediation Centre Directory and Dispute Suitability Triage Guide (#4905)

## 1. Existing Codebase Audit & Scope Boundaries
Before implementing this feature, the existing repository was audited:
- `src/pages/CommunityMediationArenaPage.jsx` (`#3560`) is an untimed fictional mediation practice simulation inside `/learn/community-mediation-arena`.
- `src/pages/LegalServicesAuthorityPage.jsx` (`#3810`) covers Section 12 free-legal-aid eligibility and DLSA/SLSA/TLSC office case tracking, without a dedicated mediation centre directory, accepted matter/referral/accessibility matrix, safety-first triage exclusions, or Mediation Act 2023 consent/confidentiality guides.
- `src/pages/CooperativeHousingWorkspace.jsx` (`#4350`), `src/pages/TenantDepositDisputePage.jsx` (`#3807`), and `src/pages/ReraDisputeWorkspace.jsx` address domain-specific statutory filings rather than public ADR/mediation discovery and suitability screening.

**Conclusion:** Issue `#4905` introduces a dedicated verified directory and strictly non-binding dispute suitability triage workspace at `/mediation-directory` (with aliases `/mediation-suitability` and `/community-mediation-directory`).

## 2. Core Principles & Non-Negotiable Safeguards
1. **Verified Directory & Official Source Provenance**
   - Catalogues official court-connected mediation centres (MCPC / High Court / District Court Section 89 CPC centres), Legal Services Authorities (NALSA, SLSA, DLSA ADR centres, TLSC, Permanent Lok Adalats), statutory mediation cells (Consumer Protection Act 2019 Section 74 mediation cells, Commercial Courts Act Section 12A PIMS desks), and community mediation programmes (Mediation Act 2023 Section 43).
   - Strictly separates `OFFICIAL_RECORD` entries from `UNVERIFIED_SUBMISSION` / community-suggested entries.
   - Displays `authority`, `authorityLevel`, `jurisdiction`, `publishedScope`, `acceptedMatters`, `referralRoutes`, `accessibilityFeatures`, `appointmentRequirements`, `officialSourceUrl`, `issueDate`, `lastCheckedAt`, and `reviewStatus`.
2. **Safety-First Exclusions & Urgent Escalation**
   - Safety screening runs **before** any routine mediation guidance.
   - Any trigger involving immediate physical danger, domestic violence or coercive control, child safety risk, stalking/criminal intimidation, serious non-compoundable offences, severe incapacity/coercion, or urgent interim restraint/limitation emergencies **halts routine mediation routing** (`routeToRoutineMediation: false`) and immediately presents urgent helplines (`112`, `181`, `1098`, `15100`, `1930`, Protection Officer / Duty Counsel).
3. **Informational Only — Provider Determines Suitability**
   - Triage is strictly informational and never decides legal rights, liability, custody, compensation, or binding eligibility.
   - Every triage output explicitly states that final suitability and intake acceptance are determined exclusively by the competent service provider (mediation centre, DLSA/SLSA, or referring court).
4. **Preparation Checklists & Consent Explanations**
   - Plain-language pre-session checklists (documents, issues, practical goals, accessibility accommodations, limitation-period awareness).
   - Clear informed consent and confidentiality explanations: voluntary participation, right to pause or withdraw, mediator neutrality, without-prejudice confidentiality, and non-binding nature until a written settlement agreement is signed.
5. **Freshness Tracking & Institution Corrections**
   - Volatility-based review intervals (`high_volatility`: 30 days, `medium_volatility`: 90 days, `low_volatility`: 180 days), conflict flags, and missing-field detection.
   - Registration-free, rate-limited, PII-blocked public submission of institution corrections and new centre leads (`awaiting_verification`).
   - Role-gated reviewer/admin moderation queue (`mediationDirectory.review`, `mediationDirectory.audit`) blocking approval of unresolved conflicts or incomplete records, appeal support, and immutable hash-chained audit logs.

## 3. Architecture & File Map
- **Data & Fixtures:** `src/data/mediationDirectoryData.js`, `src/data/__fixtures__/mediationDirectoryFixtures.js`
- **Isomorphic Domain Engine & Consent Storage:** `src/services/mediationDirectoryService.js`, `src/services/mediationDirectoryStorage.js` (`chs_mediation_directory_v1` in `sensitiveStorageGuardService.js`)
- **Backend Store & API Handler:** `api/_lib/mediationDirectoryStore.js`, `api/_lib/handlers/mediation-directory.js`, `api/[...path].js`
- **Workspace UI:** `src/pages/MediationDirectoryWorkspace.jsx`, `src/pages/MediationDirectoryWorkspace.css`
- **Routes, Navigation, Metadata, Locales & RBAC:** `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, `src/utils/diagnostics.js`, `src/services/accessControl.js`, `src/locales/{en,hi,bn,ta}.json`

## 4. Safe Schema Migration & Rollback
- Client storage (`chs-mediation-directory/v1`) non-destructively migrates `v0` drafts via `migrateMediationDirectoryState` and supports clean downgrade via `rollbackMediationDirectoryState`.
- Firestore collections (`mediationCentres`, `mediationSources`, `mediationCorrections`, `mediationDrafts`, `mediationAudit`) fail closed (`503 storage_unavailable`) in deployed environments if Firestore Admin SDK is unconfigured.

## 5. Verification Commands
```bash
npx vitest run src/services/mediationDirectoryService.test.js src/services/mediationDirectoryStorage.test.js src/pages/MediationDirectoryWorkspace.test.jsx api/_lib/mediationDirectoryStore.test.js tests/mediation-directory-api.test.js tests/mediation-directory-regression.test.jsx
npx eslint src/data/mediationDirectoryData.js src/data/__fixtures__/mediationDirectoryFixtures.js src/services/mediationDirectoryService.js src/services/mediationDirectoryStorage.js src/pages/MediationDirectoryWorkspace.jsx api/_lib/mediationDirectoryStore.js api/_lib/handlers/mediation-directory.js
npm run lint:security
npm run contracts:check
npm run build
```
