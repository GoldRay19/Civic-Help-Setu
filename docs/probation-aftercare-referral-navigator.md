# Probation & Aftercare Public Service Referral Navigator

- **Issue:** `#7809` (`[NSOC26][level3][feature]`)
- **Auto-discovered route:** `/learn/probation-aftercare-referral-navigator`
  - Route registry: [`src/learn/routes/probation-aftercare-referral-navigator.js`](../src/learn/routes/probation-aftercare-referral-navigator.js) (loaded automatically by `src/learn/LearnRoutes.jsx` with zero edits to `App.jsx` or shared registries).

## Scope

Informational directory and 5-step guided referral workflow covering:

1. **Probation & Supervision** (Probation of Offenders Act, 1958 / District Probation Officers)
2. **Rehabilitation & De-addiction** (MoSJE IRCA framework / Nasha Mukt Bharat Abhiyaan / 14446)
3. **Aftercare & Transitional Support** (JJ Act, 2015 Section 46 / Mission Vatsalya / CWC–DCPU)
4. **Counselling & Mental Health Care** (Tele-MANAS 14416 / DMHP outpatient clinics)
5. **Reintegration, Legal Aid & Livelihood** (NALSA / DLSA 15100 / Prison Welfare Officer linkage)

## Safety, Privacy & Data Provenance

- **Urgent safety routing:** Persistent emergency bar and Step 1 safety triage route critical/urgent concerns directly to official 24x7 services (`112`, `14416`, `1098`, `181`, `14446`, `15100`).
- **Privacy by design:** Session-Only default (zero bytes written to `localStorage` without explicit consent), no file upload/credential/ID fields, non-echoing blocking for names, phone numbers, emails, Aadhaar, PAN, FIR/CNR/JJB/prison refs, OTPs, passwords, GPS coordinates, and embedded data URIs, plus Quick Clear / Safe Exit.
- **Cross-jurisdiction referrals:** Compares home/ordering district vs. current district (`same_district`, `inter_district_same_state`, `inter_state`), flags transfer/NOC requirements, and keeps pan-India remote bridges visible during transition gaps.
- **Unavailable services & fallback:** Separates `active`/`limited` listings from `unavailable`/`unverified` ones and automatically surfaces pan-India remote fallback services.
- **Source verification & honest provenance:** All links are restricted to HTTPS `.gov.in`/`.nic.in` domains and tracked with `lastVerifiedAt` and 180-day staleness detection. National statutory frameworks are labeled `official_reference`; illustrative district coverage/unavailable examples are explicitly labeled `illustrative_demo`.

## Verification Commands

```bash
npx vitest run src/features/probationAftercareReferralNavigator
npx eslint src/features/probationAftercareReferralNavigator src/learn/routes/probation-aftercare-referral-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/probationAftercareReferralNavigator src/learn/routes/probation-aftercare-referral-navigator.js
npm run build
```
