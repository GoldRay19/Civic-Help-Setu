# Public Electric Vehicle Charging Station Tariff, Uptime and Accessibility Disclosure Explorer (`#5508`)

## Overview
- **Issue**: `#5508` — `[NSOC26][level3][feature] Public Electric Vehicle Charging Station Tariff, Uptime and Accessibility Disclosure Explorer`
- **Route**: `/learn/ev-charging-station-explorer` (auto-discovered via [`src/learn/routes/ev-charging-station-explorer.js`](../src/learn/routes/ev-charging-station-explorer.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/services/evChargingDirectoryService.js`)
- **Feature Module**: [`src/features/evChargingStationExplorer/`](../src/features/evChargingStationExplorer/)
- **Reused Service**: [`src/services/evChargingDirectoryService.js`](../src/services/evChargingDirectoryService.js) (`filterStations`, `describeAttribute`, `getAvailability`, `summariseObservations`, `findDuplicateCandidates`)

## Scope & Truthfulness Guarantees
- **Operator Live Feed vs Static Directory vs Community Observations**:
  - Live bay counts are shown **only** when `operatorFeed` explicitly provides current status, valid finite counts, and a non-future timestamp within `OPERATOR_FEED_MAX_AGE_MINUTES` (`10` minutes).
  - Stale, missing, malformed, or future-dated feeds refuse to return availability numbers and display explicit stale/unknown notices.
  - Active `temporary_closure` notices override conflicting live feed claims (`feedHasConflict`) so residents are never misled into visiting closed bays.
  - Community observations (`working`, `occupied`, `broken`) are filtered to approved reports within 24 hours and labeled `"Community reports (not confirmed by the operator)"`.
- **Tariff & Billing Disclosure**:
  - Every station lists operator, jurisdiction, canonical HTTPS source URL, base tariff components, tariff effective date, and last verification date.
  - Explains prominently in the UI, printable summary, and exports that final prices may include GST/taxes, parking fees, or session-specific charges not represented in the published base tariff.
- **Dated Notices**:
  - Tracks `tariff_revision`, `temporary_closure`, `maintenance`, and `commissioning` notices with publication date, effective window, reference number, affected connectors, and source URL.
- **Privacy by Design**:
  - Does not collect payment credentials (card numbers, CVV, UPI IDs, bank/IFSC), vehicle registration numbers (state/BH plates or VINs), or precise user travel histories.
  - Live scanner (`detectSensitiveData`) and sanitizer (`sanitizeCorrectionSubmission`) redact sensitive patterns and strip forbidden keys (`FORBIDDEN_PRIVACY_KEYS`).
- **Accessibility, Low-Bandwidth & Print**:
  - Mobile responsive stacked comparison tables, 44px touch targets, keyboard navigation, ARIA live updates, low-bandwidth text-first view toggle, printable comparison digest (`@media print`), `.txt`, formula-safe `.csv`, and privacy-filtered `.json` exports.

## Verification
```bash
npx vitest run src/features/evChargingStationExplorer/ src/services/evChargingDirectoryService.test.js src/learn/LearnRoutes.test.jsx
npx eslint src/features/evChargingStationExplorer/ src/learn/routes/ev-charging-station-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/evChargingStationExplorer/ src/learn/routes/ev-charging-station-explorer.js
npm run build
```
