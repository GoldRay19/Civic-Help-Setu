# International Services Multilingual Plain-Language & Low-Bandwidth Access Layer (#3963)

A multilingual, plain-language, low-bandwidth access layer making overseas-service guidance usable across languages, literacy levels, devices, and connectivity conditions while strictly separating Indian rules, destination-country rules, and third-party provider policies.

## Routes & Key Files

- **Routes**: `/international-services`, `/international-services-access`, `/overseas-services-guide` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Typed Models, Multilingual Copy, Glossaries, Safety Warnings & Edge Fixtures**: `src/data/internationalServicesAccessData.js`
- **Domain Routing, Freshness, Translation Governance & Privacy Engine**: `src/services/internationalServicesAccessService.js`
- **Consent-Gated Local Storage & Revocable Sharing**: `src/services/internationalServicesAccessStorage.js` (allowlisted as `chs_international_access_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Accessible & Low-Bandwidth Workspace UI**: `src/pages/InternationalServicesAccessPage.jsx`, `src/pages/InternationalServicesAccessPage.css`
- **Tests**:
  - Unit tests: `src/services/internationalServicesAccessService.test.js`
  - Integration tests: `src/services/internationalServicesAccessStorage.test.js`
  - End-to-end UI & accessibility tests: `src/pages/InternationalServicesAccessPage.test.jsx`

## Architecture & Typed Models

`src/data/internationalServicesAccessData.js` and `src/services/internationalServicesAccessService.js` define and runtime-validate seven core typed models:

1. **`CountryModel`** (`validateCountryModel`): ISO-3166 alpha-2 code, region group, ECR applicability, `supportStatus` (`SUPPORTED` | `PARTIAL` | `UNSUPPORTED` | `UNKNOWN`), supported service categories, and portal disclaimer.
2. **`LanguageModel`** (`validateLanguageModel`): Language code, script, direction, `transliterationSupport`, `supportStatus` (`SUPPORTED` | `LIMITED_REVIEW_PENDING` | `UNSUPPORTED`), `defaultTranslationStatus`, and fallback chain.
3. **`AuthorityModel`** (`validateAuthorityModel`): Explicitly scoped to `INDIAN_AUTHORITY`, `DESTINATION_GOVERNMENT`, or `THIRD_PARTY_PROVIDER`, with canonical `safeHttpUrl`-validated portal URL and boundary disclaimer (zero fabricated contacts).
4. **`SourceModel`** (`validateSourceModel`): Canonical primary URL, issuing authority, `effectiveDate`, `lastVerifiedAt`, `expiresAt`, `staleAfterDays` (90 days), `linkHealth`, `version`, `versionHistory[]`, `reviewerNotes[]`, and `conflictsWith[]`.
5. **`ConsentModel`** (`validateConsentModel`, `evaluateConsentStatus`): Tracks `storageConsentGranted`, `shareOptIn` (disabled by default), bounded `retentionDays` (`7`, `30`, `90`), `grantedAt`, `expiresAt`, `revokedAt`, and status (`NOT_GRANTED` | `ACTIVE` | `EXPIRED` | `REVOKED`).
6. **`UserControlledDataModel`** (`validateUserControlledDataModel`): Stores strictly minimised state (`countryCode`, `languageCode`, `serviceCategory`, `checklistProgress`, capped non-PII `prepNotes`, `shareGrants[]`, `expiresAt`).
7. **`WorkflowStateModel`** (`validateWorkflowStateModel`): Explicit state machine covering `READY`, `OFFLINE_CACHED`, `UNSUPPORTED_COUNTRY`, `UNSUPPORTED_LANGUAGE`, `CONFLICTING_SOURCES`, `STALE_CONTENT`, `EMPTY`, and `ERROR`.

## Source Governance & Three-Layer Separation

- **Three-Layer Rule Separation**: `routeInternationalService()` strictly separates:
  1. **Indian Authority Rules** (`INDIAN_AUTHORITY` — MEA Passport Seva, eMigrate, MADAD, Apostille Cell)
  2. **Destination-Country Government Rules** (`DESTINATION_GOVERNMENT` — e.g., UAE ICP/MOHRE, UKVI, Germany Auswärtiges Amt / Make it in Germany, Singapore MOM/ICA, Saudi MOFA/Qiwa)
  3. **Third-Party Provider Policies** (`THIRD_PARTY_PROVIDER` — e.g., VFS Global / BLS International commercial intake terms, explicitly marking optional paid add-ons such as SMS or lounge access as non-decisive).
- **Non-Inference & Freshness Monitoring**: `evaluateSourceFreshness()` flags sources exceeding 90 days (`STALE`), expired (`EXPIRED`), broken/stale links (`STALE_LINK`), or conflicting citations (`CONFLICTING`). Actionable fee/deadline inferences are suppressed (`canExposeActionableNumbers = false`) and surfaced with human-verification warnings.
- **Unsupported Corridors**: Unknown or `UNSUPPORTED` destinations (`XX`) return only general Indian MEA baseline guidance and never fabricate foreign visa or entry rules.
- **Version History & Reviewer Notes**: Every source maintains `versionHistory[]` and `reviewerNotes[]`, viewable in standard mode and collapsed in low-bandwidth mode.

## Translation Review & Legal Meaning Preservation

- **Provenance Tracking**: Every localized rule, glossary item, safety warning, and checklist entry carries `translationStatus` (`REVIEWED`, `MACHINE_TRANSLATED_NEEDS_REVIEW`, `SOURCE_FALLBACK`, or `MISSING`).
- **Disclosures & Canonical English**: Machine-translated items (such as the Telugu `te` fixture) display an explicit review-pending badge and warning banner alongside the canonical English legal summary (`legalTermPreserved`). Unsupported languages (`fr`) fall back safely to verified English with clear disclosure.
- **Transliteration & Audio-Friendly Summaries**: Reviewed Indic translations (`hi`, `bn`, `ta`) include phonetic Romanized transliteration and plain-language spoken scripts (`buildAudioSummaryScript()`), supporting browser `speechSynthesis` when available and gracefully falling back to screen-reader text scripts offline.
- **Role-Gated Human Review Queue**: `InternationalServicesReviewStore` deduplicates pending flags, requires a written `reviewerNote`, enforces `ALLOWED_REVIEWER_ROLES`, preserves an immutable `auditHistory`, and upgrades approved machine translations from `MACHINE_TRANSLATED_NEEDS_REVIEW` to `REVIEWED`.

## Privacy Behaviour & Security Controls

- **Zero-Credential & Zero-ID-Scan Enforcement**: `validateNoCredentialsOrSensitiveData()` rejects passwords, OTPs, PINs, bearer/JWT tokens, Aadhaar, PAN, passport/visa numbers, phone numbers, emails, IFSC codes, and base64 document scans before state mutation, storage writes, exports, or review submissions. No document upload inputs or password/OTP fields exist in the UI.
- **Secure Defaults & Retention**: Storage consent defaults to `NOT_GRANTED`, sharing defaults to `shareOptIn: false`, and retention enforces auto-expiry on read (`7`, `30`, or `90` days).
- **Minimised, Revocable Sharing**: `createShareGrant()` only shares minimised checklist completion metadata (`CHECKLIST_ONLY` or `CHECKLIST_AND_GLOSSARY`), excludes private notes and actor identifiers, enforces TTL expiry (`1`–`168` hours), and supports instant per-grant revocation (`revokeStoredShareGrant()`) or full wipe (`revokeAllInternationalAccessAndPurge()`, integrated with `purgeCitizenStorageOnConsentWithdrawal()`).
- **URL, Analytics & Log Exclusion**: `sanitizePublicUrlParams()` and `buildPublicShareUrlQueryString()` allowlist only safe enum/boolean parameters (`country`, `lang`, `cat`, `lowBw`, `plain`). `buildSafeAuditMetadata()` strips all notes, tokens, and PII. No raw console errors or third-party telemetry calls are emitted.

## Extension Steps

1. **Adding a Country**:
   - Add a validated `CountryModel` entry to `COUNTRY_MODELS` in `src/data/internationalServicesAccessData.js`.
   - Add verified `AuthorityModel` (`AUTHORITY_MODELS`) and `SourceModel` (`SOURCE_MODELS`) entries using canonical `https://` official government portals (`effectiveDate`, `lastVerifiedAt`, `versionHistory`, `reviewerNotes`).
   - Add country-mapped rule items to `INTERNATIONAL_RULE_ITEMS` under `DESTINATION_GOVERNMENT`, keeping `INDIAN_AUTHORITY` and `THIRD_PARTY_PROVIDER` strictly separate.
2. **Adding a Language**:
   - Add a `LanguageModel` entry to `LANGUAGE_MODELS` (marking unreviewed drafts as `LIMITED_REVIEW_PENDING` / `MACHINE_TRANSLATED_NEEDS_REVIEW` until reviewed).
   - Provide `UI_COPY`, `SERVICE_CATEGORY_LABELS`, `SAFETY_WARNINGS_DATA`, `INTERNATIONAL_GLOSSARY`, `CHECKLIST_TEMPLATES`, and `INTERNATIONAL_RULE_ITEMS` translations with `transliteration`, `audioScript`, and preserved `legalTermPreserved`.
3. **Adding or Updating a Source**:
   - Increment `version`, append a dated entry to `versionHistory[]`, update `lastVerifiedAt` and `reviewerNotes[]`, and verify `validateSourceModel()` and `evaluateSourceFreshness()` pass in unit tests.

## Verification

```bash
npx vitest run src/services/internationalServicesAccessService.test.js src/services/internationalServicesAccessStorage.test.js src/pages/InternationalServicesAccessPage.test.jsx
npx eslint src/data/internationalServicesAccessData.js src/services/internationalServicesAccessService.js src/services/internationalServicesAccessStorage.js src/pages/InternationalServicesAccessPage.jsx src/services/internationalServicesAccessService.test.js src/services/internationalServicesAccessStorage.test.js src/pages/InternationalServicesAccessPage.test.jsx src/App.jsx src/utils/diagnostics.js src/services/sensitiveStorageGuardService.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/data/internationalServicesAccessData.js src/services/internationalServicesAccessService.js src/services/internationalServicesAccessStorage.js src/pages/InternationalServicesAccessPage.jsx src/App.jsx src/utils/diagnostics.js src/services/sensitiveStorageGuardService.js
npm run contracts:check
npm run build
```
