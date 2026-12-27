# Ward-Level Public Toilet Water Availability and Maintenance Audit (`#6090`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/ward-toilet-water-maintenance-audit`
  - Registry file: [`src/learn/routes/ward-toilet-water-maintenance-audit.js`](../src/learn/routes/ward-toilet-water-maintenance-audit.js)
  - Zero edits to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, shared locale files, or existing toilet pages — avoids merge conflicts with concurrent PRs.
- **Feature module:** [`src/features/wardToiletAudit/`](../src/features/wardToiletAudit/)
  - `catalog.js` — Frozen ward-level records across 5 distinct jurisdictions (`national`, `state`, `district`, `municipal`, `agency`), accessibility attributes, water availability status, maintenance notices, revision history, jurisdiction-scoped checklist steps, plain-language glossary, and illustrative demo user reports.
  - `auditEngine.js` — Pure logic for schema validation, freshness/expiry checks, strict status-integrity gating, jurisdiction boundary enforcement, PII/credential/OTP/bank redaction, duplicate detection, review controls with role checks & audit history, CSV formula escaping, and summary formatting.
  - `storage.js` — Offline-first `localStorage` persistence with sensitive-pattern redaction and SSR-safe in-memory fallback.
  - `translations.js` — Multilingual UI copy (`en`, `hi`, `bn`, `ta`). Official source records stay in published English.
  - `WardToiletAuditWorkspace.jsx` & `workspace.css` — Accessible, responsive 5-tab workspace with keyboard navigation, print styles, reduced-motion support, and loading/empty/offline/retry/error states.

## Relationship to Existing Sanitation Features
Existing pages are preserved untouched and cross-linked from the workspace header:
| Existing Feature | Route | Distinct Role |
| --- | --- | --- |
| `PublicToiletDirectory.jsx` | `/public-toilets` | Live facility status cards/table/map & operator workspace |
| `PublicToiletAuditNetworkPage.jsx` | `/public-toilet-audit-network` | Multi-state audit network (#4317) |
| `PublicToiletReporterWorkspace.jsx` | `/public-toilet-reporter` | Quick anonymous defect reporting |
| **This feature (#6090)** | `/learn/ward-toilet-water-maintenance-audit` | Ward-level water availability & maintenance notice audit with jurisdiction-separated checklists, revision/superseded history, duplicate detection, and local review queue |

## Provenance, Freshness & Status Integrity
- Every source record includes `issuingAuthority`, `jurisdiction`, `sourceUrl` (`https://` only), `publicationDate`, `effectiveDate`, `lastVerifiedAt`, `verificationStatus`, `revisionHistory`, and deterministic SHA-256 `sourceChecksum`.
- Freshness thresholds: `water_notice` (**7 days**), `maintenance_notice` (**14 days**), `ward_directory` (**90 days**), `accessibility_standard` (**180 days**).
- `deriveDisplayStatus()` returns `official_verified` only when the record is `verified`, uses an `https://` source URL, has a valid non-future verification date inside threshold, and is not `superseded`, `conflicting`, `incomplete`, or `unavailable`.
- User-entered observations are always locked to `sourceKind: 'user_observation'` and `isOfficialStatus: false`, even after reviewer approval.

## Privacy & Security Controls
- Reuses `minimizeForExternal`, `redactPersonalData`, `redactSecrets` (`src/utils/dataMinimization.js`), `safeHttpUrl`, `sanitizePlainText` (`src/utils/safeContent.js`), and `canonicalStableStringify`, `sha256HexSync` (`src/data/dataQualityPortalData.js`).
- Blocks passwords, OTPs, bank account numbers, IFSC codes, Aadhaar/PAN, phone numbers, emails, and residential addresses from local submissions, reviewer notes, and audit logs.
- CSV export neutralizes spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Maintenance & Verification
1. Re-verify cited government portal URLs and `lastVerifiedAt` dates on threshold expiry (do not bulk-bump dates without inspection).
2. Preserve superseded records with `verificationStatus: 'superseded'` and `supersededById` pointing to the replacement record.
3. Run verification checks before merging:
```bash
npx vitest run src/features/wardToiletAudit src/learn/LearnRoutes.test.jsx
npx eslint src/features/wardToiletAudit src/learn/routes/ward-toilet-water-maintenance-audit.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/wardToiletAudit src/learn/routes/ward-toilet-water-maintenance-audit.js
npm run build
```
