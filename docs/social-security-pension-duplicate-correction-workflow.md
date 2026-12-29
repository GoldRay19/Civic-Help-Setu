# Social Security Pension Duplicate Beneficiary & Data Correction Workflow (#7295)

## Overview

The **Social Security Pension Duplicate Beneficiary and Data Correction Workflow** is mounted at:

`/learn/social-security-pension-duplicate-correction-workflow`

It provides a reusable, responsive, jurisdiction-aware civic-service workflow covering:

- **Suspected duplicate record reporting** (self-duplicate, overlapping dual-scheme draw, wrong Aadhaar/bank linkage, ghost/deceased active entry)
- **Identity & bank/NPCI DBT data correction** (name/DoB mismatch, bank account/IFSC, NPCI single-active-account mapper consent, eKYC)
- **Pension hold resolution** (duplicate flag, missing/rejected Jeevan Pramaan Digital Life Certificate, PFMS/NPCI validation error, erroneous deceased/ineligible status)
- **Secure verification routes & appeal paths** (Gram Panchayat/ULB/VAO/BDO → DSWO/Collector → EPFiGMS / RBI CMS / CPGRAMS 21-day SLA & 30-day appeal → RTI ₹10 / 30-day statutory route)
- **OTP & fraud safety warnings** (never share OTP/PIN/CVV/password, official domain verification, emergency helpline **1930** + `cybercrime.gov.in`)
- **Dual experiences**: Citizen Workflow + local browser-simulation **Administrator Data Maintenance Console** (source freshness KPIs, validated HTTPS metadata overrides, citizen data-gap triage queue, CWE-1236 formula-safe audit CSV preview, revert/reset)

> **Independent Informational Platform Notice:** Civic Help Setu is NOT affiliated with any government ministry, NSAP, EPFO, UIDAI, NPCI, PFMS, or bank. It does **not** access live pension status, guarantee outcomes, or transmit personal data to any server.

## Files Added (Strict Scope — Zero Shared Files Modified)

The route is auto-discovered via `import.meta.glob('./routes/*.js')` in `src/learn/LearnRoutes.jsx`. No existing files (including `App.jsx`) were edited.

- `src/learn/routes/social-security-pension-duplicate-correction-workflow.js`
- `src/features/socialSecurityPensionWorkflow/schema.js`
- `src/features/socialSecurityPensionWorkflow/privacy.js`
- `src/features/socialSecurityPensionWorkflow/storage.js`
- `src/features/socialSecurityPensionWorkflow/catalog.js`
- `src/features/socialSecurityPensionWorkflow/engine.js`
- `src/features/socialSecurityPensionWorkflow/translations.js`
- `src/features/socialSecurityPensionWorkflow/workspace.css`
- `src/features/socialSecurityPensionWorkflow/CitizenPanels.jsx`
- `src/features/socialSecurityPensionWorkflow/AdminPanel.jsx`
- `src/features/socialSecurityPensionWorkflow/SocialSecurityPensionWorkflow.jsx`
- `src/features/socialSecurityPensionWorkflow/privacyAndSchema.test.js`
- `src/features/socialSecurityPensionWorkflow/engine.test.js`
- `src/features/socialSecurityPensionWorkflow/SocialSecurityPensionWorkflow.test.jsx`
- `src/features/socialSecurityPensionWorkflow/SocialSecurityPensionWorkflow.ssr.test.jsx`
- `docs/social-security-pension-duplicate-correction-workflow.md`

## Assumptions & Transparent Limitations

1. **No live status integration:** The tool cannot query NSAP, SSPY, Seva Sindhu, TNeSevai, Delhi e-District, EPFO, PFMS, or NPCI mapper databases. All verification steps link directly to official `https://` portals.
2. **Traceable central baselines vs. state variation:** Central rules verified on `2026-12-29` (CPGRAMS 21-day disposal / 30-day appeal, RTI ₹10 fee / BPL exempt / 30-day response / 48-hour life & liberty, UIDAI ₹75 demographic / ₹125 biometric / free online PoI/PoA through `2027-06-14` / free Aadhaar App email promo through `2026-12-31`, NPCI free bank seeding and "latest mandate wins" rule) are tagged `[VERIFIED]`. State-specific top-up amounts, kiosk service fees, and Right to Services SLAs are tagged `[STATE_VARIES]` or `[UNAVAILABLE]` instead of inventing values.
3. **Time-bound rule expiry:** Sources and fees with a `validUntil` ISO date automatically transition to `[EXPIRED]` when evaluated past that date.
4. **Privacy by design:** No document upload fields exist. Disallowed upload/credential keys (`aadhaarPdf`, `ppoCopy`, `otp`, `mpin`, `pin`, `cvv`, `password`, etc.) are stripped by `stripDisallowedUploadKeys()`. Text inputs, exports, duplicate-report previews, gap reports, and local drafts pass through `redactWorkflowText()` reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
5. **Consent-gated storage:** Citizen draft persistence is **off by default** and writes zero data to `localStorage` without explicit consent, falling back cleanly to memory if browser storage is blocked.
6. **Local-only Admin simulation:** The Administrator Data Maintenance Console operates solely on local browser state for QA and maintenance review; it never alters repository files or live government portals.

## Content-Update & Source-Verification Process

1. Re-verify every entry in `OFFICIAL_SOURCES` in `catalog.js` at least every **90 days** (`SOURCE_STALE_AFTER_DAYS = 90`). Verified records older than 90 days automatically downgrade to `[UNVERIFIED]`.
2. Re-check any `validUntil` promotional deadlines (for example `2026-12-31` and `2027-06-14`) directly on the official issuing portal.
3. Update `lastVerified` (`YYYY-MM-DD`) and `DEFAULT_REFERENCE_DATE` only after inspecting the live official source.
4. Ensure every URL remains valid `https://` without embedded credentials and every catalog item keeps valid `sourceIds` references (enforced by `privacyAndSchema.test.js`).
5. Run targeted Vitest suites, `npm run lint:security`, and `npm run build` before opening or merging a PR.
