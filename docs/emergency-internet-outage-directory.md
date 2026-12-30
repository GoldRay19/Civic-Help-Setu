# Emergency Public Internet Service Outage & Citizen Communication Support Directory (`#8132`)

## Scope & Non-Goals

This standalone, low-bandwidth, text-first directory is auto-discovered by `src/learn/LearnRoutes.jsx` at:

- **Route:** `/learn/emergency-internet-outage-directory`
- **Route definition:** [`src/learn/routes/emergency-internet-outage-directory.js`](../src/learn/routes/emergency-internet-outage-directory.js)

It is strictly an **independent civic-information directory**. It is **not** a government authority, telecom operator, emergency dispatch system, or live network-status monitor. Zero pre-existing application files (`src/App.jsx`, `Navbar.jsx`, `Footer.jsx`, or existing outage features) were modified.

## Files Added

- `src/learn/routes/emergency-internet-outage-directory.js`
- `src/features/emergencyInternetOutageDirectory/schema.js`
- `src/features/emergencyInternetOutageDirectory/privacy.js`
- `src/features/emergencyInternetOutageDirectory/catalog.js`
- `src/features/emergencyInternetOutageDirectory/engine.js`
- `src/features/emergencyInternetOutageDirectory/storage.js`
- `src/features/emergencyInternetOutageDirectory/DirectoryPanels.jsx`
- `src/features/emergencyInternetOutageDirectory/EmergencyInternetOutageDirectory.jsx`
- `src/features/emergencyInternetOutageDirectory/workspace.css`
- `src/features/emergencyInternetOutageDirectory/engineAndPrivacy.test.js`
- `src/features/emergencyInternetOutageDirectory/EmergencyInternetOutageDirectory.test.jsx`
- `src/features/emergencyInternetOutageDirectory/EmergencyInternetOutageDirectory.ssr.test.jsx`
- `docs/emergency-internet-outage-directory.md`

## Reused Civic Help Setu Patterns

- `src/learn/LearnRoutes.jsx` auto-discovery route registry (integrated into `/learn`)
- `src/components/common/StandardPageHeader.jsx` (breadcrumbs, title, eyebrow, badge)
- `src/components/common/AsyncStatePanel.jsx` (`LoadingState`, `EmptyState`, `ErrorState`)
- `src/utils/safeContent.js` (`safeHttpUrl`, `safeTelHref`, `sanitizePlainText`)
- `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`)
- `src/utils/printHtml.js` (`fillTextPrintWindow`, `PETITION_PRINT_BODY_STYLE`)
- Repository CSS design tokens (`--text-primary`, `--text-secondary`, `--surface-card`, `--border-main`, `--accent-main`) with safe fallbacks and `@media print` rules

## Source Ownership

| Layer | Official Owner | Referenced Portal |
| --- | --- | --- |
| Telecom disaster response & Intra-Circle Roaming (ICR) | Department of Telecommunications (DoT) | `https://www.dot.gov.in/` |
| Temporary suspension legal framework (`G.S.R. 724(E)`, notified 2024-11-22) | DoT / eGazette of India | `https://egazette.gov.in/` |
| Geo-targeted disaster alerts (CAP) | NDMA / IMD / SDMAs | `https://sachet.ndma.gov.in/` |
| National disaster standards & SEOC/DEOC (`1070` / `1077`) | NDMA & MHA Disaster Management Division | `https://ndma.gov.in/`, `https://ndmindia.mha.gov.in/` |
| Emergency response (`112`) | Ministry of Home Affairs (ERSS) | `https://112.gov.in/` |
| One-way public broadcast radio (MW/SW/FM) | Prasar Bharati (Akashvani) | `https://newsonair.gov.in/`, `https://prasarbharati.gov.in/` |
| Public Wi-Fi framework & registry (directory pointer only) | DoT / C-DOT (PM-WANI) | `https://pmwani.gov.in/`, `https://pmwani.cdot.in/` |
| Consumer outage complaint redressal | TRAI (note: FAQ conflicts with Fourth Amendment `07 of 2026`) | `https://www.trai.gov.in/sites/default/files/2026-11/Regulation_02112026.pdf#page=1`, `https://www.trai.gov.in/faqcategory/complaint` |
| Assisted citizen centres & post-provider grievances | CSC e-Governance / DARPG (CPGRAMS) | `https://csc.gov.in/`, `https://pgportal.gov.in/` |
| State/UT disaster advisories | Respective State Disaster Management Authorities (12 mapped + `india.gov.in` fallback) | See `STATE_PROFILES` in `catalog.js` |
| District-level outage orders & emergency Wi-Fi notices | District Magistrate / DEOC (`1077`) / State Home Department | **Not connected** (marked `unavailable`) |

## Freshness Thresholds & Non-Assumption Rules

Defined in `FRESHNESS_THRESHOLDS_DAYS` (`schema.js`):

- **Outage notices:** aging after **1 day**, stale after **2 days**
- **Alternative communication channels:** aging after **3 days**, stale after **7 days**
- **Public Wi-Fi / info points:** aging after **3 days**, stale after **7 days**
- **State/UT SDMA portals:** aging after **45 days**, stale after **90 days**
- **National official references:** aging after **90 days**, stale after **180 days**

Core safety invariants enforced in `engine.js`:

1. **No implied uptime:** Alternative channels and public Wi-Fi points are never displayed as confirmed working unless `reportedStatus === 'confirmed'` and `lastConfirmedAt` falls within the freshness threshold.
2. **Authority-only Wi-Fi:** Entries with `publishedByAuthority !== true` are flagged `rejected_unverified_publisher` and excluded from offline contact cards.
3. **Conflict visibility:** When active/partial disruption and restored updates exist for the same district (excluding superseded/unavailable entries), the UI flags both and renders a side-by-side comparison warning.
4. **Illustrative sample isolation:** Synthetic test scenarios (`isSyntheticExample: true`, fictional district names) are **off by default** so citizens never mistake test cases for a live outage.

## Privacy & Data Minimization

- **Zero backend submissions** and **no credential collection** (no account passwords, Wi-Fi keys, OTPs, SIM PIN/PUK, private messages, or call-detail records).
- **Memory-only default:** Local storage (`chs_emergency_internet_outage_8132_v1`) is opt-in and persists only `{ stateCode, districtId, includeExamples }`.
- **Safe offline card printing & CSV export:** Uses `fillTextPrintWindow` (no `document.write` or `dangerouslySetInnerHTML`) and neutralizes CSV formula injection (CWE-1236).
- **Local correction draft blocker:** Rejects sensitive patterns and non-allowlisted / non-HTTPS URLs before generating a `isPublicView: false` local draft.

## Update Process for Maintainers

1. Verify each target URL directly on the official `.gov.in` / `.nic.in` / `.cdot.in` / `.org` authority website, checking HTTPS support and redirects.
2. Update `lastVerifiedAt` (`YYYY-MM-DD` or ISO-8601 UTC timestamp) and `publishedAt` (leave `null` if the linked page does not pin an exact publication date).
3. Record any conflicting guidance (such as the TRAI FAQ vs. Fourth Amendment appeal window) in `conflictOrGapNote` and set `verificationStatus` honestly.
4. Add a host to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after confirming official government ownership.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if the persisted preference shape changes) and run the verification commands below.

## Known Limitations

- No live machine-readable government feed exists for district-level internet suspension orders or commercial ISP/telecom outages in India; default outage notices show an honest unconnected/unavailable state.
- PM-WANI registry pointers do not report real-time hotspot uptime, backup power, or emergency safety conditions.
- Only 12 State/UT SDMAs have direct links mapped in this version; remaining States/UTs fall back to `https://www.india.gov.in/official-website-states-and-union-territories`.
- This directory cannot test live call reachability for `112`, `1070`, or `1077` from the user's device.

## Verification Commands

```bash
npx vitest run src/features/emergencyInternetOutageDirectory/ src/learn/LearnRoutes.test.jsx src/utils/safeContent.test.jsx
npx eslint src/features/emergencyInternetOutageDirectory src/learn/routes/emergency-internet-outage-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyInternetOutageDirectory src/learn/routes/emergency-internet-outage-directory.js
npm run build
```
