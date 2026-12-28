# Fisherfolk Seasonal Closure Relief & Marine Accident Support Navigator (#3806)

A state-aware civic workflow for separating Central EEZ and State territorial-water fishing closure rules, navigating fisher/vessel registration and renewal routes, organizing marine accident and vessel-loss follow-up steps safely, checking livelihood relief circulars, tracking application references, notices, responses, and appeals manually, generating printable case summaries, and flagging stale, unavailable, or conflicting official sources for human verification.

## Routes & Key Files

- **Routes**: `/fisherfolk-closure-relief`, `/marine-accident-support`, `/fisher-registration-navigator` (registered in `src/App.jsx`, `src/utils/diagnostics.js`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, and `src/pages/Services.jsx`)
- **Data Model, Multilingual Copy & Edge-Case Fixtures**: `src/data/fisherfolkSupportNavigatorData.js`
- **Domain Service, Rule Guardrails, Chronology & Review Store**: `src/services/fisherfolkSupportNavigatorService.js`
- **Consent-Gated Local Storage**: `src/services/fisherfolkSupportNavigatorStorage.js` (allowlisted as `chs_fisherfolk_support_navigator_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Workspace UI & Print / Low-Bandwidth Styles**: `src/pages/FisherfolkSupportNavigatorPage.jsx`, `src/pages/FisherfolkSupportNavigatorPage.css`
- **Tests**:
  - `src/services/fisherfolkSupportNavigatorService.test.js`
  - `src/services/fisherfolkSupportNavigatorStorage.test.js`
  - `src/pages/FisherfolkSupportNavigatorPage.test.jsx`

## Architecture & Authoritative Guardrails

1. **Three-Tier Rule Separation (`CENTRAL`, `STATE`, `LOCAL`)**
   - `buildLayeredFisherfolkPlan()` strictly separates Central rules (`RULE_SCOPE_TIER.CENTRAL` — Department of Fisheries GoI EEZ uniform ban >12 NM, PMMSY guidelines, Indian Coast Guard SAR Manual 1554 / NDMA 112, INCOIS/IMD/SACHET weather portals), State rules (`RULE_SCOPE_TIER.STATE` — State Marine Fishing Regulation Acts & welfare/relief circulars across Tamil Nadu, Kerala, Goa, Odisha, Maharashtra, West Bengal, and Puducherry), and District/Harbour Local Procedures (`RULE_SCOPE_TIER.LOCAL`).
   - Every rule carries `authority`, `geography` (including `JURISDICTION_LAYER` labels: `National`, `State`, `District`, `Harbour / Local Body`, `Agency-specific`), `effectivePeriod` (`effectiveDate`, `lastVerifiedAt`, `expiresAt`, `supersededBy`, `supersedes`), and `officialSource` (`citation`, `publisher`, `url`, `publicationDate`, `linkHealth`).
2. **Dated Official-Source & Non-Inference Invariant**
   - `evaluateRuleAuthoritativeStatus()` and `projectSafeRuleView()` validate `safeHttpUrl(url)`, `effectiveDate`, `lastVerifiedAt`, `STALE_VERIFICATION_DAYS` (90 days), `EXPIRING_SOON_DAYS` (75 days), `linkHealth`, `lifecycleStatus`, and `conflictsWith`.
   - No closure window, eligibility criterion, filing deadline, fee, or benefit amount is exposed when a rule is `STALE`, `STALE_LINK`, `CONFLICTING`, `INCOMPLETE`, `UNAVAILABLE`, `UNVERIFIED`, `CHANGED_SUPERSEDED`, `FUTURE_EFFECTIVE`, or missing for the selected State/UT. Unverified fields display `UNAVAILABLE` / `UNKNOWN` and set `humanVerificationRequired = true`.
3. **Emergency Safety, Non-Submission & Non-Legal-Advice Boundaries**
   - Persistent banners, triage cards, and exported summaries state that Civic Help Setu provides **informational guidance only** — it does **not** submit applications, dispatch sea rescue (`1554` / `112` for immediate emergencies at sea), declare sea conditions safe, confirm fishing is permitted, or provide legal advice.
   - Seasonal conservation closures are strictly separated from weather/harbour advisories and from separate livelihood-relief scheme circulars.
4. **Private Evidence Ledger, Chronology & Printable Case Summaries**
   - Users can record metadata-only evidence entries, masked application references, closure/office notices, survey notes, responses, disbursements, and appeal milestones.
   - `getChronology()` and `buildPrintableCaseSummary()` build a date-sorted chronology and printable / `.md` / `.json` packet, labelling user entries `User-Entered (Not Officially Confirmed)` and keeping device-only private notes excluded by default unless explicitly opted in.
5. **Zero-Credential Privacy, Accessibility & Human Review Queue**
   - `validateNoCredentialsOrSensitivePII()` rejects OTPs, passwords, JWTs, Aadhaar, PAN, Voter ID, Passport, phone numbers, emails, IFSC codes, bank account numbers, Indian vessel registration IDs (`IND-XX-00-XX-0000`), exact GPS coordinates, and raw base64 document blobs. There are zero file upload inputs (`input[type="file"]`).
   - Browser persistence requires explicit opt-in consent via `sensitiveStorageGuardService.js` and supports corrupted-draft recovery and full purge on consent withdrawal.
   - Supports `en`, `hi`, `bn`, `ta`, Plain-Language Mode, keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), print CSS, and compact Low-Bandwidth Mode with cached offline fixtures.
   - The Human Correction & Source-Verification Queue handles `CORRECTION`, `CONFLICT`, `STALE_SOURCE`, `BROKEN_LINK`, and `MISSING_RULE` reports with duplicate detection, role gating (`reviewer`, `moderator`, `archivist`, `admin`), mandatory written rationale, reviewer notes, and immutable `auditHistory`.

## Maintainer Verification

```bash
npx vitest run src/services/fisherfolkSupportNavigatorService.test.js src/services/fisherfolkSupportNavigatorStorage.test.js src/pages/FisherfolkSupportNavigatorPage.test.jsx
npx eslint src/data/fisherfolkSupportNavigatorData.js src/services/fisherfolkSupportNavigatorService.js src/services/fisherfolkSupportNavigatorStorage.js src/pages/FisherfolkSupportNavigatorPage.jsx src/services/fisherfolkSupportNavigatorService.test.js src/services/fisherfolkSupportNavigatorStorage.test.js src/pages/FisherfolkSupportNavigatorPage.test.jsx
npx eslint -c eslint.security.config.js --max-warnings 0 src/data/fisherfolkSupportNavigatorData.js src/services/fisherfolkSupportNavigatorService.js src/services/fisherfolkSupportNavigatorStorage.js src/pages/FisherfolkSupportNavigatorPage.jsx src/services/sensitiveStorageGuardService.js src/utils/diagnostics.js src/App.jsx
npm run contracts:check
npm run build
```

When updating seasonal orders or state circulars:
- Never overwrite historical seasonal ban orders (`superseded`) without recording `supersedes` / `supersededBy` and updating `amendmentHistory`.
- Verify `.gov.in` / `.nic.in` links directly, update `lastVerifiedAt`, and leave incomplete or conflicting circulars in `INCOMPLETE` / `CONFLICTING` status until resolved by an authorized reviewer.
- Existing standalone fisherfolk modules (`fisherfolk-seasonal-support`, `fishing-ban-relief-navigator`, `coastalFisherSafetyHub`, `fisheriesLandingCentreDirectory`) are intentionally preserved untouched.
