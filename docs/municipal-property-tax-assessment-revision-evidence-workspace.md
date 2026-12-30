# Municipal Property Tax Assessment Revision and Citizen Objection Evidence Workspace (#5800)

**Route:** `/learn/municipal-property-tax-assessment-revision-evidence-workspace`  
**Module:** `src/features/municipalPropertyTaxRevisionWorkspace/`  
**Route Loader:** `src/learn/routes/municipal-property-tax-assessment-revision-evidence-workspace.js` (auto-discovered by `src/learn/LearnRoutes.jsx`)  
**Dataset Version:** `2026.12.30-v1`  

## 1. Purpose and Responsibility Boundaries

This module provides a plain-language, source-linked workspace helping residents understand municipal property tax assessment revisions, verify document provenance and version changes, spot stale or conflicting public disclosures, and organize a redacted objection evidence packet locally before visiting an official municipal office.

**Explicit Non-Affiliation & Out-of-Scope Limits**
- Civic Help Setu is **not** affiliated with MCD, BBMP, BMC, LMC, any state government, or any tax tribunal.
- Civic Help Setu does **not** accept, file, approve, or transmit objections to any government authority.
- Civic Help Setu does **not** display live government case status or estimate unpublished fees, deadlines, rebate rates, or contact details.
- Private drafts stay in browser memory by default and are stored in `localStorage` only after explicit user opt-in and automatic sensitive-data redaction.

## 2. Relation to Existing Property Tax Guides

- `urban-property-tax-assessment-objection-rebate-guide` (#7277): Focuses on formula estimation, category correction, rebates, and payment receipt reconciliation.
- `municipal-property-tax-owner-name-correction-and-assessment-objection-guide`: Lightweight checklist and local source tracker for owner name correction.
- **`municipal-property-tax-assessment-revision-evidence-workspace` (#5800)**: Adds strict multi-jurisdiction record indexing, document provenance & version diffs, superseded/withdrawn states, auditable non-live event history, role-aware submission review with duplicate detection, bilingual (`en`/`hi`) plain-language UX, accessible coverage summaries, and interrupted-session draft recovery.

## 3. Data Ownership, Schema, and Unavailability Policy

| Artifact | Owner / Maintainer | Update Cadence | Verification Rule |
| --- | --- | --- | --- |
| Authorities & Locations (`AUTHORITIES`, `LOCATIONS`) | Civic Help Setu Municipal Governance Maintainers | Quarterly (90 days) | Must match official state/ULB administrative scope; no cross-authority mixing |
| Responsible Offices (`OFFICES`) | Civic Help Setu Municipal Governance Maintainers | Quarterly (90 days) | Leave `helplinePhone`, `helplineEmail`, and `officeHours` as `null` when not verified |
| Source Documents (`SOURCE_DOCUMENTS`) | Source Verification Reviewers | Within 15 days of verified circular change | Must use `https://` official portal URLs; `superseded` requires `supersededById`; `withdrawn` requires `withdrawnReason` |
| Assessment Records (`ASSESSMENT_RECORDS`) | Source Verification Reviewers | Quarterly or upon circular revision | Unpublished fields remain `null` and listed in `unavailableFields` (never estimated) |
| Audit Timeline (`STATUS_HISTORY_EVENTS`) | Editorial Reviewers / Admins | Append-only on every catalog or review change | Must set `isLiveGovernmentStatus: false`, valid ISO timestamp, and `sourceAttribution` |

## 4. Source Verification & Freshness Thresholds

- **Fresh:** Verified within `0–150` days of the reference date.
- **Review Due Soon:** `151–180` days since `lastVerifiedAt`.
- **Stale:** Over `180` days since `lastVerifiedAt` — displayed with an explicit warning and escalation guidance.
- **Unverified Date:** Missing or invalid verification date — displayed as `Unavailable — not published in verified source`.
- **Conflicting:** Paired disclosures disagree on a requirement (for example, online vs in-person filing) — highlighted with an alert asking residents to confirm directly with the responsible office.

## 5. Role-Aware Review & Duplicate Detection

The **Admin Review** tab demonstrates client-side moderation rules (no remote database write):
- **Citizen:** Can validate and stage public-source update submissions only.
- **Reviewer / Editor:** Can flag duplicates, request clarification, or reject submissions.
- **Administrator:** Full transition permissions including approving guidance into review history or reopening closed entries.
- **Duplicate detection:** Scoped strictly within the same `authorityId` using (1) canonical notice code key, (2) deterministic FNV-1a content fingerprint, and (3) normalized title token Jaccard similarity (`>= 0.65`). Notices from different municipalities are never merged.

## 6. Privacy-by-Design Controls

- Prohibited input keys (Aadhaar, PAN, phone, email, bank account, IFSC, UPI, OTP, password, PID/UPIC/PTIN/Khata/Deed numbers, full addresses/unit numbers) are blocked in submission objects and redacted in free-text fields via `redactSensitiveText()`.
- Reuses `minimizeForExternal` (`src/utils/dataMinimization.js`) and `sanitizePlainText` / `safeHttpUrl` (`src/utils/safeContent.js`).
- CSV exports redact text and neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Quick Clear / Safe Exit** immediately wipes the `localStorage` draft (`chs_property_tax_revision_workspace_v1`) and resets in-memory state.
- Fixtures contain **zero** real citizen personal data, credentials, or fabricated phone numbers.

## 7. Maintenance Responsibilities

1. Re-verify every `officialPortalUrl` and `sourceUrl` every 90 days and update `lastVerifiedAt` and `WORKSPACE_META.referenceDate`.
2. When a municipal circular replaces an earlier one, keep the older entry as `documentState: 'superseded'` with `supersededById` populated and record a `notice_superseded` event in `STATUS_HISTORY_EVENTS`.
3. When a temporary camp or notice ends, mark it `documentState: 'withdrawn'` with a plain-language `withdrawnReason` and record a `notice_withdrawn` event.
4. Run all automated checks before merging: `npm run lint`, `npm run lint:security`, targeted Vitest suites, `npm run contracts:check`, and `npm run build`.

## 8. Manual Validation Checklist

- [ ] **Mobile layout (320px–430px):** No horizontal page overflow; filter grids stack cleanly; tables scroll inside `.mptx-table-wrap`.
- [ ] **Keyboard-only use:** Every tab switches with `ArrowRight`, `ArrowLeft`, `Home`, `End`; all buttons/inputs/checkboxes show visible `:focus-visible` outlines.
- [ ] **Screen-reader labels:** Single `<h1>`, proper `role="tablist"`/`tabpanel`, explicit `<label htmlFor>` associations, `role="alert"` on errors/conflicts/offline banner, `aria-live="polite"` status announcements, and companion tables for visual summaries.
- [ ] **External-link safety:** All official links use `https://`, `target="_blank"`, and `rel="noopener noreferrer"`; non-HTTPS or credentialed URLs are stripped.
- [ ] **Source freshness & honesty:** Stale (>180d), conflicting, superseded, withdrawn, and unavailable fields render clearly with escalation guidance and zero invented values.
- [ ] **Print & export safety:** Print view hides navigation/action chrome cleanly; `.txt`, `.json`, and `.csv` exports contain redacted content only.
- [ ] **Offline / interrupted session:** Disconnecting triggers the offline banner; opting into local draft saving allows resuming after page reload, and Quick Clear removes saved data.
