# Public Park Tree Census and Urban Biodiversity Maintenance Register (`#6958`)

## Overview & Scope
An independent, jurisdiction-aware, privacy-minimized civic workflow that helps residents:
- Identify the responsible authority across **central**, **state/UT**, **district**, and **local-body** tiers without conflating rules.
- Prepare factual, redacted checklists and local notes for tree census lookups, record corrections, biodiversity/habitat observations, pruning-notice reviews, and safe non-emergency hazard routing.
- Inspect official source metadata (**authority**, **source URL**, **last-verified date**, **geography**, and **rule version**) right at point of use.
- Understand transparent data-quality states (`verified`, `stale`, `incomplete`, `conflicting`, `unavailable`, `superseded`).
- Navigate safe escalation options and draft local source-correction notes.

> **Scope disclaimer:** Information and navigation aid only. Civic Help Setu does **not** deliver, submit, verify, or approve government services, make legal determinations, guarantee outcomes, or operate as an emergency dispatch system.

## Conflict-Free Route & File Architecture
This feature uses the repository's auto-discovered `/learn/*` plugin pattern so **zero shared files** (`App.jsx`, `Navbar.jsx`, `Services.jsx`, `RouteMetadata.jsx`, `locales/*.json`) are modified:

- Route registry: [`src/learn/routes/public-park-tree-census-biodiversity-register.js`](../src/learn/routes/public-park-tree-census-biodiversity-register.js) -> `/learn/public-park-tree-census-biodiversity-register`
- Feature directory: [`src/features/publicParkTreeCensusBiodiversityRegister/`](../src/features/publicParkTreeCensusBiodiversityRegister/)
  - `catalog.js` — Verified official URLs, jurisdiction profiles/rules, scenarios, document checklists, process stages, escalation ladder, glossary, and clearly labeled fictional `illustrative_demo` register entries.
  - `translations.js` — English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus park/biodiversity redaction (GPS coordinates for nesting sites/sacred groves, OTP/PIN, IFSC, UPI, card/account digits, vehicle plates, local ref IDs).
  - `schema.js` — Strict validators for ISO dates, register provenance, workflow drafts (including privacy & PIC checks), and source-correction reports.
  - `engine.js` — Pure logic for freshness (>180 days), conflict/missing/superseded detection, jurisdiction routing, checklist assembly, filtering, health metrics, escalation tailoring, and redacted export summary.
  - `storage.js` — Offline-first `localStorage` persistence with pre-save redaction and safe in-memory fallback.
  - `GuidedWorkflowPanels.jsx` — Accessible guided decision flow, provenance cards, quality badges, draft builder, escalation ladder, correction draft form, and glossary.
  - `PublicParkTreeCensusBiodiversityRegister.jsx` — Main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS with `:focus-visible`, non-color-only badges, `prefers-reduced-motion`, and `@media print`.
  - `engine.test.js`, `privacyAndSchema.test.js`, `PublicParkTreeCensusBiodiversityRegister.test.jsx`, `PublicParkTreeCensusBiodiversityRegister.ssr.test.jsx`.

## Data Flow & Privacy Minimization
```mermaid
flowchart LR
  UserInput["User Selection & Local Notes"] --> Validate["schema.js Validation"]
  Validate --> Redact["privacy.js Redaction (shared dataMinimization + safeContent)"]
  Redact --> LocalStore["storage.js (localStorage or memory fallback)"]
  Redact --> Export["Plain-text Redacted Preview (local_draft_unverified)"]
  Catalog["catalog.js (Bundled Official Refs + Illustrative Demo)"] --> Engine["engine.js Freshness & Routing"]
  Engine --> UI["Accessible Workspace (no live gov writes)"]
```

- **No network submissions:** Drafts and correction reports remain strictly on the user's device and are tagged `local_draft_unverified` / `local_correction_draft_unsubmitted`.
- **Automatic redaction:** Emails, phone numbers, Aadhaar, PAN, Voter/Passport IDs, secrets, OTPs, IFSC/UPI, card/account numbers, vehicle plates, local ref IDs, and habitat/nesting GPS coordinates are masked before display or storage.
- **Safe URL handling:** Every external link passes through `safeHttpUrl()` to reject `javascript:`, `data:`, control characters, and embedded credentials.

## Official Sources & Maintenance Policy
All official URLs in `OFFICIAL_SOURCES` are restricted to government/statutory portals already present in this repository (`src/data/treeProtectionData.js`, `src/data/urbanTreeCensusData.js`, `src/features/biodiversityPbrDirectory/catalog.js`):

| Source | Authority | Tier | Geography | URL |
| --- | --- | --- | --- | --- |
| Biological Diversity Act (India Code) | Legislative Dept., MoEFCC | Central | All India | `https://www.indiacode.nic.in/` |
| National Biodiversity Authority | NBA, MoEFCC | Central | All India | `https://www.nbaindia.nic.in/` |
| NBA BMC Portal & ABS E-Filing | NBA | Central | All India | `https://absefiling.nbaindia.in/bmc/` |
| CPGRAMS | DARPG | Central | All India | `https://pgportal.gov.in/` |
| Delhi Forest & Wildlife Dept. | GNCTD | State | Delhi (NCT) | `https://forest.delhigovt.nic.in/tree-felling-permission` |
| Maharashtra Forest Dept. / MSBB | MSBB / Forest Dept. | State | Maharashtra | `https://www.mahaforest.gov.in/` |
| MCGM Garden Dept. | BMC / MCGM | Local Body | Mumbai, Maharashtra | `https://www.mcgm.gov.in/irj/portal/anonymous/qlgarden` |
| PMC Tree Authority | PMC | Local Body | Pune, Maharashtra | `https://pmc.gov.in/en/tree-cutting-permission` |
| BBMP Forest Cell | BBMP | Local Body | Bengaluru, Karnataka | `https://bbmp.gov.in/forest.html` |
| Greater Chennai Corporation | GCC | Local Body | Chennai, Tamil Nadu | `https://chennaicorporation.gov.in/gcc/online-services` |
| Tamil Nadu Biodiversity Board | TNBB | State | Tamil Nadu | `https://tnbb.tn.gov.in/` |
| Kerala State Biodiversity Board | KSBB | State | Kerala | `https://www.keralabiodiversity.org/` |
| Odisha Biodiversity Board | OBB | State | Odisha | `https://odishabiodiversityboard.in/` |
| Telangana Forest Dept. | Govt. of Telangana | State | Telangana | `https://forests.telangana.gov.in` |
| Uttarakhand Biodiversity Board | UBB | State | Uttarakhand | `https://sbb.uk.gov.in/` |
| Madhya Pradesh State Biodiversity Board | MP Forest Dept. / MPSBB | State | Madhya Pradesh | `https://www.mpforest.gov.in/mpsbb` |

### Freshness & Source Maintenance
1. Entries whose `lastVerifiedAt` is older than **180 days** (`STALE_AFTER_DAYS`) are automatically flagged as `stale` by `evaluateSourceFreshness()`.
2. When updating a source, update `url`, `lastVerifiedAt` (ISO `YYYY-MM-DD`), `ruleVersion`, and `notes` together — and keep old register entries marked `superseded` with `supersededBy` if historical traceability matters.
3. Never invent phone numbers, emails, fees, statutory deadlines, or live case statuses. Mark unreachable or unpublished records `unavailable` or `incomplete`.

## Correction Reporting Workflow
1. Open the **Status & Escalation** tab and draft a factual discrepancy under *Report an Outdated, Broken, or Conflicting Source*.
2. Include the target source/rule title, issue category (`outdated`, `broken_link`, `conflict`, `missing`), factual summary, and an optional verified `http`/`https` government URL.
3. Because this app is offline-first and makes no backend writes, share the verified correction via a repository issue or pull request citing the official government notice date and rule version.

## Verification Commands
```bash
npx vitest run src/features/publicParkTreeCensusBiodiversityRegister src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicParkTreeCensusBiodiversityRegister src/learn/routes/public-park-tree-census-biodiversity-register.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicParkTreeCensusBiodiversityRegister src/learn/routes/public-park-tree-census-biodiversity-register.js
```
