# Emergency Control Room Contact Validation & Change Monitoring (#8049)

Route: `/learn/emergency-control-room-contact-validation`

## Purpose & Scope

This feature provides a maintainable, low-bandwidth registry framework for
district, state, and national emergency control-room contacts covering four
channel types where officially published:

- Phone (short public emergency codes or verified toll-free lines)
- SMS (published inbound or clearly labeled broadcast-only alerts)
- Web portals (official `.gov.in` / `.nic.in` / statutory pages)
- Accessible alternatives (text-relay, app, or browser-readable channels where officially published)

Every entry displays its **official source URL**, **jurisdiction**,
**last-verified date**, **freshness status**, and **uncertainty notes**.

## Data Provenance & Safety Rules

- `official_reference` entries cite only vetted institutional government URLs
  and widely recognized public short codes (`112`, `1070`, `1077`, `108`, `101`).
  State/district direct landline rosters and officer names are intentionally
  omitted rather than guessed or scraped without stewardship.
- `illustrative_demo` entries use synthetic `DEMO-*` placeholders with
  `allowDial: false` to verify changed-number alerts, superseded links,
  duplicate-office detection, stale warnings, withdrawals, and outage states.
- **No test-calling:** Contributors and reviewers must never test-call emergency
  numbers to verify reachability. Verification relies solely on official
  government portals, gazettes, or written agency notices.
- **Data minimization:** Personal staff names, private phone numbers, emails,
  employee/badge IDs, Aadhaar, PAN, UPI strings, and OTP/PIN values are blocked
  or redacted via `privacy.js` (reusing `src/utils/dataMinimization.js` and
  `src/utils/safeContent.js`) before local persistence or export.

## Source Ownership & Update Process

1. **Institutional owner roles** are tracked on each source record (never
   individual staff names or private contacts).
2. **Freshness SLAs** default to:
   - Current: ≤ 30 days since `lastVerifiedAt`
   - Aging: 31–90 days since `lastVerifiedAt`
   - Stale: > 90 days since `lastVerifiedAt` (triggers prominent stale-data banner)
3. **Change monitoring & duplicate detection (`engine.js`):**
   - `detectChangedNumbers()` compares `changeLog` entries against active
     records and alerts when an old value remains active elsewhere.
   - `detectDuplicateOffices()` checks active records (excluding valid
     `superseded` / `withdrawn` chains) for exact `officeKey` duplicates,
     normalized office name collisions within the same scope, and shared active
     phone tokens across distinct office keys.
4. **Reviewer workflow (`ReviewerWorkflow.jsx`):**
   - Reviewers record confirmations, changed numbers, duplicate flags,
     source outages, or withdrawals with mandatory no-test-call and privacy
     attestations.
   - Queued reviews are stored locally (`localStorage` with in-memory fallback)
     as `LOCAL_REVIEW_ONLY_NOT_PUBLISHED` and can be exported as sanitized JSON.
5. **Quick withdrawal procedure:**
   - When a replacement record exists, mark the old entry `superseded`, link
     `supersededById`, disable dialing, and keep the archived entry for audit.
   - When no replacement exists, mark the entry `withdrawn`, record
     `withdrawnAt`, disable dialing, and direct users to `112`, `1070`, or `1077`.

## Limitations & Uncertainty

- This module runs strictly client-side and does not synchronize with live
  backend services, telecom networks, or agency dispatch systems.
- It cannot guarantee live line availability, wait times, SMS activation, or
  accessible relay availability in a given district or telecom circle.
- Always confirm time-sensitive advisories through official NDMA, SACHET, MHA,
  SDMA, or district NIC portals.
