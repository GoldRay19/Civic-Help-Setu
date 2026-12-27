# E-Waste Collection Centre Authorization & Handover Receipt Directory (#6112)

Route: `/learn/ewaste-authorization-directory`

Registered via the zero-conflict `src/learn/LearnRoutes.jsx` registry (`src/learn/routes/ewaste-authorization-directory.js`), and cross-linked from the existing e-waste pages without duplicating them:
- `/ewaste-collection` (`src/pages/EwasteCollectionGuidePage.jsx`, Issue #3602)
- `/e-waste-collection-locator` (`src/pages/EWasteCollectionLocatorPage.jsx`, Issue #4764 — already linked from `src/components/Navbar.jsx`)

## Files
- Data catalog, glossary, journey steps & EN/HI copy: `src/features/ewasteAuthorizationDirectory/catalog.js`
- Privacy, upload blocking & log redaction: `src/features/ewasteAuthorizationDirectory/privacy.js`
- Validation, freshness, duplicates, jurisdiction separation, amendments, RBAC & summary engine: `src/features/ewasteAuthorizationDirectory/directoryEngine.js`
- Safe draft recovery storage (with in-memory fallback): `src/features/ewasteAuthorizationDirectory/storage.js`
- Page & print/responsive styles: `src/features/ewasteAuthorizationDirectory/EwasteAuthorizationDirectoryPage.jsx`, `src/features/ewasteAuthorizationDirectory/directory.css`
- Route registry entry: `src/learn/routes/ewaste-authorization-directory.js`
- Cross-links: `src/pages/EwasteCollectionGuidePage.jsx`, `src/pages/EWasteCollectionLocatorPage.jsx`
- Tests: `privacy.test.js`, `directoryEngine.test.js`, `EwasteAuthorizationDirectoryPage.ssr.test.jsx`

## Authoritative Sources & Upkeep
All official source URLs are restricted to verified HTTPS `.gov.in` / `.nic.in` endpoints already referenced in this repository:
- Central Pollution Control Board (CPCB): `https://cpcb.nic.in/e-waste/` (E-Waste (Management) Rules, 2022)
- CPCB Registration FAQ: `https://eprewastecpcb.in/assets/PDF/faqewaste.pdf#page=7`
- Ministry of Electronics & IT (MeitY): `https://www.meity.gov.in/`
- Maharashtra Pollution Control Board (MPCB): `https://mpcb.gov.in/` and March 2024 directory PDF (`#page=2`)
- Delhi Pollution Control Committee (DPCC): `https://www.dpcc.delhigovt.nic.in/`
- Karnataka State Pollution Control Board (KSPCB): `https://kspcb.karnataka.gov.in/`
- Tamil Nadu Pollution Control Board (TNPCB): `https://tnpcb.gov.in/` and 2025 directory PDF (`#page=63`)
- CPGRAMS Public Grievance Portal: `https://pgportal.gov.in/`

### Maintenance Cadence
1. Recheck all links, publication/effective dates, and `validUntil` end dates every 90 days (aging threshold) and no later than 180 days (stale threshold).
2. Never fabricate renewals, live hours, fees, contacts, or approvals. Keep unavailable dates as `null` so the engine flags them `incomplete`.
3. Use `appendRecordVersion` when amending a record so previous versions remain preserved as `superseded` in `versionHistory` with an auditable `changeHistory` entry.
4. Keep `national`, `state`, `district`, `municipal`, and `agency` records strictly separated.

## Privacy, RBAC & Safety Boundaries
- No `<input type="file">` controls; programmatic upload payloads (`files`, `fileData`, `deviceContents`, `attachments`, `rawDocument`, `idDocument`) are rejected.
- `findSensitiveDataIssues` and `redactForLogs` reject/redact passwords, OTPs, PINs, Aadhaar, PAN, phones, emails, IFSC, UPI IDs, card numbers, and 9+ digit ID/serial/IMEI numbers.
- User-entered handover chronology items are always stamped `origin: 'user_entered'` and `officialStatus: 'not_officially_confirmed'`.
- Reviewer status changes and amendment history updates enforce deny-by-default RBAC reusing `src/services/accessControl.js` (requires `role: 'admin'` and matching jurisdiction scope when assigned).
- Draft recovery uses `localStorage` (`chs_ewaste_auth_directory_draft_v1`, max 32 KB, redacted before save) with graceful in-memory fallback when offline or blocked.
- Multilingual-ready copy is structured in `MESSAGES` (`en` and `hi` included; add additional locale keys without refactoring UI).

## Verification
```bash
npx vitest run src/features/ewasteAuthorizationDirectory/privacy.test.js src/features/ewasteAuthorizationDirectory/directoryEngine.test.js src/features/ewasteAuthorizationDirectory/EwasteAuthorizationDirectoryPage.ssr.test.jsx src/services/ewasteCollectionService.test.js
npm run lint:security
npm run build
```
