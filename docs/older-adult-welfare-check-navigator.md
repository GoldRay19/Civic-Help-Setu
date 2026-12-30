# Older Adult Emergency Welfare Check & Support Referral Navigator (#8043)

- **Route:** `/learn/older-adult-welfare-check-navigator`
- **Route registration:** [`src/learn/routes/older-adult-welfare-check-navigator.js`](../src/learn/routes/older-adult-welfare-check-navigator.js)
- **Feature directory:** [`src/features/olderAdultWelfareCheckNavigator/`](../src/features/olderAdultWelfareCheckNavigator/)

## Purpose and Scope

Provides a plain-language, low-bandwidth, keyboard-accessible public guide to official Indian emergency and senior-citizen support channels when an older adult may be isolated during a crisis:

- **Urgent vs. routine separation:** Clearly separates immediate safety dispatch (**112**, state ambulance **108 / 102**) from routine support (**Elderline 14567**, official State/UT social welfare directories, **NALSA** legal aid, and **CPGRAMS** non-emergency grievances).
- **Local authority routing:** Routes by urgency, situation, and authority tier (`national`, `state`, `district`) without promising an in-person welfare visit or inventing response timelines.
- **Family & carer guidance:** Focuses on consent, dignity, non-medical preparation, confirming forwarded numbers, and never publishing a person's address or live status.
- **Accessibility & offline use:** Supports a large-text toggle, keyboard tablist navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), skip link, Web Speech API readout with graceful text fallback, and printable contact cards with blank paper-only lines for private local numbers.
- **UI states:** Explicitly handles `loading`, `empty`, `stale-data`, `error` (with retry and emergency fallback), and `unavailable-source` states.

## Source Ownership and Update Process

- **Owner:** Civic Help Setu Content & Safety Maintainers.
- **Allowed domains:** Only HTTPS links under `.gov.in` or `.nic.in` are accepted (`isAllowedOfficialUrl` rejects `http:`, IP literals, embedded credentials, URL shorteners, and lookalike domains).
- **Review cadence:**
  - Emergency and helpline records: review every **60–90 days**.
  - Policy, legal-aid, and grievance portals: review every **120 days**.
- **Updating a record:**
  1. Open the official `.gov.in` / `.nic.in` portal listed in [`catalog.js`](../src/features/olderAdultWelfareCheckNavigator/catalog.js).
  2. Confirm helpline scope, jurisdiction, and any availability notes directly on the issuing authority's page.
  3. Update `lastVerifiedDate` (ISO `YYYY-MM-DD`) and `sourceStatus` (`'verified'` or `'unavailable'`). If a regional listing cannot be verified, set `sourceStatus: 'unavailable'` and clear `lastVerifiedDate` rather than substituting forwarded numbers.
  4. Run the verification commands below before merging.

## Privacy Boundaries and Limitations

- **No medical data or personal status:** The navigator intentionally does not collect medical diagnoses, medications, symptoms, residential addresses, phone numbers, government IDs, or live status. Free-text directory search warns and pauses results if sensitive patterns are entered (`detectSensitiveOrMedicalInput`).
- **No persistence:** No personal data is stored in `localStorage`, `sessionStorage`, URLs, or backend services. Private local contacts on printable cards are blank lines meant to be handwritten on paper only after printing.
- **No live polling or dispatch:** This static browser guide does not poll external portals automatically, check live ambulance/desk availability, dispatch responders, or guarantee a welfare visit.
- **Stale and unavailable demonstration entries:** The MHA Disaster Management Division entry (`2025-11-15`) is past its 90-day review window so stale-data warnings remain visible until re-verified; the District Social Welfare Officer local feed is marked `unavailable` because no live district directory API is connected.

## Verification

```bash
npx vitest run src/features/olderAdultWelfareCheckNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/olderAdultWelfareCheckNavigator src/learn/routes/older-adult-welfare-check-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/olderAdultWelfareCheckNavigator src/learn/routes/older-adult-welfare-check-navigator.js
npm run build
```
