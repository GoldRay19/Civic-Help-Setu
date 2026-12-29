# State Organ Donation Pledge Registration and Family Communication Navigator (`#6443`)

- **Issue:** `#6443` — `[NSOC26][level3][feature] State Organ Donation Pledge Registration and Family Communication Navigator`
- **Route:** `/learn/state-organ-donation-pledge-navigator` (auto-discovered via [`src/learn/routes/state-organ-donation-pledge-navigator.js`](../src/learn/routes/state-organ-donation-pledge-navigator.js); zero edits to existing files)
- **Feature Module:** [`src/features/stateOrganDonationPledgeNavigator/`](../src/features/stateOrganDonationPledgeNavigator/)
- **Schema Version:** `1.0.0`
- **Reference Verification Date:** `2026-12-29`

## Overview & Scope

Provides a responsive, accessible, plain-language five-step workflow covering:

1. **Authority & Scope** — resolves the appropriate central, state/regional (`NOTTO` / `ROTTO` / `SOTTO`), transport (`MoRTH Parivahan`), district/hospital (`NTORC` / `IGOD`), or grievance authority (`CPGRAMS` / `RTI`) with an explicit `other_state_ut` All-India NOTTO fallback and custom district input.
2. **Pledge & Identity** — compares official registration routes side-by-side:
   - Online pledge registration via **NOTTO–ABDM digital Form 7** (`https://notto.abdm.gov.in/`, Aadhaar/ABHA OTP, age 18+, free)
   - Paper/institutional **THOTA Form 7** (`Rule 5(4)(a)`, two witnesses with at least one near relative)
   - Driving licence **MoRTH Form 2** YES/NO organ-donation declaration (`https://parivahan.gov.in/`, explicitly distinguished from Form 1/1A fitness certificates and NOTTO Form 7)
3. **Updates & Withdrawal** — explains online/offline modification, the absolute right to withdraw a pledge at any time, informing family of changes, and official escalation routes (`1800-11-4770`, CPGRAMS, RTI Online).
4. **Family Communication** — provides a local-only 6-item discussion checklist with progress bar, the 4-stage THOTA hospital coordination sequence (**Form 10** 4-member brain-stem death board certification and **Form 8** near-relative written consent), an interactive medical-eligibility refusal guard, and optional privacy-masked local reminder notes.
5. **Official Sources** — lists every official source with authority, jurisdiction, rule/form reference, trust tier, `lastVerifiedDate`, freshness badge, search/status filtering, formula-safe CSV export, and an opt-in toggle to inspect synthetic stale/missing-date/unavailable/untrusted edge cases.

## Explicit Non-Claims & Safeguards

- **No government submission or status verification:** Does NOT submit Form 7 pledges, update records, withdraw pledges, or query live official status.
- **No medical eligibility decisions:** Refuses medical eligibility screening prompts and directs citizens to authorized medical professionals at the relevant time.
- **No real personal information:** Contains zero real PII; all sample reminders (`[Illustrative]`) and edge-case fixtures (`dataKind: 'synthetic_edge_case'`) are synthetic.
- **Privacy by default:**
  - Forbidden PII, health, and fake-submission keys (`aadhaar`, `abhaId`, `bloodGroup`, `diagnosis`, `medicalEligibilityResult`, `governmentSubmitted`, etc.) are rejected by validation and stripped recursively.
  - Free-text inputs automatically redact Aadhaar, ABHA, PAN, email, Indian mobile numbers, OTP/PIN/passwords, UPI IDs, DL numbers, house/flat addresses, blood group, and health-condition phrases.
  - Optional acknowledgment reference codes are masked to trailing 4 characters (`[MASKED_REF:***XXXX]`).
  - Browser `localStorage` persistence (`chs_state_organ_donation_pledge_navigator_v1`) is **OFF by default** with an explicit opt-in toggle and immediate **Clear All Local Data** button.

## URL Trust Tiers & Freshness Handling

Source URLs are classified strictly by `classifySourceUrl`:

1. **`official_gov_nic`** — HTTPS `.gov.in` / `.nic.in` domains.
2. **`recognized_institutional_partner`** — allowlisted hospital-hosted SOTTO/ROTTO partner domains outside `.gov.in`/`.nic.in` (`sottoupdoha.in`, `rottosottokem.in`), visibly badged with a cross-check warning linking back to `https://notto.mohfw.gov.in/`.
3. **`untrusted_or_invalid`** — non-HTTPS, embedded credentials, malformed, or non-allowlisted hosts; clickable links are suppressed.

Freshness is evaluated in fail-safe precedence order against `referenceDate` (`2026-12-29`):

1. `unavailable` (upstream outage or blocked/invalid URL — clickable link suppressed)
2. `missing_date` (missing or invalid `lastVerifiedDate`)
3. `conflicting` (side-by-side procedural distinction, e.g., Form 2 vs Form 7)
4. `stale` (`> 90` days old)
5. `incomplete` (partial state/district circular coverage)
6. `review_due_soon` (`61–90` days old or future clock skew)
7. `verified` (`≤ 60` days old on a clickable verified host)

## Official Sources Referenced

| Source | Jurisdiction | Trust Tier | Last Verified | URL |
| --- | --- | --- | --- | --- |
| NOTTO Apex Portal | All India | `.gov.in` | `2026-12-29` | `https://notto.mohfw.gov.in/` |
| NOTTO–ABDM Online Pledge Portal | All India | `.gov.in` | `2026-12-29` | `https://notto.abdm.gov.in/` |
| MoHFW (THOTA 1994 & Rules 2014) | All India | `.gov.in` | `2026-12-16` | `https://mohfw.gov.in/` |
| MoRTH Parivahan Sewa (Form 2) | All India | `.gov.in` | `2026-12-29` | `https://parivahan.gov.in/` |
| ABDM (ABHA Info) | All India | `.gov.in` | `2026-10-15` (Review Due Soon) | `https://abdm.gov.in/` |
| CPGRAMS Public Grievance | All India | `.gov.in` | `2026-12-16` | `https://pgportal.gov.in/` |
| RTI Online Portal | All India | `.gov.in` | `2026-12-16` | `https://rtionline.gov.in/` |
| IGOD Districts Directory | All India | `.gov.in` | `2026-12-16` | `https://igod.gov.in/` |
| TRANSTAN (Tamil Nadu) | Tamil Nadu | `.gov.in` | `2026-12-29` | `https://transtan.tn.gov.in/` |
| Jeevasarthakathe (Karnataka) | Karnataka | `.gov.in` | `2026-09-10` (Stale) | `https://jeevasarthakathe.karnataka.gov.in/` |
| K-SOTTO (Kerala) | Kerala | `.gov.in` | `2026-12-29` | `https://ksotto.kerala.gov.in/` |
| Jeevandan (Telangana) | Telangana | `.gov.in` | `2026-12-29` | `https://jeevandan.gov.in/` |
| Jeevandan (Andhra Pradesh) | Andhra Pradesh | `.gov.in` | `2026-09-01` (Stale) | `https://jeevandan.ap.gov.in/` |
| SOTTO Gujarat / Odisha (NIC) | Gujarat / Odisha | `.nic.in` | `2026-12-29` | `https://sotto.nic.in/` |
| ROTTO-SOTTO Maharashtra (KEM) | Maharashtra | Partner Host | `2026-12-29` | `https://www.rottosottokem.in/` |
| SOTTO Uttar Pradesh (SGPGIMS) | Uttar Pradesh | Partner Host | `2026-12-29` | `https://sottoupdoha.in/` |

## Files Added (14 New Files, 0 Existing Files Modified)

- `src/learn/routes/state-organ-donation-pledge-navigator.js`
- `src/features/stateOrganDonationPledgeNavigator/schema.js`
- `src/features/stateOrganDonationPledgeNavigator/privacy.js`
- `src/features/stateOrganDonationPledgeNavigator/catalog.js`
- `src/features/stateOrganDonationPledgeNavigator/engine.js`
- `src/features/stateOrganDonationPledgeNavigator/storage.js`
- `src/features/stateOrganDonationPledgeNavigator/NavigatorPanels.jsx`
- `src/features/stateOrganDonationPledgeNavigator/StateOrganDonationPledgeNavigator.jsx`
- `src/features/stateOrganDonationPledgeNavigator/workspace.css`
- `src/features/stateOrganDonationPledgeNavigator/schemaAndPrivacy.test.js`
- `src/features/stateOrganDonationPledgeNavigator/engine.test.js`
- `src/features/stateOrganDonationPledgeNavigator/StateOrganDonationPledgeNavigator.test.jsx`
- `src/features/stateOrganDonationPledgeNavigator/StateOrganDonationPledgeNavigator.ssr.test.jsx`
- `docs/issue-6443-state-organ-donation-pledge-navigator.md`

## Verification Commands

```bash
npx vitest run src/features/stateOrganDonationPledgeNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateOrganDonationPledgeNavigator src/learn/routes/state-organ-donation-pledge-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/stateOrganDonationPledgeNavigator src/learn/routes/state-organ-donation-pledge-navigator.js
npm run contracts:check
npm run services:validate
npm run build
```
