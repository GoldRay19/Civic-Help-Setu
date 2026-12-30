# Consumer Commission E-Filing Readiness and Case Progress Assistant (`#6900` / `#6920`)

> **Update (`#6920`):** Extends the existing `#6900` workflow in place instead of duplicating routes — hardening spaced case-ID redaction, `customRuleTitle` storage redaction, allowlisted storage choices, CSV metadata sanitization, future-date freshness/chronology edge cases, incomplete custom-notification warnings, plain-language territorial status labels, session-only storage notices, invalid reference-date alerts, validation summary jump links, full `aria-describedby` wiring, decoupled checklist label/link accessibility, point-of-use official source links across finding/tier/checklist cards, and explicit legacy/conflicting source link labels.

## Overview & Route Architecture
- **Auto-discovered route:** `/learn/consumer-commission-efiling-readiness`
  - Registry file: [`src/learn/routes/consumer-commission-efiling-readiness.js`](../src/learn/routes/consumer-commission-efiling-readiness.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, so shared files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` are untouched).
- **Feature directory:** [`src/features/consumerCommissionEfilingReadiness/`](../src/features/consumerCommissionEfilingReadiness/)
  - `schema.js` — Constants and strict validators for ISO calendar dates, rupee consideration inputs, decision inputs, local case-progress entries, source-correction drafts, and source records.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, adding redaction for OTP/PINs, card-like digits, bank account numbers, IFSC, UPI handles, street/flat/ward addresses, and both hyphen/slash and space-separated consumer commission case/filing/diary/complaint/NCH/e-Jagriti reference IDs; also enforces HTTPS-only URLs, strips query/fragment strings from shared links, and neutralizes CSV formula injection.
  - `catalog.js` — Official statutory and portal references (`official_reference`), historical and active pecuniary limits (`CPA 2019` enacted vs `G.S.R. 912(E)`), Rule 7(2) fee table (`G.S.R. 606(E)`), 10 State/UT profiles + fallback, central/state/district/local-body hierarchy, dispute-specific checklist items, 12 official process stages & status explanations, safe escalation ladder, glossary, and explicit edge-case entries (`superseded`, `unavailable`, `stale`, `conflicting`, `incomplete`).
  - `engine.js` — Pure logic for source-freshness evaluation (`>180 days` stale detection, future verification-date handling, missing metadata/URL detection, superseded/unavailable/conflicting handling), pecuniary/territorial/fee/limitation checks (leap-year safe 2-year Sec. 69 calculation, future cause-of-action chronology detection, conflicting-date flagging, near-limit 10% warning, multiple-OP Sec. 34(2)(b) permission caveat, optional user-entered newer notification with incomplete-rule warnings), plain-language territorial status labels, point-of-use finding/tier source attachment, document readiness progress, status explanations, redacted text summaries, formula-safe CSV export (with metadata redaction), and sanitized correction drafts.
  - `storage.js` — Offline-first `localStorage` persistence (`chs_consumer_efiling_readiness_v1`) with automatic pre-save redaction (including `customRuleTitle`), choice allowlists, schema-version guard, corrupt-JSON recovery, storage-availability probe (`isPersistentStorageAvailable`), and safe in-memory fallback when browser storage is blocked.
  - `AssistantPanels.jsx` — Accessible UI sub-panels: point-of-use `SourceLinkCard` (with dashed edge-case styling and explicit legacy/unavailable/conflicting link wording) and `CompactSourceLine`, document checklist (decoupled `<label>` and external official provenance links) & redacted draft builder, process stage explorer & private case-progress log with full `aria-describedby` error wiring, safe escalation pathways, filterable sources & freshness directory, source-correction draft generator, and glossary.
  - `ConsumerCommissionEfilingReadiness.jsx` — Main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `ErrorState`), keyboard-navigable WAI-ARIA `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`, focusable `tabpanel`), offline banner, session-only storage notice, invalid reference-date alert, validation error summary jump links, point-of-use provenance links inside every finding and authority-tier card, retryable error recovery, privacy redaction live notice, and non-government disclaimer.
  - `workspace.css` — Mobile-first responsive CSS with WCAG AA contrast tokens, `:focus-visible` outlines, 44px minimum touch targets, non-color-only freshness badges, dashed edge-case cards, `overflow-wrap: anywhere` URL wrapping, `prefers-reduced-motion`, and `@media print`.

## Data Flow & Privacy Safeguards
```text
Browser Form Inputs (state, consideration, dates, checklist, notes)
        │
        ▼
  schema.js validation  ──► inline field errors (role="alert")
        │
        ▼
  engine.js (pure logic, zero network calls)
        │
        ▼
  privacy.js redaction (reuses dataMinimization.js + safeContent.js)
        │   masks Aadhaar, PAN, phone, email, OTP, bank/IFSC/UPI,
        │   card numbers, GPS coords, addresses, case/filing IDs
        ▼
  storage.js (browser localStorage ONLY — or in-memory fallback)
        │
        ▼
  User-initiated local copy / download (.txt, .csv, .md) / print
```
- **Zero server submission:** Nothing typed or checked in this workspace is sent to any Civic Help Setu backend, analytics endpoint, or government portal.
- **No public exposure:** Sensitive submissions cannot appear publicly because the feature stores sanitized notes strictly on the user's device.
- **Export hygiene:** Shared URLs strip query strings and fragments (`safeShareableHttpsUrl`), only HTTPS URLs are rendered as clickable links (`safeHttpsUrl`), and CSV cells neutralize leading formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Source Maintenance & Freshness Policy
Every source record carries: `issuingAuthority`, `url`, `lastVerifiedDate`, `applicableGeography`, `ruleVersion`, `dataStatus`, and `dataKind`.
- **Review cadence:** Re-verify official URLs, e-Jagriti onboarding notices, and Gazette amendments every **90–180 days**.
- **Stale threshold:** Any `verified` entry older than `180` days relative to the reference date automatically renders a `Stale` warning with its exact age in days.
- **Legacy & edge-case transparency:**
  - `src-edaakhil-legacy` (`superseded`) and `src-confonet-legacy` (`unavailable`) reflect the 2025-01-01 consolidation into `e-Jagriti` and the unreachable checks recorded on `2026-12-11`.
  - `src-state-stale-example` (`2026-04-15`), `src-conflict-example`, and `src-incomplete-local-example` are flagged `dataKind: 'illustrative_edge_case'` so stale, conflicting, and incomplete data are never hidden or silently guessed.
- **Never delete caveats or fabricate URLs:** State commission URLs and local registry PDF-size/fee-mode circulars are marked unverified until confirmed directly from official notices.

## Correction Reporting Process
1. Open the **Report Gap** tab inside the assistant.
2. Select the discrepancy type (stale link, conflicting rule, missing state notice, accessibility issue, or wording clarification).
3. Enter a brief factual description and optional official HTTPS URL — sensitive identifiers are redacted automatically before draft generation.
4. Copy or download the sanitized Markdown draft and open an issue in the repository tracker (the workspace never transmits the report automatically).

## Scope, Assumptions & Limitations
1. **Information and navigation aid only:** Civic Help Setu is not a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome.
2. **No live portal queries:** Case-progress tracking is a private manual log. Always check live status, cause lists, and orders directly on `https://e-jagriti.gov.in/` or with the commission registry.
3. **Consideration paid vs compensation:** Pecuniary jurisdiction and Rule 7(2) fees strictly use actual consideration paid (not compensation claimed). Unfair-contract disputes route directly to State (≤ ₹10 crore) or National (> ₹10 crore) Commissions under Sections 47 and 58.
4. **Limitation & condonation:** Section 69 sets a 2-year limitation period. Pre-litigation portals (NCH 1915) do not automatically pause limitation; condonation for sufficient cause is discretionary.
5. **State/local variations:** Language rules, bench assignments, Jammu & Kashmir (UT) transitional circulars, PDF upload limits, physical copy counts, and payment gateways vary locally and must be confirmed with the competent registry.

## Official Sources Reviewed
- e-Jagriti Unified Portal: `https://e-jagriti.gov.in/` (consolidated e-Daakhil, CONFONET, NCDRC CMS, OCMS effective `2025-01-01`; verified `2026-12-30`)
- Department of Consumer Affairs — Consumer Protection Acts & Rules: `https://consumeraffairs.gov.in/pages/consumer-protection-acts` (`2026-12-11` / E-Commerce Rules `2026-12-30`)
- India Code — Consumer Protection Act, 2019: `https://www.indiacode.nic.in/` (`2026-12-11`)
- National Consumer Helpline (NCH 1915): `https://consumerhelpline.gov.in/` (`2026-12-11`)
- NCDRC: `https://ncdrc.nic.in/` (`2026-12-11`)
- NALSA / DLSA: `https://nalsa.gov.in/` (`2026-12-11`)

## Verification Commands
```bash
npx vitest run src/features/consumerCommissionEfilingReadiness src/learn/LearnRoutes.test.jsx
npx eslint src/features/consumerCommissionEfilingReadiness src/learn/routes/consumer-commission-efiling-readiness.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/consumerCommissionEfilingReadiness src/learn/routes/consumer-commission-efiling-readiness.js
npm run build
```
