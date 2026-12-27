# Maternity Benefit Claim and Employer-Compliance Preparation Guide (`#3300`)

- **Issue**: `#3300` — `[NSOC26][level2][feature] Maternity Benefit Claim and Employer-Compliance Preparation Guide`
- **Route**: `/learn/maternity-benefit-claim-employer-compliance-guide`
- **Route Module**: `src/learn/routes/maternity-benefit-claim-employer-compliance-guide.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*`, or unrelated files)
- **Feature Directory**: `src/features/maternityBenefitGuide/`

## Acceptance Criteria Mapping

1. **Separate Coverage Under Applicable Laws and Employer Categories (`catalog.js`, `guideEngine.js`, `MaternityBenefitGuide.jsx`)**:
   - Explicitly separates six statutory/administrative frameworks:
     1. **Code on Social Security, 2020 Chapter VI (Secs. 59–72) & Social Security (Central) Rules, 2026 (Rules 35–40)** + **Legacy Maternity Benefit Act, 1961 (2017 Amendment)**.
     2. **ESIC Route — Code on Social Security Chapter IV (Secs. 28–52) & Legacy ESI Act, 1948**, including the **Section 61 Continuity Rule** (employer remains liable under Chapter VI until ESI 70-day contributory eligibility vests) and noting that workplace protections (no dismissal, nursing breaks, crèche) still bind employers even when ESIC pays cash wages.
     3. **Central Civil Services (Leave) Rules, 1972 (DoPT)** — Rules `43`, `43-AA` (2024 Surrogacy Amendment), `43-B` (Adoption below 1 year), `43-C` (730-day Child Care Leave), and Special Maternity Leave OM (2 Sep 2022).
     4. **State Government, PSU, Public-Sector Bank & Autonomous Body Service Rules** (explicitly distinct from DoPT CCS Leave Rules).
     5. **Micro-Establishments (<10 Workers), BOCW Welfare Boards, Gig/Platform (Chapter IX Transition) & Public Schemes (PMMVY / JSY)**.
     6. **DISTINCT TRACK — POSH Act, 2013 (Internal Committee / District Local Committee / SHe-Box)** strictly separated for workplace sexual harassment only, with an interactive comparison matrix and co-occurring violation dual-track instructions.
   - Separates seven employer categories (`covered_private_non_esi`, `esi_covered_or_transition`, `contract_outsourced_fte`, `central_government_civil`, `state_govt_psu_bank`, `micro_establishment`, and `unorganised_gig_bocw`) across Central Sphere, named States, and a non-substituting `Other State / UT` fallback.

2. **Show Eligibility, Notice and Benefit Rules With Current Official Sources (`catalog.js`, `guideEngine.js`, `MaternityBenefitGuide.jsx`)**:
   - Covers the `80-day` actual work rule, `70-day` ESI contributory rule, `26-week` vs `12-week` vs `180-day` leave durations, adopting mother (`<3 months` under Ch. VI vs `<1 year` under CCS Rule 43-B), commissioning/surrogate rules, `6-week` miscarriage/MTP, `2-week` tubectomy, `1-month` illness leave, `60-day` Central Govt stillbirth special leave, `₹3,500` medical bonus vs `₹7,500` ESIC confinement expense, `2` daily nursing breaks up to `15 months`, `50+` crèche facility (`4` daily visits / `₹500/month` per child Central Rules allowance), WFH by mutual agreement (`Sec. 60(5)`), and dismissal protection (`Sec. 68`).
   - Details **Form XI** (Notice of Claim & Nomination) & **Form X** (Medical Certificate) under Rule 35, `48-hour` post-delivery settlement (`Sec. 62`), prior-notice protection (`Sec. 62(6)`), **Inspector-cum-Facilitator (`Sec. 72`)**, **30-day** (`Sec. 72(3)`) vs **60-day** (`Sec. 68(2)`) appeal windows, **Employees' Insurance Court (`Sec. 49`)**, and Central Govt **CPGRAMS / CAT** channels.
   - Links only to allowlisted HTTPS official sources (`indiacode.nic.in`, `egazette.gov.in`, `labour.gov.in`, `esic.gov.in`, `dopt.gov.in`, `pib.gov.in`, `samadhan.labour.gov.in`, `clc.gov.in`, `pmmvy.wcd.gov.in`, `nhm.gov.in`, `eshram.gov.in`, `shebox.wcd.gov.in`, `nalsa.gov.in`, `pgportal.gov.in`, and state labour portals) with automated freshness verification and strict separation from `[Illustrative Demo]` scenarios.

3. **Provide a Private Checklist and Employer-Request Template (`catalog.js`, `guideEngine.js`, `storage.js`, `privacy.js`, `MaternityBenefitGuide.jsx`)**:
   - 12-item 4-stage private checklist stored locally in `localStorage` only after explicit user interaction (SSR-safe memory fallback), with CWE-1236-safe CSV export and **Clear Local Data** control.
   - Customizable, PII-scrubbed Employer-Request Template supporting 4 communication modes, copy to clipboard, `.txt` download, and strict blocking of Aadhaar, PAN, IFSC, phone numbers, email addresses, UPI handles, bank account numbers, clinical IDs (`UHID`/`MRN`), and OTP/password tokens.

4. **Flag Rule Changes and Avoid Making a Final Legal Eligibility Determination (`catalog.js`, `guideEngine.js`, `privacy.js`, `MaternityBenefitGuide.jsx`)**:
   - Flags the **21 Nov 2025** Code on Social Security enforcement (and `Sec. 2(88)` 50% allowance cap on wages), **8 May 2026** Social Security (Central) Rules (`G.S.R. 344(E)`) & State transition watch, **18 Jun 2024** DoPT Surrogacy Amendment (`Rule 43-AA`), **2 Sep 2022** Stillbirth OM, and **Chapter IX** gig/platform rollout.
   - Enforces non-determination invariants (`makesFinalLegalDetermination: false`, `guaranteesEntitlementOrPayout: false`, `submitsOfficialClaim: false`, `isPoshSexualHarassmentForum: false`) and rejects draft statements claiming final legal eligibility, guaranteed payouts, or POSH misrouting.

## Verification

```bash
npx vitest run src/features/maternityBenefitGuide/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/maternityBenefitGuide/ src/learn/routes/maternity-benefit-claim-employer-compliance-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/maternityBenefitGuide/ src/learn/routes/maternity-benefit-claim-employer-compliance-guide.js
npm run contracts:check
npm run build
```
