# Emergency Public Records Preservation & Document Replacement Navigator (`#8131`)

## Scope & Non-Goals

Standalone, cross-department civic guide auto-discovered via `src/learn/LearnRoutes.jsx`:

- **Route:** `/learn/emergency-public-records-replacement-navigator`
- **Route file:** [`src/learn/routes/emergency-public-records-replacement-navigator.js`](../src/learn/routes/emergency-public-records-replacement-navigator.js)

This tool is strictly an **information and navigation aid**. It is **not** a government department, police station, registrar, revenue office, or legal authority, and does **not** accept document uploads, submit applications, issue certified copies, or guarantee fees, waivers, or outcomes.

Zero pre-existing files were modified (`src/App.jsx`, `Navbar.jsx`, and all other features remain untouched).

## Files Added

- `src/learn/routes/emergency-public-records-replacement-navigator.js`
- `src/features/emergencyPublicRecordsNavigator/schema.js`
- `src/features/emergencyPublicRecordsNavigator/privacy.js`
- `src/features/emergencyPublicRecordsNavigator/sources.js`
- `src/features/emergencyPublicRecordsNavigator/storage.js`
- `src/features/emergencyPublicRecordsNavigator/navigatorEngine.js`
- `src/features/emergencyPublicRecordsNavigator/NavigatorPanels.jsx`
- `src/features/emergencyPublicRecordsNavigator/EmergencyPublicRecordsNavigator.jsx`
- `src/features/emergencyPublicRecordsNavigator/workspace.css`
- `src/features/emergencyPublicRecordsNavigator/navigatorAndPrivacy.test.js`
- `src/features/emergencyPublicRecordsNavigator/EmergencyPublicRecordsNavigator.test.jsx`
- `src/features/emergencyPublicRecordsNavigator/EmergencyPublicRecordsNavigator.ssr.test.jsx`
- `docs/issue-8131-emergency-public-records-navigator.md`

## Acceptance Criteria Mapping

1. **Map document types to the responsible official authority:** 16 document entries across all 5 core domains (`land`, `education`, `identity`, `pension`, `civil`), each specifying the responsible authority, loss-reporting channel, digital-recovery path, certified/duplicate copy process, and linked official sources.
2. **Acceptable alternatives & official fee/deadline sources:** Every document entry lists practical acceptable alternatives (e.g., DigiLocker/IT-Act digital records, e-Aadhaar/Masked Aadhaar, e-PAN, e-EPIC, certified register extracts, bank-certified PPO statements) and points to the live official fee/deadline source portal rather than inventing unverified fees or SLAs.
3. **Warn against uploading unredacted identity documents to public reports:** Prominent always-visible warning banner on SSR and every tab, plus client-side redaction (`privacy.js`, reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`), reference masking (`****1234`), and `isPublicView: false` isolation on private packets and correction drafts.
4. **State-specific variations, source dates, and scam prevention:**
   - 19 state/UT profiles plus `OTHER` fallback (explicitly disclosing transitions/gaps such as Telangana's Dharani -> Bhu Bharati migration, Tamil Nadu's `crstn.org`, Delhi Police's `lostfound.delhipolice.gov.in`, and Madhya Pradesh's unpinned SDMA link).
   - Source catalog tracks `publicationDate` (`null` where unpinned; `2023-08-11` / effective `2023-10-01` for RBD Amendment Act 2023), `lastVerifiedDate`, `verificationStatus`, and dynamic freshness evaluation.
   - Scam prevention covers 6 actionable rules, an offline **Official Domain Verifier** (rejects spoofed `.gov.in.` hosts, insecure HTTP, embedded credentials, and unlisted domains), and official reporting links (`1930` / `cybercrime.gov.in`, `sancharsaathi.gov.in`).
   - Free legal aid highlights **Legal Services Authorities Act, 1987 Section 12(e)** for disaster victims (`15100` / `nalsa.gov.in`), Tele-Law (`tele-law.in`), and CPGRAMS/CPENGRAMS (`pgportal.gov.in`).

## Privacy & Storage Guarantees

- **Memory-only default:** `consentToStoreLocally` defaults to `false`; nothing writes to `localStorage` (`chs_emergency_records_8131_v1`) without explicit opt-in.
- **Allowlisted persistence only:** Free-text notes and reference hints are never stored.
- **Graceful recovery:** Corrupted JSON, schema mismatch, blocked storage, and `QuotaExceededError` fall back to memory-only mode with a visible status notice.
- **CSV safety (CWE-1236):** `escapeCsvCell()` neutralizes spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`, including after leading whitespace).

## Verification Commands

```bash
npx vitest run src/features/emergencyPublicRecordsNavigator/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyPublicRecordsNavigator src/learn/routes/emergency-public-records-replacement-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyPublicRecordsNavigator src/learn/routes/emergency-public-records-replacement-navigator.js
npm run build
```
