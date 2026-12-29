# Consumer Commission E-Filing Readiness & Case Defect Rectification Navigator (`#6077`)

- **Issue:** `#6077` — `[NSOC26][level3][feature] Consumer Commission E-Filing Readiness and Case Defect Rectification Navigator`
- **Route:** `/learn/consumer-commission-efiling-defect-navigator` (auto-discovered via [`src/learn/routes/consumer-commission-efiling-defect-navigator.js`](../src/learn/routes/consumer-commission-efiling-defect-navigator.js) — zero edits to `src/App.jsx`, `Navbar.jsx`, or `src/data/services.js`).
- **Feature Module:** [`src/features/consumerCommissionEfilingNavigator/`](../src/features/consumerCommissionEfilingNavigator/)

## Distinct Scope & Cross-Links (No Duplication)

Existing consumer routes remain untouched and are cross-linked inside the Summary tab:

- `/learn/workspaces/consumer-commission-filing` (`#3162`) — statutory arithmetic workbook. This navigator **reuses** its pure functions (`addYears`, `commissionFor`, `feeFor`, `limitVersionOn`, `FEE_TABLE_FROM`, `NEAR_LIMIT_SHARE`) directly without duplicating slabs or fee tables.
- `/consumer-facilitation-directory` (`#6133`) — facilitation centre coverage, appointments, and accessibility directory.
- `/learn/district-consumer-commission-case-status` (`#5553`) — read-only guide to accessing case status and cause lists.
- `/learn/consumer-complaint-evidence-preparation` — generic 20-item evidence checklist.

This navigator adds:
1. **Jurisdiction-separated e-filing readiness checklists** (`national`, `state`, `district`, `municipal`, `agency`) keeping authority rules strictly separated, with required-vs-optional tagging, plain-language steps, official terms, and progress tracking.
2. **Scrutiny defect notice & rectification tracker** (10 defect categories, required-vs-optional cure docs, duplicate detection, masked filing references `••••XXXX`, rectification status history) explicitly labeled as **User-entered note — NOT an official portal status**.
3. **Structured source-provenance registry & change management** with freshness thresholds (`90`-day aging / `180`-day stale), flags (`superseded`, `conflicting`, `incomplete`, `unavailable`, `stale`, `aging`, `unverified`, `synthetic_example`, `duplicate`), duplicate detection, local reviewer workflow guard, non-destructive amendment archiving (`versionHistory[]`), and redacted audit history.
4. **Evidence metadata index & dated chronology** (no file uploads) feeding the Section 69 two-year limitation check.
5. **Privacy, accessibility, multilingual readiness & offline resilience** — `en`/`hi` strings and glossary, low-bandwidth compact mode, offline notice, loading/empty/error/retry states, consent-gated versioned `localStorage` draft recovery, keyboard `tablist` navigation, and redacted `.txt`, formula-safe `.csv`, `.json`, and printable summaries.

## Reused Utilities & Dependencies

Zero new npm dependencies were added. Reuses:
- `src/data/recordWorkspaces/consumer-commission-filing.js` (`addYears`, `commissionFor`, `FEE_TABLE_FROM`, `feeFor`, `limitVersionOn`, `NEAR_LIMIT_SHARE`)
- `src/services/recordWorkspaceService.js` (`daysBetween`, `formatMoney`, `isIsoDay`, `parseMoney`)
- `src/data/jurisdictions.js` (`INDIAN_STATES_AND_UTS`)
- `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`)
- `src/utils/formDraft.js` (`isFormDirty`)
- `src/utils/printHtml.js` (`fillTextPrintWindow`, `PETITION_PRINT_BODY_STYLE`)
- `src/components/common/StandardPageHeader.jsx`
- `src/components/common/AsyncStatePanel.jsx` (`AsyncStateContainer`, `EmptyState`)

## Authoritative Sources & Integrity Boundaries

Only vetted HTTPS `.gov.in` / `.nic.in` URLs already referenced in this repository are cited:

| Source ID | URL | Verification / Flag |
| --- | --- | --- |
| `src-cpa-2019-act` | `https://indiacode.gov.in/` | Verified `2026-12-11` (CPA 2019 Sections 34, 47, 58, 69) |
| `src-act-2019-enacted-limits` | `https://indiacode.gov.in/` | `superseded` by `src-doca-rules-2021` (historical lineage only) |
| `src-doca-rules-2021` | `https://consumeraffairs.gov.in/pages/consumer-protection-acts` | Verified `2026-12-11` (G.S.R. 912(E); Rule 7(2) G.S.R. 892(E) / 606(E)) |
| `src-ejagriti-portal` | `https://e-jagriti.gov.in/` | Verified `2026-12-11` (`availabilityStatus: limited` — confirm live upload rules on portal) |
| `src-edaakhil-legacy` | `https://edaakhil.nic.in/` | Flagged `conflicting` & `superseded` by `src-ejagriti-portal` |
| `src-ncdrc-portal` | `https://ncdrc.nic.in/` | Verified `2026-12-11` |
| `src-nch-1915` | `https://consumerhelpline.gov.in/` | Verified `2026-12-19` (pre-litigation track) |
| `src-nalsa-15100` | `https://nalsa.gov.in/` | Verified `2026-12-11` (legal aid helpline 15100) |

Illustrative `state`, `district`, and `municipal` boundary placeholders carry `isSyntheticExample: true` to demonstrate `stale`, `incomplete`, and `unavailable` states without fabricating official contacts, deadlines, or fees.

## Privacy & Role Guard Boundaries

- Civic Help Setu is an independent civic-information platform; it does not file cases, adjudicate defects, give legal advice, or guarantee outcomes.
- Passwords, OTPs, PINs, CVVs, Aadhaar, PAN, Voter ID, passport numbers, IFSC codes, card numbers, bank account numbers, UPI IDs, emails, phone numbers, and full commission case numbers are blocked from inputs and redacted from logs/exports.
- The `resident` / `reviewer` selector is a local client-side workflow guard only — not server-side authentication.

## Verification Commands

```bash
npx vitest run src/features/consumerCommissionEfilingNavigator/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/consumerCommissionEfilingNavigator/ src/learn/routes/consumer-commission-efiling-defect-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/consumerCommissionEfilingNavigator/ src/learn/routes/consumer-commission-efiling-defect-navigator.js
npm run build
```
