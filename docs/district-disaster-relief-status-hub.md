# District Disaster Relief Compensation Application Status & Missing Document Resolution Hub (#5486)

Route: `/learn/district-disaster-relief-status-hub` (registered via `src/learn/routes/district-disaster-relief-status-hub.js`).

## What it does
- Captures district/jurisdiction, incident category (`flood`, `fire`, `storm`, `crop_damage`, `dwelling_damage`), compensation channel, application reference, application status, dates, cited scheme order reference, survey/inspection stage, and written status updates.
- Separates **immediate relief**, **ex-gratia government assistance**, **insurance claims (PMFBY / private insurers / IRDAI)**, and **other statutory/sectoral compensation** — including distinct grievance and appeal routes.
- Generates pathway-, channel-, applicant-structure-, and revised-order-aware document checklists from verified authority source records.
- Flags missing documents, inconsistent records, **joint applicant** gaps (count, consent, ownership share mismatch, duplicate individual filing, deceased co-owner heirship), **survey mismatches** (category, severity, unit/plot count, date contradictions, missing inspection proof), and **revised/superseded scheme orders**.
- Tracks written status updates, inspection/re-inspection requests, and correction/deficiency notices.

## Safeguards & offline design
- **No compensation calculation:** Never computes, estimates, or promises payouts (`ALLOW_COMPENSATION_CALCULATION = false`).
- **Privacy & credential guard:** Reuses `inspectStringForPII` plus bank account, IFSC, UPI, OTP/PIN/CVV/password, and Aadhaar/PAN pattern checks. No input fields for bank credentials, OTPs, or unnecessary household-sensitive data.
- **Offline-first & low-connectivity:** Works with zero required network calls, persists versioned drafts in `localStorage` (`civic.disasterReliefStatusHub.v1`), supports low-data compact view, and provides validated JSON backup export/import plus redacted `.txt`/print summaries gated behind explicit review confirmation.
- **Verified authority metadata:** Every source card shows authority, jurisdiction, scheme order reference (and superseded order note where applicable), effective date, last verification date, freshness state, and official HTTPS `.gov.in` link.

## Verification
- `src/features/disasterReliefStatusHub/engine.test.js`
- `src/features/disasterReliefStatusHub/Navigator.test.jsx`
- `src/learn/LearnRoutes.test.jsx`
