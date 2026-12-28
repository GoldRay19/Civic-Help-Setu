# Forest Rights Claim Status and Gram Sabha Documentation Navigator (`#6954`)

A jurisdiction-aware, accessible, privacy-preserving civic workflow helping residents navigate **central, state, district, and local-body** Forest Rights Act (2006) processes, prepare Gram Sabha documentation offline, understand claim statuses, verify source freshness, and draft safe follow-ups and correction reports.

## Scope Boundary

- **Information and navigation aid only.**
- Civic Help Setu is **not** a government portal, does **not** submit, track, verify, or approve live FRA claims, does **not** issue legal determinations or titles (pattas), is **not** an emergency dispatch system, and cannot guarantee any outcome.

## Route & Zero-Conflict File Map

- **Route**: `/learn/forest-rights-claim-status-navigator` (auto-discovered by `src/learn/LearnRoutes.jsx` with zero edits to `src/App.jsx` or shared registries).
- **Complementary routes** (untouched, linked from header):
  - `/learn/forest-rights-hearing-workspace` (`#6205`)
  - `/forest-rights-workspace` (`#3782`)

| File | Responsibility |
| --- | --- |
| `src/learn/routes/forest-rights-claim-status-navigator.js` | Auto-discovered Learn route entry |
| `src/features/forestRightsClaimStatusNavigator/schema.js` | Enums, strict HTTPS official URL allowlist, date parser, source/selection/correction validators |
| `src/features/forestRightsClaimStatusNavigator/privacy.js` | Sensitive PII & community-location detection/redaction, reference masking, CSV formula neutralization |
| `src/features/forestRightsClaimStatusNavigator/storage.js` | SSR-safe, privacy-guarded `localStorage` persistence with in-memory fallback and explicit clear |
| `src/features/forestRightsClaimStatusNavigator/catalog.js` | Strictly separated `AUTHORITATIVE_SOURCES`, `EDITORIAL_EXPLANATIONS`, and `ILLUSTRATIVE_DEMO_SCENARIOS` |
| `src/features/forestRightsClaimStatusNavigator/engine.js` | Pure logic for authority tier routing, freshness evaluation, edge-case flags, checklists, status guides, appeal estimates, drafts, CSV export, and recovery descriptors |
| `src/features/forestRightsClaimStatusNavigator/translations.js` | UI copy (`en`, `hi`, `mr`, `or`) with explicit translation review status metadata |
| `src/features/forestRightsClaimStatusNavigator/NavigatorPanels.jsx` | Modular tab panels with point-of-use provenance badges |
| `src/features/forestRightsClaimStatusNavigator/ForestRightsClaimStatusNavigator.jsx` | Accessible tabbed workspace with keyboard navigation, offline detection, and state-view controls |
| `src/features/forestRightsClaimStatusNavigator/workspace.css` | Responsive mobile-first, focus-visible, reduced-motion, and `@media print` styling |

## Data Flow

```mermaid
flowchart LR
  User["Resident Selections (Local Only)"] --> Schema["schema.js Validators"]
  Catalog["catalog.js (Separated Official / Editorial / Demo)"] --> Engine["engine.js Freshness & Routing"]
  Schema --> Engine
  Engine --> UI["Accessible Tabbed UI + Point-of-Use Provenance"]
  User --> Privacy["privacy.js Redaction & Masking"]
  Privacy --> Storage["storage.js localStorage / Memory Fallback"]
  Privacy --> Export["Offline .txt / .csv / Print Export"]
```

No data entered in this workspace is sent to any server, and `<input type="file">` is intentionally omitted so original records, maps, and identity documents remain offline.

## Source Maintenance Workflow

1. Every entry in `AUTHORITATIVE_SOURCES` declares:
   - `authority`, `authorityTier` (`central` | `state` | `district` | `local_body`)
   - `geography` and `jurisdiction`
   - `ruleVersion`
   - `sourceUrl` (strictly validated against `ALLOWED_OFFICIAL_HOSTS` or `null` if unavailable)
   - `publicationDate`, `effectiveDate`, `lastVerifiedDate` (`YYYY-MM-DD` or `null` when unverified — never fabricated)
   - `reviewCycleDays` and `dataQuality` (`complete` | `incomplete` | `conflicting` | `unavailable` | `outdated` | `superseded`)
2. When updating a rule or state circular:
   - Confirm directly on the official `.gov.in` or `.nic.in` portal before editing `catalog.js`.
   - Never delete superseded records: set `dataQuality: 'superseded'` and link `supersededBy` to the replacement source ID.
   - Update `lastVerifiedDate` only for records verified in that review cycle.
   - Re-run `privacyAndSchema.test.js` and `engine.test.js` after every catalog change.

## Correction Reporting Workflow

- Users can open the **Safe Drafts & Corrections** tab, select the source record, choose a category (`broken_link`, `outdated_rule`, `wrong_authority`, `conflicting_state_note`, `translation_issue`, `accessibility_issue`, `other`), optionally supply a verified `.gov.in` / `.nic.in` URL, and describe the issue.
- The form validates inputs, flags and redacts any personal identifiers or sensitive forest location cues, and outputs a downloadable plain-text draft for manual submission to maintainers or a GitHub issue. Nothing is uploaded automatically.

## Privacy & Community-Safety Safeguards

- Automated detection and redaction for Aadhaar-like IDs, PAN, Voter ID, email, phone, IFSC, UPI, GPS coordinates, compartment/beat/khasra/survey references, sacred-site cues, and claimant name cues.
- Reference codes are masked to keep only the trailing characters visible.
- CSV exports neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR).
- Users can erase all locally stored notes and checklist ticks at any time via **Clear local notes**.

## Verification

```bash
npx vitest run src/features/forestRightsClaimStatusNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/forestRightsClaimStatusNavigator src/learn/routes/forest-rights-claim-status-navigator.js
npm run lint:security
npm run build
```
