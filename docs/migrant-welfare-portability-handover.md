# Migrant Worker Welfare Entitlement Portability and Interstate Case Handover (#3779, #3799)

A state-to-state relocation workflow helping migrant workers compare origin-state, destination-state, and central welfare entitlements across ration, social security, and worker welfare boards, track address/registration/identity updates, prepare multilingual document checklists and printable case summaries, and manage pending interstate applications and grievances.

## Routes & Key Files

- **Routes**: `/migrant-welfare-portability`, `/interstate-welfare-handover`, `/migrant-case-handover` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Data, Official Portals, Rules, Checklists, Fixtures & Translations**: `src/data/migrantWelfarePortabilityData.js`
- **Portability & Handover Domain Service**: `src/services/migrantWelfarePortabilityService.js`
- **Consent-Gated Offline Local Storage**: `src/services/migrantWelfarePortabilityStorage.js` (allowlisted as `chs_migrant_welfare_portability_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Locale Keys**: `migrantWelfarePortability` in `src/locales/en.json`, `src/locales/hi.json`, `src/locales/bn.json`, `src/locales/ta.json`
- **Accessible Mobile & Print UI**: `src/pages/MigrantWelfarePortabilityPage.jsx`, `src/pages/MigrantWelfarePortabilityPage.css`
- **Tests**:
  - `src/services/migrantWelfarePortabilityService.test.js`
  - `src/services/migrantWelfarePortabilityStorage.test.js`
  - `src/pages/MigrantWelfarePortabilityPage.test.jsx`
  - `api/_lib/handlers/migrant-portability-source-reviews.test.js`
- **Source review intake and admin queue**: `api/_lib/handlers/migrant-portability-source-reviews.js`, `src/components/admin/MigrantPortabilitySourceReviewQueue.jsx`, mounted in `src/pages/Admin.jsx`

## Scope & Acceptance Guardrails

1. **Separate Modeling of Central, Origin-State, and Destination-State Entitlements**
   - `compareStatePortability()` separates `CENTRAL`, `ORIGIN_STATE`, and `DESTINATION_STATE` rules for `ration`, `social_security`, and `worker_board`.
   - Every rule exposes `sourceName`, validated official `.gov.in` / `.nic.in` / statutory `sourceUrl`, `lastVerifiedAt`, `caveats`, `requiresReRegistration`, and `reRegistrationExplanation`.
   - Optional origin and destination district names are context only. The comparison result includes `authorityScope` entries for central, origin-state, destination-state, and district levels; district authority routes remain explicitly unverified until supported by dated sources.
2. **No Implied Automatic State-Board Transfer**
   - Explicitly explains where fresh re-registration is mandatory (e.g., State BOCW Welfare Boards, permanent destination ration card shift) versus nationwide portability with address/branch updates (e.g., ONORC foodgrain lifting, e-Shram UAN, EPFO UAN, ESIC IP, PM-JAY).
3. **Human Verification Flags for Unknown, Conflicting, Missing, or Expired Sources**
   - `evaluatePortabilityRule()` flags any rule with a `lastVerifiedAt` date older than `STALE_VERIFICATION_DAYS` (90 days), `CONFLICTING` status, `UNKNOWN` status, or missing official source/caveats (`requiresHumanVerification: true`).
   - Missing or unmapped origin/destination states trigger explicit `missingDataWarnings` rather than fabricated rules.
4. **Address, Registration & Identity Update Checklist + Multilingual Documents & Print**
   - Grouped checklists (`address`, `registration`, `identity`), localized document checklists (`en`, `hi`, `bn`, `ta`), `@media print` styling, and Markdown/JSON case summary downloads.
5. **Interstate Case Handover Tracker & Credential Guardrails**
   - Tracks pending applications and grievances with masked reference IDs and origin/destination offices.
   - `safeOfficialPortalUrl()` links only to official government portals; `validateNoCredentialsOrSensitivePII()` rejects Aadhaar numbers, bank account numbers, IFSC codes, UPI IDs, PAN, OTPs, and passwords.
6. **Offline-Ready & Accessible Mobile UI**
   - Operates offline from bundled verified snapshots, supports consent-gated local persistence, low-bandwidth mode, plain-language mode, keyboard-navigable tabs, and mobile single-column responsive layout.
7. **Source Corrections and Human Review**
   - Users create local drafts for stale sources, broken links, conflicting rules, missing metadata, or other source concerns. Draft creation is local and never sends data. Each draft has a separate explicit submit action.
   - The intake accepts only an allowlisted rule ID, issue type, selected state/district context, optional official URL, and short note. It rejects unexpected fields and sensitive personal or credential data, rate-limits submissions, deduplicates identical submissions, and stores no submitter identity.
   - Submitted items enter the Firestore `migrantPortabilitySourceReviews` queue. Only authenticated administrators can list or decide them. Decisions are audit-recorded (`verified`, `needs-correction`, `unresolved`, `dismissed`, or `retired`) and do not directly change published rule data; a maintainer must verify an official source and update the versioned data separately.
   - Queue records expire after 90 days through the Firestore TTL field override on `expiresAt`. Local draft storage remains opt-in and can be cleared or purged by withdrawing consent. A submitted report is sent to Civic Help Setu moderators only, never to an authority.
8. **District Context Does Not Invent District Routes**
   - Origin and destination district labels are saved only as optional context. They do not select a district office or imply a district-level portability rule. Changing a state clears its district; swapping states also swaps the associated district context.
