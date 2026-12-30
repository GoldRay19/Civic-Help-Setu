# Road Crash Victim Assistance & Emergency Response Hub (#8038)

Route: `/learn/road-crash-victim-assistance-hub` (registered automatically via `src/learn/routes/road-crash-victim-assistance-hub.js`).

## Purpose and Scope

This civic information hub directs **witnesses / Good Samaritans** and **affected families / caregivers** to official Indian emergency response channels (`112`, `108`, `1033`), public/designated hospital confirmation desks (`14555`), police reporting procedures (FIR / FAR / eDAR), and victim assistance services (`NALSA 15100`, PM-RAHAT framework, Hit-and-Run 2022, Rah-Veer protections).

### Explicit Safety & Privacy Boundaries

- **No medical treatment instructions:** This module does not provide first-aid, diagnosis, triage, or medical instructions. Users are directed to `112` / `108` / `1033` and qualified responders.
- **No identifiable victim photographs:** File/photo upload inputs are intentionally excluded. Evidence handling guidance explicitly discourages photographing or sharing faces, minors, injury scenes, vehicle registration plates, identity documents, or phone numbers.
- **Phase separation:** Immediate emergency contact (**Phase 1**) is visibly separated from post-incident documentation and assistance (**Phase 2**).
- **Minimal local data only:** No data leaves the browser. Only non-identifying role, State/UT code, and checklist ticks can be persisted locally after explicit opt-in consent, with one-click withdrawal/deletion. Free-text factual notes are redacted in-browser (`src/utils/dataMinimization.js` + `src/utils/safeContent.js` + vehicle/DL/case-ID patterns) and never saved or transmitted.

## Source Ownership & Authority Model

All authoritative guidance entries link to an object inside `OFFICIAL_SOURCES` in `src/features/roadCrashVictimAssistanceHub/catalog.js`. Every source record tracks:

- `title` and `authority` (issuing government/statutory body)
- `jurisdiction` and `jurisdictionCode` (`ALL` or State/UT code)
- `url` (validated strictly to `https://` without embedded credentials by `safeOfficialHttpsUrl`)
- `lastVerifiedDate` (`YYYY-MM-DD`, evaluated against `HUB_META.referenceDate` and `HUB_META.staleAfterDays = 180`)
- `dataStatus`: `verified`, `stale`, `conflicting`, or `unavailable`
- `note` explaining scope limits or pending changes

### Included Edge Cases

- **Stale state records (`UP`):** Last verified `2026-03-15` (>180 days prior to `2026-12-30`). Flagged with a stale warning and paired with verified Pan-India fallback links.
- **Conflicting / evolving legal rule (`src-sc-sec166-limitation`):** Section 166(3) statutory limitation review is flagged as `conflicting` rather than presenting a fixed deadline.
- **Unavailable / inaccessible source (`RJ`):** Demonstrates honest handling when a state-specific circular URL is missing or inaccessible — no URL is invented, and users are routed to verified Pan-India fallbacks (`112`, `108`, `1033`, `14555`, `15100`, `https://nalsa.gov.in/`).

## Update & Verification Process

1. Review each entry in `OFFICIAL_SOURCES` at least every **180 days** (or immediately after a MoRTH, NHA, MHA, Supreme Court, or State Transport circular update).
2. Confirm every URL resolves over `https://`, belongs to the issuing official domain, and still serves the referenced guidance.
   - If a link is unreachable or redirected to an unrelated page, set `url: ''`, `lastVerifiedDate: ''`, `dataStatus: 'unavailable'`, and explain the fallback in `note`.
   - If a rule is under active judicial or administrative change, set `dataStatus: 'conflicting'` and advise checking DLSA (`15100`) or the issuing office.
   - Once confirmed, update `lastVerifiedDate` to the ISO check date and `HUB_META.referenceDate` accordingly.
3. Run verification checks before opening a PR:
   - `npx vitest run src/features/roadCrashVictimAssistanceHub src/learn/LearnRoutes.test.jsx`
   - `npx eslint src/features/roadCrashVictimAssistanceHub src/learn/routes/road-crash-victim-assistance-hub.js`
   - `npm run lint:security`
   - `npm run build`

## Limitations

- Does **not** provide live hospital bed availability, ICU counts, ambulance ETAs, police station response times, or verified district-level court fees/office hours.
- Does **not** verify every Indian State/UT portal yet; unverified jurisdictions fall back explicitly to Pan-India official channels rather than estimating details.
- Does **not** submit police reports, hospital queries, legal aid applications, or compensation claims.
- Does **not** replace legal advice from DLSA (`15100`) or a qualified advocate, nor emergency medical dispatch (`112` / `108` / `1033`).
