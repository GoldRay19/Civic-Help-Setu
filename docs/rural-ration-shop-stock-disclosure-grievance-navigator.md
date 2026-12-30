# Rural Ration Shop Stock Disclosure & Beneficiary Grievance Navigator (#7858)

- **Route**: `/learn/rural-ration-shop-stock-disclosure-grievance-navigator`
- **Auto-discovered route entry**: `src/learn/routes/rural-ration-shop-stock-disclosure-grievance-navigator.js`
- **Feature directory**: `src/features/ruralRationShopNavigator/`

No shared application files (`src/App.jsx`, existing PDS pages, or datasets) were modified.

## What It Covers

1. **Shop & Stock Check** — State/district/block selection with illustrative rural disclosure snapshots (`fresh`, `aging`, `stale`, `missing`, and `unavailable`), an unlisted-district fallback that avoids fabricating local office details, empty-search handling, and load-error recovery.
2. **Evidence Checklist** — Searchable, keyboard-accessible checklist with progress tracking and privacy guidance.
3. **Responsible Offices & Escalation** — Jurisdiction-aware office titles and a 5-stage statutory escalation ladder grounded in **NFSA 2013** (Section 29 Vigilance Committees, Block/Circle Supply Office, SDM/SDO, Section 15 DGRO, Section 16 State Food Commission, plus national helpline `1967` / ONORC `14445`).
4. **Complaint Draft Builder** — Memory-only form (no `localStorage` or network submission) with strict validation, sensitive-data blocking/auto-redaction (Aadhaar, phone, PAN, email, OTP/PIN/password, ration card numbers), stale/missing-data reminders, clipboard copy with fallback, and `.txt` download.
5. **Official Sources** — Authoritative HTTPS `.gov.in` / `.nic.in` / `foododisha.in` links showing publisher, jurisdiction label, source URL, last-verified date, and freshness badge, with filters for `All`, `Central`, `State`, and `Needs recheck`.

## Limitations & Safety

- Not a government portal and does not connect to live e-PoS or state FCS stock feeds.
- Rural shop records are explicitly labeled as illustrative directory snapshots only.
- Does not invent missing office addresses, phone numbers, SLA day guarantees, or eligibility outcomes.
- No sensitive personal data is required, persisted, or transmitted.

## Verification

```bash
npx vitest run src/features/ruralRationShopNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/ruralRationShopNavigator src/learn/routes/rural-ration-shop-stock-disclosure-grievance-navigator.js
npm run lint:security
npm run build
```
