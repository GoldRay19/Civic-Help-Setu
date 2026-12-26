# Public Telecom Tower Permission Notice & Community Information Register

Issue: #6127 (`feat/6127-telecom-tower-permission-register`)

Route: `/learn/telecom-tower-permission-register` (auto-discovered via [telecom-tower-permission-register.js](../src/learn/routes/telecom-tower-permission-register.js) — no edits to `src/App.jsx`, `Navbar.jsx`, or backend rules required).

## Purpose & Civic Boundaries

Civic Help Setu is an independent civic-information platform. This module helps residents:

- Discover authoritative national Department of Telecommunications (DoT) portals.
- Keep **National**, **State / UT**, **District**, **Municipal / Local Body**, and **Agency-specific** telecom tower notices separate and clearly labelled.
- Spot **stale**, **unverified**, **unavailable**, **superseded**, **conflicting**, and **incomplete** entries.
- Follow a plain-language evidence checklist (required vs. optional items) with a redacted printable summary.

It must **not** impersonate a government authority, submit applications, determine legality or eligibility, fabricate fees/deadlines/approvals/contacts, or present user-entered notes as official status.

## Module Architecture

| File | Responsibility |
| --- | --- |
| `src/learn/routes/telecom-tower-permission-register.js` | Conflict-free route registration auto-loaded by `src/learn/LearnRoutes.jsx`. |
| `src/features/telecomTowerPermissionRegister/catalog.js` | Verified national portal pointers, jurisdiction taxonomy, plain-language glossary, guided journey steps, multilingual-ready `I18N_MESSAGES` (`en`, `hi` starter), and explicitly marked synthetic sample notices. |
| `src/features/telecomTowerPermissionRegister/privacy.js` | Wraps `src/utils/dataMinimization.js` and adds OTP, password, IFSC, bank, Aadhaar, PAN, phone, email, and HTTPS URL checks. |
| `src/features/telecomTowerPermissionRegister/registerEngine.js` | Pure validation, jurisdiction boundary checks, freshness/expiry evaluation, duplicate detection, site-conflict detection, amendment versioning, role permission guards, user-note isolation, chronology builder, auditable change history, and redacted printable summary export. |
| `src/features/telecomTowerPermissionRegister/storage.js` | Versioned `localStorage` draft persistence with graceful degradation. |
| `src/features/telecomTowerPermissionRegister/register.css` | Responsive, high-contrast, keyboard-focus, low-bandwidth compact, and `@media print` styling reusing app CSS variables. |
| `src/features/telecomTowerPermissionRegister/TelecomTowerPermissionRegister.jsx` | Accessible tabbed UI reusing `StandardPageHeader`, `AsyncStateContainer`, and `fillTextPrintWindow`. |

## Dependencies

No new npm dependencies were added. Reuses existing repository utilities (`src/utils/dataMinimization.js`, `src/utils/formDraft.js`, `src/utils/printHtml.js`) and UI components (`src/components/common/StandardPageHeader.jsx`, `src/components/common/AsyncStatePanel.jsx`).

## Verified Authoritative Sources

| Portal | URL | Role | Verification Policy |
| --- | --- | --- | --- |
| Department of Telecommunications (DoT) | `https://dot.gov.in` | National telecom policy & Telecommunications (Right of Way) Rules, 2024 | Portal domain confirmed; check exact gazette PDFs & amendments directly. |
| GatiShakti Sanchar | `https://gatishaktisanchar.gov.in` | Centralised Right of Way (RoW) portal ecosystem | Portal domain confirmed; state/local integration, fees, and timelines must be confirmed on-portal. |
| Tarang Sanchar | `https://tarangsanchar.gov.in` | Public tower location & EMF compliance / TERM Cell test portal | Portal domain confirmed; confirm current test procedure/fee on-portal. |

*Notice: Illustrative municipal/district/state/agency records in `SAMPLE_NOTICES` are marked `isSyntheticExample: true` and contain invented references with zero personal data.*

## Data Integrity & Maintenance Checklist

1. **Re-verification window**: Records older than `AGING_AFTER_DAYS` (90 days) are marked `aging`; records older than `STALE_AFTER_DAYS` (180 days) are flagged `stale` and lose authoritative-verified status.
2. **Amendments**: Never delete or overwrite a prior notice version. Use `publishAmendmentVersion` so the prior entry moves into `versionHistory` and is marked `superseded`.
3. **Jurisdiction boundaries**: Municipal, ward, panchayat, and district notices must not be filed under `national`.
4. **Role separation**: Only `reviewer` actions append reviewer notes or alter `verificationStatus`. This client-side role switch is a local workflow guard, not server-side authentication.
5. **User notes**: Always store citizen observations via `createUserNote`, which enforces `sourceType: 'user_note'` and `isOfficialStatus: false`.
6. **Personal data**: Never add real names, phone numbers, emails, Aadhaar/PAN, OTPs, passwords, bank numbers, or exact apartment addresses to fixtures, screenshots, or logs.

## Running Verification Tests

```bash
npx vitest run src/features/telecomTowerPermissionRegister/ src/learn/LearnRoutes.test.jsx
npm run lint:security
npm run build
```
