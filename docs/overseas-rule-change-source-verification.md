# Country-Specific Overseas Indian Service Rule Change and Source Verification Engine (#3962)

A country-specific verification engine keeping overseas Indian service guidance accurate across immigration, consular, labour, study, and document-attestation rule changes while enforcing strict 3-layer rule separation, stale-content suppression, immutable historical version preservation, and mandatory human review for high-impact changes.

## Routes & Key Files

- **Routes**: `/overseas-rule-verification`, `/overseas-source-registry`, `/international-rule-changes` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Typed Models, Canonical Source Registry, Edge Fixtures & Multilingual Copy**: `src/data/overseasRuleVerificationData.js`
- **Verification, Diff, Freshness, Suppression & Review Engine**: `src/services/overseasRuleVerificationService.js`
- **Consent-Gated Local Storage & Revocable Sharing**: `src/services/overseasRuleVerificationStorage.js` (allowlisted as `chs_overseas_rule_verification_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Accessible & Printable Workspace UI**: `src/pages/OverseasRuleVerificationPage.jsx`, `src/pages/OverseasRuleVerificationPage.css`
- **Tests**:
  - Unit tests: `src/services/overseasRuleVerificationService.test.js`
  - Integration tests: `src/services/overseasRuleVerificationStorage.test.js`
  - End-to-end UI, accessibility, multilingual & offline tests: `src/pages/OverseasRuleVerificationPage.test.jsx`

## Source Governance & Three-Layer Separation

1. **Typed Runtime-Validated Models** (`validateCountryModel`, `validateLanguageModel`, `validateAuthorityModel`, `validateSourceModel`, `validateConsentModel`, `validateUserControlledDataModel`, `validateWorkflowStateModel`).
2. **Strict 3-Layer Rule Separation**:
   - **Indian Authority Rules (`INDIAN_AUTHORITY`)**: MEA Passport Seva, eMigrate/PoE, MADAD, and CPV Apostille.
   - **Destination-Country Government Rules (`DESTINATION_GOVERNMENT`)**: Foreign immigration, labour, and education ministries (`AE`, `GB`, `DE`, `SG`, `SA` edge corridor; `XX` unsupported fallback).
   - **Third-Party Provider Policies (`THIRD_PARTY_PROVIDER`)**: VFS Global and BLS International commercial intake terms, explicitly separating logistics add-ons from statutory authority rules.
3. **Freshness Monitoring & Stale-Content Suppression**:
   - `evaluateSourceVerification()` monitors `effectiveDate`, `lastCheckedAt`, `lastVerifiedAt`, `expiresAt`, `staleAfterDays` (`60` days for `HIGH` impact, `90` days default), `linkHealth`, `conflictsWith[]`, and `reviewerStatus`.
   - Any source that is `EXPIRED`, `STALE`, `STALE_LINK`/`UNREACHABLE`, `CONFLICTING`, `PENDING_HUMAN_REVIEW`, or unreviewed has `suppressed: true` and `canExposeActionableGuidance: false`, withholding actionable fee/timeline claims and directing users to the canonical `https://` official primary source.
4. **High-Impact Human Review & Immutable Version History**:
   - `OverseasRuleVerificationStore.submitRuleChangeProposal()` routes `HIGH` impact rule changes into `PENDING_HUMAN_REVIEW` without altering previously verified snapshots.
   - `reviewQueueDecision()` requires `ALLOWED_REVIEWER_ROLES` and a written rationale free of credentials/PII before appending an immutable snapshot to `versionHistory[]` and marking the superseded snapshot `SUPERSEDED`.
   - `rollbackSourceToHistoricalVersion()` never overwrites or deletes historical snapshots; it appends a new incremented version citing the superseding circular.
5. **Change Diff & Checklist Impact Mapping**:
   - `computeRuleSnapshotDiff()` classifies field deltas as `ADDED`, `REMOVED`, `MODIFIED`, or `UNCHANGED`, and `mapRuleDiffToSavedChecklist()` tags saved checklist items with prospective-effect safeguards.

## Translation Review & Provenance

- `en`, `hi`, `bn`, and `ta` carry `REVIEWED` translations preserving canonical statutory terms (`ECR`, `Apostille`, `eVisa`, `CAS`).
- `te` is explicitly flagged `LIMITED_REVIEW_PENDING` (`MACHINE_TRANSLATED_NEEDS_REVIEW`) with a user-facing review warning banner.
- Unsupported languages (`fr`) trigger `UNSUPPORTED_LANGUAGE` and fall back deterministically to reviewed English (`SOURCE_FALLBACK`).

## Privacy Behaviour & Security Controls

- **Zero Credentials & Zero ID Scans**: `validateNoCredentialsOrSensitiveData()` rejects passwords, OTPs, PINs, Aadhaar, PAN, passport/visa numbers, phone numbers, emails, IFSC codes, JWTs, and base64 document scans across forms, storage writes, exports, and review submissions.
- **Secure Defaults, Bounded Retention & Revocable Access**: Consent defaults to `NOT_GRANTED`, sharing defaults to `shareOptIn: false`, retention is bounded (`7`, `30`, `90` days) with auto-expiry on read, share grants support TTL expiry (`1`–`168`h) and per-grant revocation, and full withdrawal integrates with `purgeCitizenStorageOnConsentWithdrawal()`.
- **Public URL & Log Exclusion**: `sanitizePublicUrlParams()`, `buildPublicShareUrlQueryString()`, and `buildSafeAuditMetadata()` exclude notes, tokens, and personal identifiers. No raw console errors or telemetry requests are emitted.

## Extension Steps

1. **Add a Country Corridor**: Add a `CountryModel` to `COUNTRY_MODELS`, add `AuthorityModel` (`DESTINATION_GOVERNMENT`) and `SourceModel` entries with canonical `https://` URLs and `versionHistory[]` to `AUTHORITY_MODELS` / `SOURCE_REGISTRY`, and map rule cards under `DESTINATION_GOVERNMENT` in `OVERSEAS_RULE_ITEMS`.
2. **Add a Language**: Add a `LanguageModel` to `LANGUAGE_MODELS` (marking unreviewed copy `MACHINE_TRANSLATED_NEEDS_REVIEW`) and populate `UI_COPY`, `SERVICE_CATEGORY_LABELS`, `OVERSEAS_RULE_ITEMS`, `CHECKLIST_TEMPLATES`, and `GLOSSARY_ITEMS`.
3. **Update a Source**: Use `submitRuleChangeProposal()` (or append an immutable snapshot with `circularRef`, `effectiveDate`, `lastCheckedAt`, `lastVerifiedAt`, and `reviewerNotes[]`) and verify `validateSourceModel()` and `evaluateSourceVerification()`.

## Verification Commands

```bash
npx vitest run src/services/overseasRuleVerificationService.test.js src/services/overseasRuleVerificationStorage.test.js src/pages/OverseasRuleVerificationPage.test.jsx
npx eslint src/data/overseasRuleVerificationData.js src/services/overseasRuleVerificationService.js src/services/overseasRuleVerificationStorage.js src/pages/OverseasRuleVerificationPage.jsx src/services/overseasRuleVerificationService.test.js src/services/overseasRuleVerificationStorage.test.js src/pages/OverseasRuleVerificationPage.test.jsx src/App.jsx src/utils/diagnostics.js src/services/sensitiveStorageGuardService.js
npm run lint:security
npm run contracts:check
npm run build
```
