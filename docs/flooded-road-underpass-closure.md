# Flooded Road and Underpass Closure Verification Tool

Route: `/learn/flooded-road-underpass-closure` (auto-registered via `src/learn/routes/flooded-road-underpass-closure.js` and listed on `/learn`).

## Purpose

Provides a plain-language, low-bandwidth, keyboard-accessible workflow for reporting and verifying:

- Waterlogged roads
- Submerged underpasses and subways
- Officially closed public routes

Community submissions are **always marked `unverified`** until checked by traffic, municipal, highway, or disaster-management authorities. This tool **never generates safe routes** from unverified, stale, conflicting, or unavailable data.

## Safety Guarantees

- Persistent warning banner urges users never to enter flooded roads or submerged underpasses.
- `evaluateRouteGuidance()` unconditionally blocks generated routes (`safeRouteGenerated: false`, `allowed: false`) for unverified community reports, conflicting updates, stale notices, unavailable sources, and closed/restricted corridors.
- Conflicting community reports (for example, one claiming a lane looked passable while another reports flooding) and conflicts against official notices are preserved rather than silently merged or overwritten.

## Source Ownership and Verification

All authoritative links reuse verified canonical HTTPS portals already cited in Civic Help Setu:

- **NDMA / NDMA SACHET** (`https://ndma.gov.in/`, `https://sachet.ndma.gov.in/`) — national urban flood safety guidance and geo-targeted alerts.
- **IMD** (`https://mausam.imd.gov.in/`) — official district rainfall outlooks (indicates risk, not road passability).
- **MoRTH / NHAI** (`https://morth.gov.in/`, `https://www.nhai.gov.in/`) — National Highway corridor jurisdiction.
- **Municipal portals** — BMC/MCGM (`https://www.mcgm.gov.in/`), MCD (`https://mcdonline.nic.in/`), GCC (`https://chennaicorporation.gov.in/`), and BBMP (`https://bbmp.gov.in/`).
- **CPGRAMS** (`https://pgportal.gov.in/`) — formal central grievance escalation (not for emergency rescue).

Each displayed source includes its URL, jurisdiction, last-verified date (`2026-12-30`), and key limitations. No local control-room phone numbers, office hours, or restoration timelines are fabricated.

## Update Process

1. **Community reporting:** Residents submit approximate corridor/landmark details, hazard type, severity, observation timestamp (IST), optional coordinates (automatically rounded to 2 decimal places / ~1.1 km grid), and a minimized note. Sensitive data patterns (phone, email, Aadhaar, PAN, vehicle plate, OTP, credentials, bank/UPI/card details, and precise coordinates) are stripped using `src/utils/dataMinimization.js`, `src/utils/safeContent.js`, and feature redaction rules.
2. **Duplicate clustering:** Reports with the same jurisdiction and hazard type within 500 m (approximate) or the same normalized corridor key inside a 4-hour rolling window are grouped without losing individual reports or dissent.
3. **Freshness checks:** Community observations are flagged stale after **6 hours**; official closure notices are flagged stale after **24 hours**; static reference portals carry a **180-day** review cadence.
4. **Official closure publishing (local demo simulation):** Only `traffic_police`, `municipal_body`, `disaster_management`, or `highway_authority` roles may publish. Publishing requires an HTTPS source URL, authority name, and summary. Updating an existing active corridor requires selecting the notice to supersede, which marks the previous version `superseded` and appends an immutable history entry.

## Failure and Fallback States

- `loading`: accessible `role="status"` loading notice.
- `empty`: shown when filters return zero official notices and zero clusters, with explicit warning that no reports do not mean a road is safe.
- `stale-data`: stale badges and blocked advisories on outdated observations (>6h) and notices (>24h).
- `error`: `role="alert"` load error with retry action, plus inline form validation errors and storage-fallback notices.
- `unavailable-source`: explicit offline/unavailable notice blocking route advisories while preserving official links and local drafting.

## Limitations

- All seeded community observations and official notices are labeled `illustrative_demo`. No live municipal, traffic police, railway, or weather API is connected.
- Publishing in the Authority Review tab is a **local browser simulation** and does not transmit notices to any government body.
- Browser storage is used offline-first with automatic fallback to in-memory session state when `localStorage` is blocked.
- Because road, drain, and underpass ownership often splits across ULBs, State PWDs, NHAI, and Railways, users must confirm active closures on official portals and obey on-site barricades.
