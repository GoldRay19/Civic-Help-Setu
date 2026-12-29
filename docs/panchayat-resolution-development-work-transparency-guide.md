# Panchayat Resolution and Local Development Work Transparency Portal Guide (`#7495`)

## Route & Conflict-Free Registration
- **URL:** `/learn/panchayat-resolution-development-work-transparency-guide`
- **Auto-discovered route file:** [`src/learn/routes/panchayat-resolution-development-work-transparency-guide.js`](../src/learn/routes/panchayat-resolution-development-work-transparency-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`.
  - **Zero edits** are required to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or shared locale JSON files.
- **Related existing Civic Help Setu guides (cross-linked, not duplicated):**
  - `/learn/social-audit-finding-follow-up-corrective-action-register`
  - `/learn/forest-rights-claim-status-gram-sabha-guide`
  - `/learn/municipal-budget-ward-works-expenditure-tracking-explorer`
  - `/learn/public-procurement-contract-award-transparency-tool`
  - `/learn/rti-application-transfer-first-appeal-checklist`
  - `/learn/civic-grievance-redaction-assistant`

## Scope & Non-Impersonation Policy
This tool is strictly an **informational navigation and record-tracing guide**. It does **not**:
- host official Gram Sabha minutes, resolutions, or eGramSwaraj data feeds,
- confirm work completion, financial accuracy, fraud, or legal liability,
- file grievances or RTI requests on a resident's behalf, or
- transmit personal data or reports off the user's device.

Urgent physical safety threats or retaliation direct residents to `112`, local police, and DLSA free legal aid (`https://nalsa.gov.in/`).

## Module Architecture
| File | Responsibility |
| --- | --- |
| `src/learn/routes/panchayat-resolution-development-work-transparency-guide.js` | Conflict-free Learn route auto-discovery entry. |
| `src/features/panchayatResolutionTransparencyGuide/schema.js` | Governance tiers, jurisdiction/schedule-area/resolution enums, review states, freshness thresholds, and strict structural validators enforcing `officiallyConfirmed: false` and stream separation. |
| `src/features/panchayatResolutionTransparencyGuide/privacy.js` | Allowlisted HTTPS-only official URL validator, PII/credential/job-card/GPS/name detector & redactor, masked reference & minimal reporter tag validators, and CWE-1236 CSV neutralization. |
| `src/features/panchayatResolutionTransparencyGuide/catalog.js` | 12 state/UT Panchayat Raj profiles (including PESA / Fifth Schedule notes & rule-confidence tags), 6 work categories, 8-stage resolution-to-completion lifecycle, 22 official HTTPS sources (explicitly covering verified, aging, stale, incomplete, conflicting, and unavailable states), checklist items, illustrative samples, escalation ladder, cross-links, and glossary. |
| `src/features/panchayatResolutionTransparencyGuide/engine.js` | Deterministic freshness & review-state evaluation, jurisdiction/authority resolver, source filtering, conflict detection between official reference logs and linked unverified community reports, review queue aggregation, non-transmitted correction draft builder, and separated JSON/CSV/TXT exports. |
| `src/features/panchayatResolutionTransparencyGuide/storage.js` | Versioned browser `localStorage` (`chs.panchayat_resolution_transparency_guide.v1`) with strictly separated buckets (`officialRefEntries` vs. `communityReports`), schema re-validation & PII re-redaction on load/save, corrupt-payload recovery, and SSR/private-mode memory fallback. |
| `src/features/panchayatResolutionTransparencyGuide/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/panchayatResolutionTransparencyGuide/TransparencyPanels.jsx` | Modular accessible UI panels including `SourceProvenanceCard`, configurable workflow builder, checklist + conflict matrix, source directory, two-stream tracker/reports panel, correction draft builder, escalation ladder, and glossary. |
| `src/features/panchayatResolutionTransparencyGuide/PanchayatResolutionTransparencyGuide.jsx` | Main accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tablist navigation, live region announcements, offline detection, English/Hindi switch, compact/print toggle, and loading/error/retry states. |
| `src/features/panchayatResolutionTransparencyGuide/workspace.css` | Mobile-first responsive CSS with high-contrast `:focus-visible`, visual separation for unverified community reports, `prefers-reduced-motion`, and `@media print`. |

## Strict Separation & Provenance Model
```text
Stream A — Official Reference Logs (officialRefEntries)
  • Provenance: user_logged_reference OR illustrative_sample
  • officiallyConfirmed: ALWAYS false (client-side only)
  • Compared against linked community reports ONLY for conflict flagging

Stream B — Unverified Community Observations (communityReports)
  • Provenance: unverified_community_report (locked by schema & storage)
  • reviewState: unverified_pending_official_check (locked)
  • officiallyConfirmed: ALWAYS false
  • Minimal reporter tag (blank defaults to "Anonymous resident"; rejects phone/email/IDs)
  • NEVER merged into official record totals or displayed as confirmed fact
```

## Source Freshness & Review States
Evaluated deterministically by `evaluateSourceFreshness(source, referenceDate)`:
- `verified` (`≤ 90 days`) → `approved_current`
- `aging` (`91–180 days`) → `recheck_recommended` (caution banner shown)
- `stale` (`> 180 days`, e.g., `src-up-prd-stale`) → `review_overdue`
- `incomplete` (missing `lastVerifiedDate`, e.g., `src-od-pr-incomplete`) → `pending_verification`
- `conflicting` (portal discrepancies, e.g., `src-mp-darpan-conflict`) → `flagged_conflict`
- `unavailable` (intermittently unreachable, e.g., `src-br-portal-unavail`) → `source_unreachable`

Maintainers should re-verify official links at least every **180 days**, update `lastVerifiedDate` and `ruleVersion`, keep offline office fallback instructions accurate, and retain caution flags transparently rather than hiding incomplete or conflicting entries.

## Privacy & Security Safeguards
- **Allowlisted HTTPS-only official URLs** (`safeHttpsUrl`): rejects `http:`, embedded credentials, `localhost`, IPv4/IPv6 literals, URL shorteners, and non-allowlisted domains.
- **Automatic PII redaction** (`redactSensitiveText`): scrubs Aadhaar-like 12-digit IDs, PAN, email, UPI, phone numbers, 5+ decimal GPS coordinates, OTP/passwords/tokens, bank/IFSC codes, MGNREGA job card IDs, and labeled person names.
- **CSV Formula Neutralization (CWE-1236)**: prefixes values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
- **Zero unsafe DOM/HTML patterns**: passes `eslint.security.config.js` with `--max-warnings 0`.

## Automated Verification
```bash
npx vitest run src/features/panchayatResolutionTransparencyGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/panchayatResolutionTransparencyGuide src/learn/routes/panchayat-resolution-development-work-transparency-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/panchayatResolutionTransparencyGuide src/learn/routes/panchayat-resolution-development-work-transparency-guide.js
npm run build
```

## Manual Verification Checklist
1. Run `npm run dev` and open `/learn/panchayat-resolution-development-work-transparency-guide`.
2. Confirm `/learn` index lists **Panchayat Resolution and Local Development Work Transparency Portal Guide** and opens cleanly with a single `<h1>`.
3. On **Tab 1 (Authority & Workflow)**:
   - Switch **State / UT** to `Uttar Pradesh (UP)` and verify the rule-uncertainty notice appears.
   - Switch **Constitutional / Schedule Area** to `Fifth Schedule / PESA Area` for `Kerala (KL)` and verify the PESA uncertainty caution appears, then switch to `Madhya Pradesh (MP)` and verify the PESA checklist item and `src-pesa-tribal` source appear.
   - Switch **Resolution Type** to `Revised Estimate` and verify Stage 4 highlights and a revised-estimate notice appears.
4. Use keyboard (`ArrowRight`, `ArrowLeft`, `Home`, `End`) on the tablist to confirm accessible focus movement.
5. On **Tab 2 (Checklist & Conflicts)**: check items, reload page, verify persistence in `localStorage`.
6. On **Tab 3 (Official Sources)**: verify counts and badges for `Verified`, `Aging`, `Stale (>180 days)`, `Incomplete`, `Conflicting`, and `Unavailable`; search a non-matching term and click **Reset Source Filters**.
7. On **Tab 4 (Tracker & Reports)**:
   - Log an official reference in **Stream A** containing a sample phone/name in notes and confirm auto-redaction and `User-Logged Ref · Unconfirmed`.
   - Submit an unverified observation in **Stream B** linked to that same masked work reference and verify **Stream A** flags `Material Mismatch — Verify Officially` while **Stream B** stays separate and `Unverified — Pending Official Check`.
   - Click **Load Illustrative Samples**, **Export JSON (Separated)**, and **Export CSV (Safe)**.
   - Prepare a **Source Correction Report Draft** and verify `transmitted: false`.
8. On **Tab 5 (Escalation & Glossary)**: confirm all related Civic Help Setu `/learn/...` links resolve and glossary entries render clearly.
9. Toggle **हिन्दी** and **Compact / Print View**, and verify print preview hides navigation tabs and buttons cleanly.
