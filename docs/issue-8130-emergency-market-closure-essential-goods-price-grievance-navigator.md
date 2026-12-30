# Emergency Public Market Closure, Essential Goods Access & Price Grievance Navigator (`#8130`)

## Scope & Route

This standalone civic-information tool is auto-discovered by `src/learn/LearnRoutes.jsx`:

- **Route:** `/learn/emergency-market-closure-price-grievance-navigator`
- **Route module:** [`src/learn/routes/emergency-market-closure-price-grievance-navigator.js`](../src/learn/routes/emergency-market-closure-price-grievance-navigator.js)
- **Feature directory:** `src/features/emergencyMarketPriceGrievance8130/`

Zero pre-existing files were modified (`App.jsx`, `Navbar.jsx`, `Services.jsx`, and other market/consumer features remain untouched).

## Acceptance Criteria Mapping

1. **Attribute market and distribution updates to official sources**
   - Every record in `sources.js` carries `issuingAuthority`, `authorityLevel`, `jurisdiction`, `sourceLabel`, `sourceUrl` (allowlisted credential-free HTTPS), and `verificationStatus`.
   - Hyperlocal district/municipal closure orders are honestly marked `unavailable` with guidance to confirm directly with the District Collector or Municipal Corporation.
2. **Show timestamps and distinguish reported prices from verified notices**
   - Every official record displays `lastCheckedAt` formatted in IST, `publishedAt` (`null` when not pinned to an individual circular), and freshness status (`fresh`, `aging`, `stale`, `missing`, `future_dated`, `unavailable`).
   - Resident-reported price observations live in a separate tab-memory-only scratchpad tagged `resident_reported_unverified`, `isPublicView: false`, `publishedToDirectory: false`, and visually separated via dashed amber styling. They are never merged into the official directory or exported in public CSV downloads.
3. **Provide consumer complaint and legal metrology authority links**
   - National Consumer Helpline (NCH / INGRAM): `https://consumerhelpline.gov.in/` (`1915`, `1800-11-4000`, WhatsApp/SMS `+918800001915`)
   - Formal Consumer Commissions (e-Jagriti): `https://e-jagriti.gov.in/`
   - CPGRAMS: `https://pgportal.gov.in/`
   - Legal Metrology: `https://lm.doca.gov.in/`, `https://emaap.gov.in/`, plus verified state portals (`MH`, `DL`, `KL`, `GA`) and honest `unavailable` gaps for states whose standalone HTTPS URL was not independently verified.
   - Separate regulator for scheduled medicines (DPCO): NPPA Pharma Jan Samadhan (`https://nppaipdms.gov.in/`, `1800-111-255`).
4. **Avoid promising stock availability or publishing unverified accusations**
   - Explicit non-stock-promise banner and per-card disclaimers on all distribution portals (`NFSA`, `IM-PDS`, `DFPD`, `NCCF`, `NAFED`, `Kendriya Bhandar`, `e-NAM`, state PDS portals).
   - `detectAccusationLanguage()` warns residents when drafts contain accusatory/defamatory terms and guides neutral factual wording.
   - `redactFreeText()` strips HTML/control chars and redacts PII, credentials, UPI IDs, IFSC codes, reference IDs, and labeled names.

## Files Added

- `src/learn/routes/emergency-market-closure-price-grievance-navigator.js`
- `src/features/emergencyMarketPriceGrievance8130/schema.js`
- `src/features/emergencyMarketPriceGrievance8130/privacy.js`
- `src/features/emergencyMarketPriceGrievance8130/sources.js`
- `src/features/emergencyMarketPriceGrievance8130/storage.js`
- `src/features/emergencyMarketPriceGrievance8130/engine.js`
- `src/features/emergencyMarketPriceGrievance8130/DirectoryPanels.jsx`
- `src/features/emergencyMarketPriceGrievance8130/EmergencyMarketPriceGrievanceNavigator.jsx`
- `src/features/emergencyMarketPriceGrievance8130/workspace.css`
- `src/features/emergencyMarketPriceGrievance8130/engineAndPrivacy.test.js`
- `src/features/emergencyMarketPriceGrievance8130/EmergencyMarketPriceGrievanceNavigator.test.jsx`
- `src/features/emergencyMarketPriceGrievance8130/EmergencyMarketPriceGrievanceNavigator.ssr.test.jsx`
- `docs/issue-8130-emergency-market-closure-essential-goods-price-grievance-navigator.md`

## Privacy & Persistence

- **Default:** Memory-only (`consentToStoreLocally: false`).
- **Opt-in localStorage key:** `chs_emergency_market_price_grievance_8130_v1`, persisting **only** `schemaVersion`, `consentToStoreLocally`, `selectedState`, and `checkedChecklistIds`.
- **Never persisted or transmitted:** Reported prices, free-text notes, locality strings, grievance drafts, and correction drafts.
- **CSV safety:** `buildPublicDirectoryCsv()` exports only records passing `toPublicDirectoryRecord()` and escapes every cell against formula injection (CWE-1236).

## Verification Commands

```bash
npx vitest run src/features/emergencyMarketPriceGrievance8130/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyMarketPriceGrievance8130 src/learn/routes/emergency-market-closure-price-grievance-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyMarketPriceGrievance8130 src/learn/routes/emergency-market-closure-price-grievance-navigator.js
npm run build
```
