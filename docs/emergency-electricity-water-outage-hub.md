# Emergency Electricity & Water Outage Impact Reporting Hub (#8041)

**Route:** `/learn/emergency-electricity-water-outage-hub`  
**Module:** `src/features/emergencyElectricityWaterOutageHub/`  
**Route Registration:** `src/learn/routes/emergency-electricity-water-outage-hub.js` (auto-discovered by `src/learn/LearnRoutes.jsx`)

## Purpose

A responsive, plain-language, keyboard-accessible, low-bandwidth civic information workspace for major electricity and water disruptions. Residents can:

- Filter timestamped disruption notices by locality/keyword, jurisdiction, utility (`electricity` / `water`), and record class.
- View **confirmed official estimates** strictly separated from **unverified observations** (community reports and local drafts).
- Inspect automated **duplicate incident**, **conflicting ETA / status**, **stale-data (> 24h)**, and **missing/unavailable data feed** warnings.
- Generate, copy, download (`.txt`), or print a plain-text **offline summary**.
- Draft structured impact reports locally without collecting sensitive health details, household vulnerability details, or personal identifiers.
- Reach authoritative official portals, complaint channels, and emergency safety guidance (`112 / 1912` electricity, `112 / 1916` water).

## Source Ownership & Update Process

All official source URLs, helplines, and verification dates reuse existing verified repository modules — no external contacts, availability guarantees, or timelines are invented:

| Source / Authority | Jurisdiction | Utility | Last Verified | Repo Origin |
| --- | --- | --- | --- | --- |
| NDMA (`https://ndma.gov.in`) | All India | Electricity & Water | 2026-11-25 | `publicUtilityOutageCorrelation/catalog.js` |
| SACHET (`https://sachet.ndma.gov.in/`) | All India | Electricity & Water | 2026-12-28 | `emergencyRestorationDashboard/catalog.js` |
| Ministry of Power (`https://powermin.gov.in`) | All India | Electricity | 2026-11-10 | `publicUtilityOutageCorrelation/catalog.js` |
| Delhi Power Dept / BSES (`https://power.delhi.gov.in`, `https://www.bsesdelhi.com`) | Delhi (IN-DL) | Electricity | 2026-11-20 | `utilityOutageAssistanceService.js` |
| UPPCL — MVVNL (`https://uppcl.org`) | Uttar Pradesh (IN-UP) | Electricity | 2025-02-01 (flagged stale) | `utilityOutageAssistanceService.js` |
| Delhi Jal Board (`https://delhijalboard.delhi.gov.in`) | Delhi (IN-DL) | Water | 2026-11-18 | `waterMeterDisputeService.js` |
| BWSSB (`https://bwssb.karnataka.gov.in`) | Bengaluru, Karnataka (IN-KA) | Water | 2026-11-15 | `waterMeterDisputeService.js` |
| PMC Water Supply (`https://www.pmc.gov.in/en/water-supply`) | Pune, Maharashtra (IN-MH) | Water | 2026-11-01 | `waterBillTariff.js` / `waterMeterDisputeService.js` |
| IGOD Districts (`https://igod.gov.in/districts`) | All India | Electricity & Water | 2026-12-28 | `emergencyRestorationDashboard/catalog.js` |

### Update Process

1. Re-check each official `.gov.in` / utility portal directly before updating `sourceUrl`, `helpline`, or `lastVerifiedDate` in `catalog.js` (and in the upstream shared service files when applicable).
2. Sources older than `90` days are automatically flagged as **Stale — re-verify** (for example, `uppcl.org`, last verified `2025-02-01`).
3. Live outage notices older than `24` hours are automatically flagged as **Stale-data warning**.
4. Missing URLs, missing timestamps, or unavailable upstream feeds are rendered as **Unavailable / missing** rather than filled with guessed data.

## Data Quality Logic (`engine.js`)

- **Confirmed vs Unverified separation:** Only records with `recordClass === 'confirmed_official'` AND a valid `http(s)` `sourceUrl` (via `safeHttpUrl`) are listed under **Confirmed official estimates**. All others — including local impact reports — are classified as **Unverified observations**.
- **Duplicate incident detection:** Groups notices sharing normalized utility and locality within a `6`-hour window or matching `corridorKey`. Preserves all notices side by side so official revisions are never hidden.
- **Conflicting ETA detection:** Flags normalized utility + locality groups where ETAs differ by more than `2` hours or where one record states `restored` while another states `active` or `partial`. Uncertainty is surfaced without guessing which claim is correct.
- **Missing & unavailable feeds:** Flags feeds with `status: 'missing' | 'unavailable'`, invalid/missing `sourceUrl`, or missing `lastFetchedAt`.

## Privacy & Data Minimization (`privacy.js`, `storage.js`)

- Blocks and offers redaction for:
  - **Personal identifiers:** Aadhaar-like 12-digit numbers, PAN, phone numbers, email addresses, UPI handles, consumer/meter/account IDs, exact house/flat/plot numbers, OTP/passwords/biometrics.
  - **Sensitive health details:** medical devices (e.g., dialysis, ventilator, oxygen concentrator), conditions, pregnancy, disability.
  - **Household vulnerability details:** BPL/ration card status, income, elderly living alone, infant at home, caste/religion, domestic abuse disclosures.
- Plain-text sanitization (`sanitizePlainText`) removes HTML/script tags and control characters; external URLs pass through `safeHttpUrl`.
- Zero backend uploads. Local persistence in `localStorage` (`chs_emergency_outage_hub_v1`) is **off by default** and requires explicit user opt-in, with a one-click clear button.

## Limitations

- `SAMPLE_DISRUPTION_NOTICES` and `SAMPLE_DATA_FEEDS` are **illustrative offline scenarios**, not live government feeds or telemetry.
- Civic Help Setu is **not** a government service, legal determination, or emergency dispatch system. For active hazards, call `112` or the verified utility helpline directly.
- Heuristic regex guards reduce accidental entry of sensitive health, vulnerability, and PII details, but cannot catch every possible phrasing; residents should avoid entering identifying or medical information.
