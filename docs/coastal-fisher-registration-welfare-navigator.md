# Coastal Fisher Registration and Welfare Scheme Navigator (`#7321`)

## Scope & Safeguards
Civic Help Setu is an **independent informational platform**. This workflow:
- Provides jurisdiction-aware routing across **9 coastal States, 4 coastal Union Territories, and an Unlisted fallback**.
- Covers fisher identity registration (NFDP / State ID), vessel & crew documentation (ReALCRaft), welfare benefits & insurance (PMMSY / NFDB), seasonal fishing ban windows (61-day uniform EEZ ban), document checklists, and official grievance channels (District/State offices & CPGRAMS).
- **Does NOT** imply government affiliation, issue licences or ID cards, check live beneficiary/payment status, accept official grievances, guarantee outcomes, or collect unnecessary personal data.

## Route & Zero-Conflict Architecture
- **Route:** `/learn/coastal-fisher-registration-welfare-navigator`
- **Auto-discovered route file:** [`src/learn/routes/coastal-fisher-registration-welfare-navigator.js`](../src/learn/routes/coastal-fisher-registration-welfare-navigator.js) (loaded automatically by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, or shared registries).
- **Feature directory:** [`src/features/coastalFisherRegistrationNavigator/`](../src/features/coastalFisherRegistrationNavigator/)
  - `schema.js` — Enums, strict ISO calendar date validation, HTTPS official-host allowlist, and validators for sources, local notes, and correction drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds vessel registration, NFDP/fisher ID, bank/IFSC/UPI/card, OTP, personal name, and DMS GPS redaction, last-4 reference masking, safe URL/tel helpers, and CWE-1236 formula-safe CSV escaping.
  - `catalog.js` — Verified `official_reference` sources (central + all coastal States/UTs), uniform 61-day EEZ ban schedules, track metadata, vessel-class profiles, tailored document checklist, and strictly separated `illustrative_demo` edge-case records (`missing`, `conflicting`, `expired`, `unavailable`).
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy and civic glossary.
  - `engine.js` — Pure UTC freshness evaluation, catalog health summary, 4-tier authority resolution, source filtering, redacted printable summary, and CSV export builder.
  - `storage.js` — On-device-only persistence (`chs_coastal_fisher_registration_welfare_v1`) with pre-save redaction, masked references, corrupt-storage recovery, and in-memory fallback.
  - `NavigatorPanels.jsx` — Accessible UI panels for routing & rules, document checklist, welfare & seasonal ban window, sources & data quality, private notes, and correction-report drafting.
  - `CoastalFisherRegistrationNavigator.jsx` — Responsive 6-tab workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), skip link, live region announcements, offline detection, and loading/empty/error/retry states.
  - `workspace.css` — Mobile-first styles with dark/light fallbacks, `:focus-visible` outlines, 40–42px targets, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Explicit Non-Invention Policy
- Exact state-specific registration fees, annual subsidy rupee amounts, and district submission deadlines vary by revision and financial year. Where not verified verbatim from a current circular, this navigator explicitly marks them as **missing/verify directly on official portal** rather than inventing figures.
- Central EEZ uniform fishing ban baseline reflects Department of Fisheries orders: **East Coast (15 April–14 June)** and **West Coast (1 June–31 July)** for 61 days, with traditional non-motorized units exempt in the EEZ. State/UT territorial-water bans (up to 12 NM) and enclave orders (notably Puducherry's Mahe enclave on the West Coast vs. Puducherry/Karaikal/Yanam on the East Coast) must always be confirmed annually.
- Live application, DBT payment, and harbour-closure APIs are **not connected**.

## Update & Maintenance Process
1. Open the **6. Report Correction** tab in the navigator to draft a redacted report citing an official `.gov.in` / `.nic.in` / `.res.in` HTTPS URL.
2. Submit the draft on the repository GitHub issue tracker.
3. Maintainers verify the official notification, update `catalog.js` (and `OFFICIAL_HOST_ALLOWLIST` in `schema.js` if a new official host is added), refresh `lastVerifiedDate` (`YYYY-MM-DD`), and run verification tests.

| Freshness Tier | Age (UTC) | Action |
| --- | --- | --- |
| Fresh | `0–90` days | Routine monitoring |
| Aging | `91–180` days | Queue re-verification on official portal |
| Stale / Unknown | `> 180` days or `null` | Show warning banner; re-verify URL, rule version & dates |

## Verification Commands
```bash
npx vitest run src/features/coastalFisherRegistrationNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/coastalFisherRegistrationNavigator src/learn/routes/coastal-fisher-registration-welfare-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/coastalFisherRegistrationNavigator src/learn/routes/coastal-fisher-registration-welfare-navigator.js
npm run build
```
