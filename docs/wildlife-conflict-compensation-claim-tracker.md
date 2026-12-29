# Wildlife Conflict Compensation Claim and Forest Department Response Tracker (`#6957`)

## Overview & Scope
An independent, jurisdiction-aware, privacy-minimized civic workflow that helps residents:
- Identify the responsible authority across **central**, **state/UT**, **district / forest division**, and **local-body** tiers without conflating rules or schedules.
- Prepare factual, auto-redacted checklists and local claim-preparation notes for crop damage, livestock loss, human injury, human fatality, property damage, and recurring conflict / response delay.
- Inspect official source metadata (**authority**, **source URL**, **last-verified date**, **geography**, and **rule version**) right at point of use.
- Recognize transparent data-quality states (`verified`, `stale`, `incomplete`, `conflicting`, `unavailable`, `superseded`).
- Follow plain-language Forest Department process stages, understand status labels, and use safe, non-vigilante escalation options plus a local source-correction draft form.

> **Scope disclaimer:** Information and navigation aid only. Civic Help Setu does **not** deliver, submit, verify, or approve government services, make legal determinations, guarantee ex-gratia approval or payment, or operate as an emergency dispatch system.

> **Life-safety & habitat notice:** Never approach, chase, feed, trap, or harm wildlife. For immediate threat to human life, contact your verified local emergency channel (such as `112` in India) directly. Never publish exact GPS coordinates of nests, dens, endangered-species corridors, or claimant residences.

## Conflict-Free Route & File Architecture
This feature uses the repository's auto-discovered `/learn/*` plugin pattern so **zero shared files** (`App.jsx`, `Navbar.jsx`, `Services.jsx`, `RouteMetadata.jsx`, `locales/*.json`) are modified:

- Route registry: [`src/learn/routes/wildlife-conflict-compensation-claim-tracker.js`](../src/learn/routes/wildlife-conflict-compensation-claim-tracker.js) -> `/learn/wildlife-conflict-compensation-claim-tracker`
- Feature directory: [`src/features/wildlifeConflictCompensationTracker/`](../src/features/wildlifeConflictCompensationTracker/)
  - `catalog.js` — Verified official URLs already present in this repository, 4-tier responsibilities, state/UT profiles, damage types, land/boundary contexts, privacy-minimized document checklists, 7 process stages, status explanations, escalation ladder, glossary, and clearly labeled synthetic `illustrative_demo` tracker records.
  - `translations.js` — English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, adding redaction for OTP/PIN, IFSC, UPI, bank account digits, DMS/decimal GPS coordinates, vehicle plates, case/FIR reference numbers, and health/diagnosis tags.
  - `schema.js` — Strict validators for ISO dates, official sources, response records, claim-preparation drafts (including future-date rejection, privacy consent, and sensitive-data warnings), and source-correction reports.
  - `engine.js` — Pure logic for freshness (>90 days), data-quality classification, jurisdiction routing & confidence scoring, checklist assembly, filtering, health metrics, escalation tailoring, and redacted plain-text exports.
  - `storage.js` — Offline-first `localStorage` persistence (`chs_hwc_tracker_v1`) with pre-save redaction, corrupt-JSON recovery, and in-memory fallback.
  - `TrackerPanels.jsx` — Accessible panels for decision points/routing, document checklist & local draft builder, response tracker with filters, stages/escalation/source-directory/correction form, and glossary.
  - `WildlifeConflictCompensationTracker.jsx` — Main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`) with keyboard tablist navigation, offline listener banner, and language switcher.
  - `workspace.css` — Mobile-first scoped CSS with `:focus-visible`, non-color-only quality badges, `prefers-reduced-motion`, and `@media print`.
  - `engine.test.js`, `privacyAndSchema.test.js`, `WildlifeConflictCompensationTracker.test.jsx`, `WildlifeConflictCompensationTracker.ssr.test.jsx`.

## Data Flow & Privacy Minimization
```mermaid
flowchart LR
  UserInput["User Selection & Local Notes"] --> Validate["schema.js Validation"]
  Validate --> Redact["privacy.js Redaction (dataMinimization + safeContent)"]
  Redact --> LocalStore["storage.js (localStorage or memory fallback)"]
  Redact --> Export["Plain-text Redacted Preview (local_draft_unverified)"]
  Catalog["catalog.js (Bundled Official Refs + Illustrative Demo)"] --> Engine["engine.js Freshness & Routing"]
  Engine --> UI["Accessible Workspace (no live gov writes)"]
```

- **No network submissions:** Drafts, checklist ticks, and correction reports remain strictly on the user's device and are tagged `local_draft_unverified` / `local_correction_draft_unsubmitted`.
- **Automatic redaction:** Emails, phone numbers, Aadhaar, PAN, Voter/Passport IDs, secrets, OTPs, IFSC, UPI, bank account numbers, vehicle plates, case/FIR IDs, health/diagnosis notes, and decimal/DMS GPS coordinates are redacted before local storage or export.
- **Safe URL handling:** Every external link passes through `safeHttpUrl()` to reject `javascript:`, `data:`, control characters, and embedded credentials.

## Jurisdiction Tier Model
| Tier | Role | Does NOT Do |
| --- | --- | --- |
| **Central** | Statutory framework (Wild Life (Protection) Act, 1972), MoEFCC advisories, PMFBY guidelines, CPGRAMS, central RTI, NALSA, ERSS 112. | Does not issue routine state ex-gratia sanction orders directly. |
| **State / UT** | Chief Wildlife Warden (CWLW), state ex-gratia Government Resolutions (GRs), species/damage schedules, state RTI & legal-aid directories. | Rules and schedules differ by state; never substitute another state's GR. |
| **District / Forest Division** | DFO/DCF, RFO, District Collector/DDMA, Veterinary & Agriculture Officers conduct panchnama, scrutiny, and sanction processing. | A site inspection or panchnama alone is not a final payment approval. |
| **Local Body** | Gram Panchayat, EDC/JFMC, or Municipal ward helps with early intimation, witness records, and bystander safety. | Does not typically sanction state forest department wildlife compensation claims. |

## Official Sources & Maintenance Policy
Every official URL in `OFFICIAL_SOURCES` is restricted to government/statutory portals already present in this repository:

| Source | Authority | Tier | Geography | Bundled Status | URL |
| --- | --- | --- | --- | --- | --- |
| MoEFCC | MoEFCC, Govt. of India | Central | All India | `verified` (`2026-12-28`) | `https://moef.gov.in/` |
| India Code (WPA, 1972) | Legislative Dept. | Central | All India | `verified` (`2026-12-28`) | `https://www.indiacode.nic.in/` |
| PMFBY Portal | MoA&FW | Central | All India (notified crops) | `stale` (`2026-07-10`) | `https://pmfby.gov.in/` |
| CPGRAMS | DARPG | Central | All India | `verified` (`2026-12-28`) | `https://pgportal.gov.in/` |
| RTI Online (Central) | DoPT | Central | All India (central bodies) | `verified` (`2026-12-28`) | `https://rtionline.gov.in/` |
| ERSS 112 | MHA | Central | All India | `verified` (`2026-12-28`) | `https://112.gov.in/` |
| NALSA | NALSA | Central | All India | `verified` (`2026-12-28`) | `https://nalsa.gov.in/` |
| NHRC | NHRC, India | Central | All India | `stale` (`2026-08-01`) | `https://nhrc.nic.in/` |
| Maharashtra Forest Dept. | Revenue & Forest Dept. | State | Maharashtra | `verified` (`2026-12-28`) | `https://www.mahaforest.gov.in/` |
| Maharashtra RTI Online | Govt. of Maharashtra | State | Maharashtra | `verified` (`2026-12-28`) | `https://rtionline.maharashtra.gov.in/` |
| MSLSA (Legal Aid) | MSLSA / NALSA | State | Maharashtra | `verified` (`2026-12-28`) | `https://maharashtra.nalsa.gov.in/contact-us/` |
| Odisha FE&CC Portal | Govt. of Odisha | State | Odisha | `verified` (`2026-12-28`) | `https://forest.odisha.gov.in/` |
| Odisha Wildlife Portal | PCCF (Wildlife), Odisha | State | Odisha | `unavailable` (`2026-05-02`) | `https://wildlife.odisha.gov.in/` |
| Gujarat Forest Dept. | Govt. of Gujarat | State | Gujarat | `verified` (`2026-12-28`) | `https://forests.gujarat.gov.in/` |
| Telangana Forest Dept. | Govt. of Telangana | State | Telangana | `stale` (`2026-08-18`) | `https://forests.telangana.gov.in` |
| Delhi Forest & Wildlife | GNCTD | State | NCT of Delhi | `verified` (`2026-12-28`) | `https://forest.delhigovt.nic.in` |
| Delhi RTI Online | GNCTD | State | NCT of Delhi | `verified` (`2026-12-28`) | `https://rtionline.delhi.gov.in/` |
| MP Forest (MPSBB section) | MP Forest Dept. | State | Madhya Pradesh | `incomplete` (`2026-11-10`) | `https://www.mpforest.gov.in/mpsbb` |
| Chandigarh Forest Dept. | Chandigarh Admin. | State | Chandigarh (UT) | `verified` (`2026-12-28`) | `https://chandigarhforest.gov.in/` |
| Karnataka RTI Online | Govt. of Karnataka | State | Karnataka | `verified` (`2026-12-28`) | `https://rtionline.karnataka.gov.in/` |
| Karnataka SLSA (DLSA) | KSLSA / NALSA | State | Karnataka | `verified` (`2026-12-28`) | `https://karnataka.nalsa.gov.in/district-legal-services-authority/` |

### Freshness & Source Maintenance Rules
1. Any source whose `lastVerifiedAt` is older than **90 days** (`STALE_AFTER_DAYS`) is automatically flagged `stale` by `evaluateSourceFreshness()`.
2. When updating a source, update `url`, `lastVerifiedAt` (ISO `YYYY-MM-DD`), `ruleVersion`, `status`, and `notes` together. Keep replaced records marked `superseded` with `supersededBy`.
3. Never fabricate phone numbers, emails, compensation amounts, statutory deadlines, or live case statuses. Mark unreachable or partial references `unavailable`, `incomplete`, or `conflicting`.

## Correction Reporting Workflow
1. Open **4. Stages, Escalation & Sources** and complete *Report an outdated, broken, or conflicting source*.
2. Select the issue category (`outdated`, `broken_link`, `conflict`, `missing`, or `unsafe_location`), provide factual notes, and optionally attach a verified `https://` official link.
3. Because this workspace is offline-first, copy the generated `local_correction_draft_unsubmitted` text into a repository issue or pull request citing the official government notice date and rule version.

## Verification Commands
```bash
npx vitest run src/features/wildlifeConflictCompensationTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/wildlifeConflictCompensationTracker src/learn/routes/wildlife-conflict-compensation-claim-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/wildlifeConflictCompensationTracker src/learn/routes/wildlife-conflict-compensation-claim-tracker.js
npm run build
```
