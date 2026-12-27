# District Consumer Facilitation Centre Service Coverage & Appointment Directory (#6133)

## 1. Codebase Audit & Scope Confirmation
Before implementing this feature, existing consumer-related modules were inspected:
- `src/features/5553-district-consumer-case-status/` guides users on looking up case status via e-Jagriti / commission registries.
- `src/services/consumerComplaintReadinessService.js` and `src/data/recordWorkspaces/consumer-commission-filing.js` cover CPA 2019 pecuniary limits, fee bands, and complaint memorandum readiness.
- `src/pages/ProductSafetyWorkspace.jsx` covers household product safety hazards and regulator routing (BIS/FSSAI/CDSCO/PESO/CIBRC/CCPA).
- `src/pages/ElectricityConsumerWorkspace.jsx` covers electricity-specific consumer rights and CGRF disputes.

**Distinct capability added by #6133:** A verified, provenance-backed directory of **consumer facilitation services, appointment channels, accessibility features, and complaint categories** that strictly separates **national, state, district, municipal, and agency-specific** rules, preserves version/amendment history, surfaces `stale`, `superseded`, `conflicting`, `incomplete`, `unavailable`, and `unverified` flags, provides a guided citizen journey with required-vs-optional evidence checklist + private user-entered chronology + draft recovery + printable summary, and includes duplicate detection, reviewer notes, and RBAC-gated auditable change history.

No existing feature was duplicated or altered beyond minimal route, navigation, metadata, RBAC, and storage-allowlist registrations.

## 2. Independent Platform & Non-Fabrication Policy
Civic Help Setu is an independent civic-information platform, **not** a government authority or Consumer Commission.
- It never submits applications, issues official case status, makes definitive legal or eligibility determinations, or guarantees outcomes.
- It never fabricates live appointment slots, desk hours, statutory fees, deadlines, phone numbers, email addresses, or approvals.
- Unconfirmed district or municipal entries are explicitly marked `unverified`, `incomplete`, or `unavailable` with guidance to check the authoritative `.gov.in` / `.nic.in` portal.

## 3. Architecture & Modules
- **Data Model (`src/data/consumerFacilitationData.js`)**: Defines `AUTHORITY_LEVELS` (`national`, `state`, `district`, `municipal`, `agency`), `APPOINTMENT_CHANNELS`, `ACCESSIBILITY_FEATURES`, `COMPLAINT_CATEGORIES`, `OFFICIAL_SOURCES`, `JURISDICTION_RULES`, `FACILITATION_CENTRES`, `CITIZEN_JOURNEY_STEPS`, `EVIDENCE_CHECKLIST_ITEMS`, `CHRONOLOGY_EVENT_TYPES`, `GLOSSARY_TERMS`, and `JURISDICTION_PECUNIARY_VERSIONS`.
- **Isomorphic Service Engine (`src/services/consumerFacilitationService.js`)**: Reuses `safeHttpUrl`, `sanitizePlainText` (`src/utils/safeContent.js`), `minimizeForExternal` (`src/utils/dataMinimization.js`), and `requirePermission` (`src/services/accessControl.js`). Zero Node-only dependencies or new npm packages added.
- **Consent-Gated Storage (`src/services/consumerFacilitationStorage.js`)**: Uses allowlisted key `chs_consumer_facilitation_v1` via `inspectStorageWrite` / `safeStorageWrite`. Drafts are isolated by `actorId`, blocked if PII/credentials appear, migrated (`v0 -> v1`), rollback-capable (`v1 -> v0`), and deleted immediately on consent withdrawal or clear.
- **Workspace UI (`src/pages/ConsumerFacilitationDirectoryWorkspace.jsx` & `.css`)**: Responsive, keyboard-navigable (skip link, arrow-key/Home/End tab navigation, `focus-visible` outlines), screen-reader ready (`aria-live`, semantic landmarks/roles), print-friendly, and low-bandwidth with `loading`, `empty`, `offline`, `error`, and `retry` states.

## 4. Authoritative Sources & Maintenance Schedule
All authoritative links use HTTPS `.gov.in` / `.nic.in` domains:
| Source ID | Issuing Authority | Level | URL | Review Cycle |
| --- | --- | --- | --- | --- |
| `src-doca-cpa-2019` | Dept. of Consumer Affairs | National | `https://consumeraffairs.gov.in/pages/consumer-protection-acts` | 180 days |
| `src-cpa-act-2019-original-limits` | India Code (Ministry of Law) | National | `https://indiacode.gov.in/` | Retired (lineage) |
| `src-ejagriti-portal` | Dept. of Consumer Affairs / NIC | National | `https://e-jagriti.gov.in/` | 60 days |
| `src-nch-1915` | Dept. of Consumer Affairs | National | `https://consumerhelpline.gov.in/` | 90 days |
| `src-ncdrc-directory` | NCDRC | National | `https://ncdrc.nic.in/` | 90 days |
| `src-edaakhil-legacy` | NIC / Dept. of Consumer Affairs | National | `https://edaakhil.nic.in/` | Flagged superseded/conflict/stale |
| `src-nalsa-legal-aid` | NALSA | Agency | `https://nalsa.gov.in/` | 120 days |
| `src-bis-standards-consumer` | BIS | Agency | `https://www.bis.gov.in/` | 120 days |
| `src-fssai-food-grievance` | FSSAI | Agency | `https://foscos.fssai.gov.in/consumergrievance/` | 90 days |
| `src-state-consumer-placeholder` | State SCDRC (verify per state) | State | `https://consumeraffairs.nic.in/` | Placeholder (incomplete/stale) |
| `src-municipal-desk-placeholder` | Municipal Corporation | Municipal | *(unavailable)* | Placeholder (unavailable/incomplete) |

### Updating or Retiring Records
1. Check the primary `.gov.in` / `.nic.in` Gazette notification or portal notice.
2. Never delete a superseded rule; mark it `retired` with `supersededBy` pointing to the replacement source ID and append an entry to `amendmentHistory`.
3. Update `lastVerifiedAt` only after verifying the official page directly.
4. Reviewer/admin actions require `PERMISSIONS['consumerFacilitation.review']` and `PERMISSIONS['consumerFacilitation.audit']` and cannot verify records with missing fields or unresolved conflicts.

## 5. Privacy & Security Controls
- Forbidden keys & patterns blocked: Aadhaar, PAN, Indian mobile numbers, emails, IFSC codes, 11–18 digit bank/card numbers, OTPs, passwords, passcodes, MPIN, CVV, biometric terms, JWT tokens.
- Printable/downloaded summaries pass through `redactSensitiveText` and report the redaction count.
- Synthetic fixtures (`src/data/__fixtures__/consumerFacilitationFixtures.js`) contain zero real personal data or credentials.
- External printing uses `fillTextPrintWindow` (DOM `textContent`, never `document.write` HTML injection).

## 6. Verification Checklist
- [ ] Discoverable from `Services` directory pill, `Navbar` Explore menu, and direct routes (`/consumer-facilitation-directory`, `/consumer-facilitation-centres`, `/district-consumer-facilitation`).
- [ ] Authority tiers (`national`, `state`, `district`, `municipal`, `agency`) stay visibly separated in Directory and Rules tabs.
- [ ] Stale, superseded, conflicting, incomplete, unavailable, and unverified badges render accurately.
- [ ] User-entered chronology entries are always labelled `User-entered note · NOT official status`.
- [ ] PII input in chronology or correction flags is rejected immediately.
- [ ] Draft recovery works only after explicit consent and clears immediately when withdrawn.
- [ ] Arrow-key/Home/End keyboard navigation works across tabs; mobile layout has no horizontal overflow.
- [ ] Loading, empty, offline, error, and retry states all render cleanly.
- [ ] Non-reviewers cannot access reviewer moderation or audit history.
