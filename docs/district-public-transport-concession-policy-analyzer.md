# District Public Transport Concession Policy Change & Passenger Transition Analyzer (`#5621`)

## Overview

- **Issue**: `#5621` — `[NSOC26][level3][feature] Public District Public Transport Concession Policy Change and Passenger Transition Analyzer`
- **Route**: `/learn/district-public-transport-concession-policy-analyzer`
- **Auto-discovery file**: [district-public-transport-concession-policy-analyzer.js](../src/learn/routes/district-public-transport-concession-policy-analyzer.js)
- **Feature directory**: [src/features/districtTransportConcessionPolicyAnalyzer/](../src/features/districtTransportConcessionPolicyAnalyzer/)

This module connects operator circulars, versioned effective periods, concession categories, route exclusions, and official passenger guidance across district authorities. It helps passengers and civic editors inspect transition dates, renewal implications, conflicting circulars, stale records, and segregated user observations.

## Out of Scope

This platform explicitly does **not**:
- Decide legal rights or provide legal advice.
- Certify regulatory compliance.
- Infer individual eligibility from personal data (age, DOB, income, Aadhaar, disability percentage, etc.).
- Submit official concession or pass applications automatically.
- Blend unverified user-submitted observations into authority-published circular records.

## Reuse Without Duplication

| Existing Shared Asset | How It Is Reused |
| --- | --- |
| `src/data/transitConcessions.js` | `TRANSIT_CONCESSION_RECORDS` imported read-only for unverified operator portal references and known official hostnames. |
| `src/components/common/StandardPageHeader.jsx` | Unified breadcrumbs, single `<h1>`, eyebrow, warning badge, and toolbar slot. |
| `src/components/common/AsyncStatePanel.jsx` | Accessible `LoadingState`, `EmptyState`, and `ErrorState` with retry. |
| `src/services/sourceVerificationService.js` | `formatVerificationDate` for deterministic UTC rendering of verification dates. |
| `src/services/accessControl.js` | `getCurrentActor`, `subscribeActor`, and `roleOf` for role-aware human editorial review gating. |
| `src/services/asyncRetryPolicyService.js` | `sanitizeErrorMessage` for PII/token-safe error banners. |
| `src/utils/dataMinimization.js` | `minimizeForExternal` and `stripUrlForSharing` for personal-data redaction and query-free links. |
| `src/utils/safeContent.js` | `sanitizePlainText` and `safeHttpUrl` for plain-text safety and HTTPS URL validation. |

## Reusable Data Model

All entities are defined in [schema.js](../src/features/districtTransportConcessionPolicyAnalyzer/schema.js) with frozen factories and strict validators:

1. **Authority** (`createAuthorityRecord`, `validateAuthority`)
   - Fields: `authorityId`, `code`, `name`, `level` (`national` | `state` | `district` | `municipal` | `operator`), `modes`, `stateCode`, `district`, `officialPortalUrl`, `jurisdictionKey`, `dataOrigin`.
2. **Programme / Facility** (`createProgrammeRecord`, `validateProgramme`)
   - Fields: `programmeId`, `name`, `kind` (`programme` | `facility`), `concessionCategory`, `modes`, `description`, `officialGuidanceScope`.
3. **Jurisdiction** (`createJurisdictionRecord`, `buildJurisdictionKey`, `matchJurisdiction`, `validateJurisdiction`)
   - Canonical key format: `STATE/District/AuthorityCode` (for example `MH/Pune/PMPML-REF`).
   - Strict hierarchical matching reports match specificity (`exact_jurisdiction`, `district`, `state`, `all`, or mismatch reason). Cross-authority result sets trigger an explicit warning banner.
4. **Document (Circular / Notification / Guidance)** (`createDocumentRecord`, `validateDocument`)
   - Tracks version lineage (`version`, `supersedesDocumentId`, `supersededByDocumentId`), dates (`publishedDate`, `effectiveFrom`, `effectiveUntil`), provenance (`sourceUrl`, `retrievedAt`, `reviewedAt`), `lifecycleStatus` (`active`, `superseded`, `withdrawn`, `draft`), explicit review flags (`sensitivityFlag`, `legalAmbiguityFlag`), `recordLane: 'authority_published'`, and `dataOrigin`.
   - Strict calendar validation rejects invalid dates (such as `2026-02-31`) and reversed ranges (`effectiveUntil < effectiveFrom`).
5. **Status** (`createStatusRecord`, `deriveRecordStatus`, `validateStatus`)
   - Explicit override states **always** supersede age-based freshness:
     - `withdrawn`, `superseded`, `conflicting`, `awaiting_editorial_review`, `unavailable`, `incomplete`
   - Date-based freshness (using `reviewedAt` -> `retrievedAt` -> `publishedDate`):
     - `<= 30 days`: `verified_current`
     - `31–180 days`: `aging`
     - `> 180 days`: `stale`
   - Missing or unpublished rule values remain `null` and render explicitly as **Unavailable** (never coerced to `0`).

## Source Ingestion, Deduplication & Staleness Pipeline

Implemented in [ingestion.js](../src/features/districtTransportConcessionPolicyAnalyzer/ingestion.js):

1. **Validation (`validateIncomingSource`)**: Enforces schema validity, known authority/programme/jurisdiction IDs, HTTPS official domain allowlisting, required `sourceUrl` + `retrievedAt` + `version` + `circularNumber`, forbidden-key rejection, and raw personal-identifier detection.
2. **Deterministic Fingerprinting (`computeSourceFingerprint`)**: Computes a canonical FNV-1a hex signature across authority, jurisdiction, circular number, version, effective period, title, and summary (runs identically in browser, SSR, and tests).
3. **Deduplication & Version Updates (`detectDuplicates`)**: Classifies incoming entries as `exact_duplicate` (suppressed), `near_duplicate` (suppressed), `update_candidate` (queued for review linking `supersedesDocumentId`), or `unique`.
4. **Staleness Detection (`detectStaleRecords`)**: Flags documents exceeding the 180-day review window, aging entries (31–180 days), missing retrieval/review timestamps, and active circulars whose `effectiveUntil` has elapsed.
5. **Conflict Detection (`detectRuleConflicts`)**: Flags overlapping active rules in the same `(jurisdictionKey, programmeId, categoryKey)` that diverge on `routeScope`, `serviceCategories`, `gracePeriodDays`, or `benefitSummary`.
6. **Batch Processing (`ingestSourceBatch`)**: Runs non-destructively and automatically enqueues `conflict`, `source_update`, `sensitive_content`, `legal_ambiguity`, `stale_record`, and `incomplete_source` items into the human editorial review queue.

## Editorial Update Process & Lane Separation

1. **Segregated Record Lanes**:
   - `authority_published`: Seeded reference catalog (`catalog.js`) and validated circular drafts.
   - `user_observation`: Stored separately under `userObservations` with `isAuthorityPublished: false` and `verificationStatus: 'unverified_observation'`. Observations are never promoted automatically into official circulars or rules.
2. **Human Editorial Review**:
   - Conflicts, sensitive wording (such as disability/companion clauses), legal ambiguity, stale records, and source updates enter the editorial review queue.
   - Citizen and guest sessions remain strictly read-only.
   - Authenticated editors (`roleOf(actor) === 'admin'` from `src/services/accessControl.js`) may record `approved_for_pr`, `needs_clarification`, `escalated_legal_review`, or `rejected` with a mandatory sanitized rationale.
   - Every decision appends an immutable entry to `auditLog`.
   - Shared publication updates happen exclusively via reviewed pull request modifying `catalog.js`. (Production multi-user enforcement requires backend/Firebase rules; client-side gating prevents accidental UI mutations only.)
3. **Rule Comparison & Evidence Bundles**:
   - `compareCircularVersions` always cites both old and new circulars (`circularNumber`, `version`, `sourceUrl`, `retrievedAt`, `reviewedAt`, effective periods), flags conflicts/staleness/withdrawals/cross-jurisdiction comparisons, and rejects any personal-data eligibility inputs.
   - `buildEvidenceBundle` exports privacy-safe JSON and CSV bundles with a deterministic checksum, keeping `authorityPublishedRecords` and `userSubmittedObservations` in distinct lanes.

## Privacy-by-Design Controls

- Reuses `minimizeForExternal`, `stripUrlForSharing`, `sanitizePlainText`, `safeHttpUrl`, and `sanitizeErrorMessage`.
- Redacts Aadhaar, PAN, phone numbers, emails, OTP/PIN/passwords, IFSC/UPI handles, pass/smart-card/UDID/PPO/roll numbers, DOBs, and labeled/honorific personal names before saving observations, flags, or CSV exports.
- Strips forbidden personal-data and verdict keys (`FORBIDDEN_EXPORT_KEYS`) from storage and evidence bundles.
- Neutralizes CSV formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- Local persistence (`chs.district_transport_concession_policy_analyzer.v1`) includes a **Session-only mode** toggle, corrupt-JSON recovery, SSR/private-mode memory fallback, and a two-step **Delete Saved Local Data** purge dialog.

## Automated Validation

```bash
npx vitest run src/features/districtTransportConcessionPolicyAnalyzer src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtTransportConcessionPolicyAnalyzer src/learn/routes/district-public-transport-concession-policy-analyzer.js
npm run lint:security
npm run build
```

## Manual Verification Checklist

- [ ] **Jurisdiction separation**: Filter by `MH` → `Pune` and confirm single-authority view; clear filters and verify the multi-authority warning banner appears.
- [ ] **Explicit states**: Confirm `KA` (`conflicting`), `DL` (`stale`), `TN` (`unavailable` with null fields never shown as `0`), `UP` (`withdrawn`), `TS` (`aging` + legal-ambiguity review), and `MH` (`verified_current` v1.0 → v2.0).
- [ ] **Version comparison & non-eligibility**: Inspect the comparison tab and confirm both old and new circular citations, transition dates, renewal implications, and the non-eligibility notice are visible.
- [ ] **Ingestion console**: Run the sample batch and verify `1` update candidate, `1` duplicate suppressed, `1` rejected (bad URL + invalid date + PII), and stale/conflict flags routed to review.
- [ ] **Lane separation & privacy**: Submit an observation containing a dummy phone (`9876543210`) or Aadhaar (`1234 5678 9012`); confirm automatic redaction and verify it never appears in the Authority-Published Rules table.
- [ ] **Role-aware editorial review**: Verify citizen/guest sessions see read-only review status and admin sessions can record decisions with a rationale.
- [ ] **Accessibility & mobile**: Check single `<h1>`, skip link, keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), table captions/scopes, `https://` official links with `rel="noopener noreferrer"`, and clean wrapping at `<= 640px`.
