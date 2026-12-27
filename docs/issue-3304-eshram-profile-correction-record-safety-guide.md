# Unorganised-Worker eShram Profile Correction and Record-Safety Guide (`#3304`)

- **Issue**: `#3304` — `[NSOC26][level2][feature] Unorganised-Worker eShram Profile Correction and Record-Safety Guide`
- **Route**: `/learn/eshram-profile-correction-record-safety-guide`
- **Route Module**: `src/learn/routes/eshram-profile-correction-record-safety-guide.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*`, or unrelated files)
- **Feature Directory**: `src/features/eshramProfileCorrectionGuide/`

## Acceptance Criteria Mapping

1. **Explain Official Correction Channels and Common Profile Mismatch Categories (`catalog.js`, `guideEngine.js`, `EShramCorrectionGuide.jsx`)**:
   - Interactive **Common Profile Mismatch & Official Correction Channel Router** covering 8 real-world mismatch categories:
     1. Name Spelling, Date of Birth, or Gender Mismatch (UIDAI e-KYC lock requiring upstream `myaadhaar.uidai.gov.in` / Aadhaar Seva Kendra update followed by e-Shram `"Update e-KYC Information"`).
     2. Aadhaar-Linked Mobile Number Changed, Lost, or OTP Not Arriving (immediate CSC biometric workaround vs. permanent mobile update at an Aadhaar Seva Kendra).
     3. `"This Aadhaar Is Already Registered"` / Aggregator-Created UAN Conflict (preventing duplicate UAN creation and routing to `"Already Registered -> Update Profile / Know Your UAN"`).
     4. Bank Account, Merged IFSC, or NPCI DBT Aadhaar-Seeding Mismatch (updating Bank Details in e-Shram AND verifying active NPCI DBT mapping via `myaadhaar.uidai.gov.in/bank-seeding-status` / `npci.org.in`).
     5. Occupation (`NCO-2015` code) or Gig / Platform Category Mismatch.
     6. Current Work-Location Address Outdated (Inter-State Migrant Worker portable UAN update without altering permanent address).
     7. Confusion Between Central e-Shram UAN and State Gig-Worker / BOCW Welfare Board Registration.
     8. EPFO / ESIC / Taxpayer Exclusion Flag or CSC Biometric Authentication Failure.
   - Side-by-side **Official Correction Channels Compared** table (`register.eshram.gov.in`, `web.umang.gov.in`, `csc.gov.in`, `myaadhaar.uidai.gov.in`, `npci.org.in` / bank DBT seeding) with authentication requirements, free vs. prescribed fee notes, update capabilities, and record-safety rules.
   - Explicit **Gig Welfare-Board Separation** guidance distinguishing Central e-Shram NDUW, the e-Shram Platform Aggregator Module, and separate State welfare boards (Rajasthan Platform Based Gig Workers Welfare Board, Karnataka Seva Sindhu, Tamil Nadu TNUWWB, plus a non-substituting `Other State / UT` fallback pointing to `clc.gov.in/state-labour-departments/`).

2. **Provide a Self-Check Checklist That Never Asks for OTPs or Full Identity Numbers (`catalog.js`, `privacy.js`, `storage.js`, `EShramCorrectionGuide.jsx`)**:
   - 12-item 4-stage interactive self-check checklist (`1. Record-Safety & Anti-Duplication`, `2. Mismatch Classification & Upstream Prerequisites`, `3. Record-Safety, Exclusion & Anti-Scam Verification`, `4. Benefit Caveats & Official Grievance Follow-Up`) with `asksForOtpOrFullIdentityNumber: false` and zero password/file/OTP/full-Aadhaar/full-UAN inputs.
   - Local-only persistence (`localStorage` strictly after user action, SSR-safe memory fallback) and a local **Masked Preparation Plan Builder** + **Masked Correction & Grievance Tracker** backed by `scanSensitiveInput` and `redactSensitiveText` (blocking 12-digit Aadhaar/UAN numbers, 16-digit VIDs, OTPs/PINs/passwords, phones, emails, PAN, IFSC, UPI handles, and bank account numbers) plus CWE-1236-safe CSV export (`sanitizeCsvCell`).

3. **Clarify That Registration Alone Does Not Guarantee a Specific Benefit (`catalog.js`, `privacy.js`, `guideEngine.js`, `EShramCorrectionGuide.jsx`)**:
   - Persistent top boundary banner (`NO GUARANTEE OF SPECIFIC BENEFITS & NO DUPLICATE REGISTRATION`) and **Myth vs. Reality** comparison cards clarifying that e-Shram (NDUW) is a registration database rather than an automatic monthly cash, pension, or insurance scheme, and that each central or state welfare scheme enforces separate statutory eligibility and enrolment rules.
   - `diagnoseMismatchAndRoute` enforces `guaranteesSpecificBenefit: false`, `submitsOfficialCorrection: false`, `replacesStateWelfareBoard: false`, and `requiresFullIdOrOtp: false`; `scanUnsafeClaims` rejects false benefit guarantees in local drafts.

4. **Link to Current Official eShram Support and Grievance Channels (`catalog.js`, `guideEngine.js`, `EShramCorrectionGuide.jsx`)**:
   - Persistent helpline banner (`14434` / `1800-889-6811` official e-Shram toll-free helpline, `1947` UIDAI, `1930` National Cyber Crime Helpline, `15100` NALSA Free Legal Aid) and a filterable directory of verified HTTPS `.gov.in` / `.nic.in` / `.org.in` portals (`eshram.gov.in`, `register.eshram.gov.in`, `gms.eshram.gov.in`, `eshram.gov.in/helpdesk`, `eshram.gov.in/social-security-welfare-schemes`, `web.umang.gov.in`, `csc.gov.in`, `myaadhaar.uidai.gov.in`, `npci.org.in`, `pgportal.gov.in`, `epfindia.gov.in`, `clc.gov.in/state-labour-departments/`, `cybercrime.gov.in`), clearly separating official sources (`isIllustrativeDemo: false`) from `[Illustrative Demo]` walkthroughs (`isIllustrativeDemo: true`) with source verification freshness badges.

## Verification

```bash
npx vitest run src/features/eshramProfileCorrectionGuide/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/eshramProfileCorrectionGuide/ src/learn/routes/eshram-profile-correction-record-safety-guide.js
npm run lint:security
npm run contracts:check
npm run build
```
