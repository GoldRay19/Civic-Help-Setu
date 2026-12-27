# Domestic-Violence Protection Officer and Protection-Order Route Navigator (`#3302`)

- **Issue**: `#3302` — `[NSOC26][level2][feature] Domestic-Violence Protection Officer and Protection-Order Route Navigator`
- **Route**: `/learn/domestic-violence-protection-officer-route-navigator`
- **Route Module**: `src/learn/routes/domestic-violence-protection-officer-route-navigator.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*`, `package.json`, or unrelated files)
- **Feature Directory**: `src/features/domesticViolenceRouteNavigator/`

## Acceptance Criteria Mapping

1. **Show Verified District Contact Details and Emergency Support Options (`catalog.js`, `navigatorEngine.js`, `DomesticViolenceRouteNavigator.jsx`)**:
   - Persistent 24x7 national helpline strip with validated `tel:` links: `112` (ERSS Police/Medical), `181` (Women Helpline / One Stop Centre Sakhi), `14490` & `7827170170` (NCW 24x7 Helplines), `15100` (NALSA Free Legal Aid), `1098` (Childline), `14567` (Elderline), and `1930` (National Cyber Crime Helpline).
   - Filterable **Verified District Contacts & Support Directory** covering official `.gov.in` / `.nic.in` portals (Mission Shakti OSC locator, NALSA/DLSA, eCourts District Courts, NCW, Delhi WCD, Maharashtra WCD, Karnataka DWCD, Kerala WCD, Tamil Nadu Social Welfare), support channels (Protection Officers, One Stop Centres, Registered Service Providers, Shelter Homes, Medical Facilities, Magistrate/DLSA), freshness metadata (`Fresh <= 90 days`, `Aging 91–180 days`, `Stale > 180 days`), non-fabrication labels for sub-district office details, deliberate shelter address confidentiality, and structural separation from `[Illustrative Demo]` entries.

2. **Explain Available Categories of Relief in Plain Language with Legal Citations (`catalog.js`, `navigatorEngine.js`, `DomesticViolenceRouteNavigator.jsx`)**:
   - Interactive **Protection Officer & Route Navigator** mapping situation, relationship role (wife, live-in / relationship in the nature of marriage, mother/sister/daughter in shared household, or trusted supporter under PWDVA Sec. 4), preferred first entry channel, and device safety context to relevant statutory roles and step-by-step support/court routes.
   - Searchable **Relief Categories & Citations** directory covering all PWDVA 2005 / Rules 2006 remedies in plain language:
     - **Protection Orders** (`PWDVA Sec. 18`)
     - **Residence Orders & Right to Reside in Shared Household** (`PWDVA Sec. 17 & Sec. 19`)
     - **Monetary Relief & Maintenance** (`PWDVA Sec. 20`, *Rajnesh v. Neha* & `BNSS Sec. 144` disclosure context)
     - **Temporary Child Custody & Safe Visitation** (`PWDVA Sec. 21`)
     - **Compensation & Damages** (`PWDVA Sec. 22`)
     - **Urgent Interim & Ex Parte Orders** (`PWDVA Sec. 23`, `PWDV Rules, 2006 Rule 7 / Form III`)
     - **Immediate Shelter, Medical Aid & Free Legal Aid** (`PWDVA Secs. 6, 7, 9(1)(d)` & `LSA Act, 1987 Sec. 12(c)`)
     - **Order Breach Enforcement, 30-Day Appeal & Parallel Criminal Remedies** (`PWDVA Secs. 29, 31 & 32`; `BNS 2023 Secs. 85–86`)

3. **Offer an Optional Quick-Exit and Local-Only Safety Planning Checklist (`storage.js`, `privacy.js`, `navigatorEngine.js`, `DomesticViolenceRouteNavigator.jsx`)**:
   - Prominent **Quick Exit (Clear & Leave)** button + optional **double-Escape** shortcut (opt-in only) that clears local checklist/notes, clears `localStorage`, resets UI state, and redirects via a strictly HTTPS-validated neutral destination (`resolveSafeQuickExitUrl`), with an honest browser-history notice for shared devices.
   - 12-item 4-stage **Local-Only Safety Planning Checklist** (`1. Device & Browser Privacy`, `2. Emergency Numbers & Escape Plan`, `3. Essential Documents & Financial Access (Offline)`, `4. Medical, Children & Court-Order Safety`) plus a **Documents to Ask About** reference noting that no documents are required to seek urgent rescue, shelter, or medical care.
   - Opt-in local browser persistence (**OFF by default** so nothing is written to `localStorage` unless the user explicitly checks *"Save checklist & notes locally in this browser"*), plus a PII-guarded private note builder and CWE-1236-safe CSV / `.txt` local export.

4. **Never Create Shared/Public Incident Records or Send Notifications Without Explicit User Action (`privacy.js`, `storage.js`, `navigatorEngine.js`, tests)**:
   - Zero network requests (`fetch`, `XMLHttpRequest`, `sendBeacon`), zero server/database writes, zero automatic `localStorage` writes on mount, and zero automatic notifications or calls (`tel:` and file downloads run only on explicit user click).
   - `evaluateDomesticViolenceRoute` enforces `createsSharedOrPublicRecord: false`, `sendsNotificationsWithoutExplicitAction: false`, `submitsOfficialDirOrApplication: false`, `predictsOutcomeOrAmount: false`, and `determinesLegalEligibility: false`.

## Verification

```bash
npx vitest run src/features/domesticViolenceRouteNavigator/ src/learn/LearnRoutes.test.jsx
npx eslint --max-warnings 0 src/features/domesticViolenceRouteNavigator/ src/learn/routes/domestic-violence-protection-officer-route-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/domesticViolenceRouteNavigator/ src/learn/routes/domestic-violence-protection-officer-route-navigator.js
npm run contracts:check
npm run build
```
