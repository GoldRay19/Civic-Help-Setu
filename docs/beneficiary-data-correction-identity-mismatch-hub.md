# Government Scheme Beneficiary Data Correction and Identity Mismatch Hub (#7334)

## Overview

The **Beneficiary Data Correction and Identity Mismatch Hub** is a cross-scheme, jurisdiction-aware informational workflow mounted at `/learn/beneficiary-data-correction-identity-mismatch-hub`.

It helps citizens resolve mismatches across **name**, **date of birth (DoB)**, **address**, and **bank account / IFSC / NPCI DBT seeding** across major public benefit schemes:

- PM-KISAN (`pmkisan.gov.in`)
- National Scholarship Portal (`scholarships.gov.in`)
- NFSA / PDS Ration Card & ONORC (`nfsa.gov.in`)
- e-Shram (`eshram.gov.in`)
- NSAP Pensions (`nsap.nic.in`)
- Ayushman Bharat PM-JAY (`beneficiary.nha.gov.in`)
- PMAY-G (`pmayg.nic.in`)
- PAHAL / DBTL LPG Subsidy (`mylpg.in`)

> **Independent Informational Platform Notice:** Civic Help Setu is NOT affiliated with any government ministry, UIDAI, NPCI, PFMS, or bank. It does **not** perform live portal lookups, verify identity, guarantee outcomes, or transmit personal data to any server.

## Files Added (Strict Scope)

No existing shared files (including `App.jsx`) were modified. The feature plugs into the existing `import.meta.glob('./routes/*.js')` registry in `src/learn/LearnRoutes.jsx`.

- `src/learn/routes/beneficiary-data-correction-identity-mismatch-hub.js`
- `src/features/beneficiaryDataCorrectionHub/schema.js`
- `src/features/beneficiaryDataCorrectionHub/privacy.js`
- `src/features/beneficiaryDataCorrectionHub/storage.js`
- `src/features/beneficiaryDataCorrectionHub/catalog.js`
- `src/features/beneficiaryDataCorrectionHub/engine.js`
- `src/features/beneficiaryDataCorrectionHub/translations.js`
- `src/features/beneficiaryDataCorrectionHub/workspace.css`
- `src/features/beneficiaryDataCorrectionHub/HubPanels.jsx`
- `src/features/beneficiaryDataCorrectionHub/BeneficiaryDataCorrectionHub.jsx`
- `src/features/beneficiaryDataCorrectionHub/engine.test.js`
- `src/features/beneficiaryDataCorrectionHub/privacyAndSchema.test.js`
- `src/features/beneficiaryDataCorrectionHub/BeneficiaryDataCorrectionHub.test.jsx`
- `src/features/beneficiaryDataCorrectionHub/BeneficiaryDataCorrectionHub.ssr.test.jsx`
- `docs/beneficiary-data-correction-identity-mismatch-hub.md`

## Assumptions & Limitations

1. **No live integration:** The hub cannot inspect UIDAI update status, NPCI mapper seeding, PFMS payment traces, or scheme approval status. All status checks route directly to official `.gov.in`, `.nic.in`, `npci.org.in`, `proteantech.in`, or `pan.utiitsl.com` portals.
2. **Official fee baseline vs. state variation:** Central baseline fees verified on `2026-12-29` (UIDAI standard demographic update ₹75, biometric ₹125, free online PoI/PoA Document Update window through `2027-06-14`; Protean/UTIITSL Indian-address PAN correction ₹101–₹107 physical card / ₹66–₹72 e-PAN / ₹50 reprint; bank NPCI seeding & CPGRAMS/RBI CMS filing ₹0) are explicitly tagged `[VERIFIED]`. State/UT kiosk fees and Right to Services SLAs are tagged `[STATE_VARIES]` or `[UNAVAILABLE]` rather than guessed.
3. **Time-bound promotional windows:** Rules with a `validUntil` date (such as UIDAI's Aadhaar App email update window ending `2026-12-31` and myAadhaar's free online Document Update window ending `2027-06-14`) automatically flip to `[EXPIRED]` when evaluated past `validUntil`.
4. **Lifetime update limits:** Standard UIDAI caps (Name generally up to 2 updates; DoB generally 1 update) trigger alert guidance when a user enters prior update counts at or above the cap. Exception-handling rules must be confirmed directly with the UIDAI Regional Office.
5. **Privacy & credential safety:** No upload fields exist. Disallowed upload/credential keys (`aadhaarPdf`, `otp`, `mpin`, `pin`, `cvv`, `password`, etc.) are stripped by `stripDisallowedUploadKeys()`. Local draft storage is **off by default** and requires explicit consent; all notes and exports pass through `redactHubText()` reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.

## Source Verification & Update Process

1. Re-verify every entry in `OFFICIAL_SOURCES` in `catalog.js` at least every **90 days** (`SOURCE_STALE_AFTER_DAYS = 90`). Sources older than 90 days automatically downgrade from `[VERIFIED]` to `[UNVERIFIED]` in `evaluateSourceFreshness()`.
2. Confirm any `validUntil` deadline on the official issuing portal (`uidai.gov.in`, `myaadhaar.uidai.gov.in`, `proteantech.in`, `pan.utiitsl.com`, `npci.org.in`, `pfms.nic.in`, `cms.rbi.org.in`).
3. Update `lastVerified` (ISO `YYYY-MM-DD`) and `HUB_META.lastReviewed` only after inspecting the live official source.
4. Keep every URL on `https://` and ensure all agency, scheme, jurisdiction, and mismatch `sourceIds` exist in `OFFICIAL_SOURCES` (`privacyAndSchema.test.js` enforces full referential integrity).
5. Run targeted tests, `npm run lint:security`, and `npm run build` after any catalog update.
