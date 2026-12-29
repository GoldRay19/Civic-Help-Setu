# Telecom Complaint Escalation & Network Outage Evidence Workbench (`#6078`)

- **Issue:** `#6078` — `[NSOC26][level3][feature] Telecom Complaint Escalation and Network Outage Evidence Workbench`
- **Route:** `/learn/telecom-complaint-outage-workbench` (auto-discovered via [`src/learn/routes/telecom-complaint-outage-workbench.js`](../src/learn/routes/telecom-complaint-outage-workbench.js) — zero edits to `src/App.jsx`, `Navbar.jsx`, or `Services.jsx`).
- **Feature Module:** [`src/features/telecomComplaintOutageWorkbench/`](../src/features/telecomComplaintOutageWorkbench/)

## Distinct Scope & Repository Reuse

Existing telecom routes remain untouched and cross-linked inside the workbench:

- `/learn/telecom-outage-planner` — single-case intermittent outage log with local redacted PNG previews (this workbench reuses `duration` and `indiaNow` from `src/features/telecomOutage/plan.js`).
- `/learn/3163-telecom-complaint-escalation` — provider/circle escalation route overview.
- `/learn/telecom-tower-permission-register` — tower siting, Right-of-Way, and EMF notice register (`#6127`).
- `/learn/public-utility-outage-correlation-dashboard` — multi-utility outage correlation (`#6963`).

This workbench adds:
1. **Billing dispute evidence organizer** (unauthorized VAS, roaming/data charges, post-disconnection billing, outage-period rental disputes, duplicate payments) with offline document readiness tracking.
2. **Structured source-provenance registry & change management** with freshness thresholds (`90`-day aging / `180`-day stale), duplicate detection, conflict flagging, amendment archiving (`superseded` + `versionHistory[]`), local role-guarded reviewer controls, and redacted auditable change history.
3. **Jurisdiction-separated escalation routes** keeping **National**, **State / Telecom Circle (LSA)**, **District**, **Municipal / Local Body**, and **Agency / Provider** boundaries distinct.
4. **Consent-gated versioned `localStorage` draft recovery**, multilingual-ready `en`/`hi` strings, offline notice, low-bandwidth compact mode, and redacted `.txt` / `.csv` (formula-injection safe) / `.json` / printable summaries.

## Reused Utilities & Dependencies

Zero new npm dependencies were added. Reuses:
- `src/features/telecomOutage/plan.js` (`duration`, `indiaNow`)
- `src/data/jurisdictions.js` (`INDIAN_STATES_AND_UTS`)
- `src/utils/dataMinimization.js` (`minimizeForExternal`, `redactPersonalData`, `redactSecrets`, `stripUrlForSharing`)
- `src/utils/formDraft.js` (`isFormDirty`)
- `src/utils/printHtml.js` (`fillTextPrintWindow`, `PETITION_PRINT_BODY_STYLE`)
- `src/components/common/StandardPageHeader.jsx`
- `src/components/common/AsyncStatePanel.jsx` (`AsyncStateContainer`)

## Authoritative Sources & Integrity Boundaries

Only vetted HTTPS `.gov.in` URLs already referenced in this repository are listed as authoritative pointers:

| Source Ref | Portal | Role | Notes |
| --- | --- | --- | --- |
| `TRAI-REG-07-2026` | `https://www.trai.gov.in/sites/default/files/2026-11/Regulation_02112026.pdf#page=1` | TRAI Fourth Amendment (07 of 2026), effective `2026-12-02` | Substitutes Reg 9(3) appeal period from 30 days to 15 days. Last checked `2026-12-26`. |
| `TRAI-FAQ-COMPLAINT` | `https://www.trai.gov.in/faqcategory/complaint` | TRAI complaint FAQ | **Flagged `conflicting`**: still displays 30 days vs. 15-day Fourth Amendment. Last checked `2026-12-26`. |
| `DOT-AR-2024-25-7.2.2` | `https://www.dot.gov.in/static/uploads/2025/07/ede9c96ddd5253a339f3c6f4cabbcc7d.pdf#page=260` | DoT Annual Report 2024–25 §7.2.2 | Facilitator role after provider-level stages are exhausted. Last checked `2026-12-26`. |
| `DARPG-CPGRAMS` | `https://pgportal.gov.in/` | CPGRAMS public grievance portal | Central grievance route where DoT facilitation applies. Last checked `2026-12-26`. |
| `DCA-NCH-1915` | `https://consumerhelpline.gov.in` | National Consumer Helpline | Consumer deficiency-in-service guidance. Last checked `2026-12-19`. |
| `DCA-EJAGRITI` | `https://e-jagriti.gov.in` | e-Jagriti consumer commissions portal | District/State/National filing portal; verify fees & jurisdiction on-portal. Last checked `2026-12-19`. |
| `DOT-SANCHAR-SAATHI` | `https://sancharsaathi.gov.in` | Sanchar Saathi (Chakshu) | Suspected telecom fraud boundary (distinct from outages/billing). Last checked `2026-12-19`. |

Illustrative `state`, `municipal`, and `agency` records carry `isSyntheticExample: true` with invented reference IDs to demonstrate `stale`, `incomplete`, and `unavailable` states without fabricating official contacts, deadlines, or fees.

## Privacy & Non-Authority Guarantees

- Civic Help Setu is not a government authority, regulator, telecom provider, or consumer commission. It files no complaints and guarantees no outcomes.
- No passwords, OTPs, SIM PIN/PUK, full account/docket numbers, full CDRs, bank/UPI/card numbers, IFSC codes, Aadhaar, PAN, or personal phone/email values are required or retained in logs/exports.
- Docket and protest references are masked to the last 4 alphanumeric characters (`••••XXXX`).
- All user-entered outage logs, tickets, billing disputes, and notes carry `sourceType: 'user_note'` and `isOfficialStatus: false`.
- The `resident` / `reviewer` selector is a local client-side workflow guard only — not server-side authentication.

## Verification Commands

```bash
npx vitest run src/features/telecomComplaintOutageWorkbench/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/telecomComplaintOutageWorkbench/ src/learn/routes/telecom-complaint-outage-workbench.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/telecomComplaintOutageWorkbench/ src/learn/routes/telecom-complaint-outage-workbench.js
npm run build
```
