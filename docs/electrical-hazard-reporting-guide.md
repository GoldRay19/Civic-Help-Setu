# Public electrical hazard reporting guide

Issues: #3135, #8035  
Route: `/electrical-hazard-guide`  
Navigation entry: `Electrical Hazard Reporting Guide` in [`src/components/Navbar.jsx`](../src/components/Navbar.jsx)

## Safety purpose

This workflow prepares a privacy-minimized report description from a safe
distance and routes citizens to official emergency/utility sources for fallen
wires, exposed equipment, damaged/leaking/burning transformers, leaning poles,
and waterlogged electrical installations.

It **does not** dispatch responders, transmit reports to any utility, or imply
that Civic Help Setu has inspected or verified an asset.

The app must **never** ask users to approach, touch, inspect, climb, stabilize,
measure, photograph closely, or repair electrical equipment.

## Citizen workflow

1. The urgent keep-away warning (`role="alert"`) appears before all tabs and
   form fields, with a validated `112` call/copy control and failure fallback.
2. Citizens can switch to **plain-language mode** at any time.
3. Citizens select a hazard category (`fallen-wire`, `damaged-transformer`,
   `exposed-wire`, `sparking`, `leaning-pole`, `waterlogged-equipment`, or
   `unsafe-installation`). Category-specific keep-away guidance renders inline.
4. Citizens pick a jurisdiction (or `Other State / UT / Rural area` fallback)
   and suspected asset ownership (defaulting to **unclear ownership**, which
   never guesses a single operator and instructs users not to approach equipment
   to read labels).
5. Citizens choose an approximate-location precision control (`broad_area`,
   `landmark`, or `masked_grid`) and enter only minimal area/landmark details.
   No photograph upload or close-up evidence prompt exists.
6. The app warns about and redacts detected sensitive details (phone numbers,
   emails, Aadhaar/PAN-like IDs, door/flat numbers, and exact decimal GPS
   coordinates rounded to ~1.1 km).
7. Potential duplicate hazards in the same jurisdiction and broad area are
   flagged against local follow-up notes so citizens can link to an existing
   note or explicitly confirm a separate hazard.
8. Prepared summaries can be copied (with manual-copy fallback), downloaded as
   `electrical-hazard-local-note.txt`, or tracked locally under **Follow-up
   notes** using a clearly labeled `LOCAL-EH-*` ID (**not** an official utility
   docket number).

## Authoritative sources, ownership, and dates

| Source ID | Issuing authority | Jurisdiction | Official URL | Publication date | Last verified | Cadence | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `src-erss-112` | Ministry of Home Affairs, Government of India | All India (State PSAPs) | `https://112.gov.in/` | Not recorded | 2026-12-30 | 90 days | Verified |
| `src-powermin-rules` | Ministry of Power, Government of India | All India | `https://powermin.gov.in/en/content/rules-framed-under-electricity-act-2003` | Not recorded | 2026-12-30 | 90 days | Verified |
| `src-cea-safety-2023` | Central Electricity Authority (CEA) | All India | `https://cea.nic.in/wp-content/uploads/regulations_cpt/2023/06/pdf_100_183_English-1.pdf` | 2023-06 | 2026-12-30 | 180 days | Verified |
| `src-ndma-safety` | National Disaster Management Authority (NDMA) | All India | `https://ndma.gov.in/` | Not recorded | 2026-12-30 | 90 days | Verified |
| `src-indiacode` | Legislative Department, Ministry of Law & Justice | All India | `https://www.indiacode.nic.in/` | 2003 | 2026-12-25 | 180 days | Verified |
| `src-india-gov-states` | National Informatics Centre (NIC) | All India (States & UTs) | `https://www.india.gov.in/official-website-states-and-union-territories` | Not recorded | 2026-12-25 | 180 days | Verified |
| `src-pgportal` | DARPG | All India (non-emergency only) | `https://pgportal.gov.in/` | Not recorded | 2026-12-25 | 180 days | Verified |
| `src-dl-mcd` | Municipal Corporation of Delhi | Delhi (split ownership) | `https://mcdonline.nic.in/` | Not recorded | 2026-12-25 | 180 days | Verified |
| `src-ka-bbmp` | Bruhat Bengaluru Mahanagara Palike | Bengaluru, Karnataka | `https://bbmp.gov.in/` | Not recorded | 2026-12-25 | 180 days | Verified |
| `src-wb-kmc` | Kolkata Municipal Corporation | Kolkata, West Bengal | `https://www.kmcgov.in/` | Not recorded | 2026-12-25 | 180 days | Verified |
| `src-tn-gcc` | Greater Chennai Corporation | Chennai, Tamil Nadu | `https://www.chennaicorporation.gov.in/gcc/complaints/` | Not recorded | 2026-12-25 | 180 days | Unverified (fault split) |
| `src-up-jansunwai` | Government of Uttar Pradesh | Uttar Pradesh | `https://jansunwai.up.nic.in/` | Not recorded | 2026-12-25 | 180 days | Conflicting |

### Source ownership and update process

1. **Ownership:** Issuing agencies own their portals, statutes, and emergency
   channels. Civic Help Setu maintainers record links and verification dates in
   `src/services/electricalHazardGuideService.js`.
2. **Update workflow:** Before changing a source or enabling a regional contact,
   verify the live official HTTPS page directly, confirm issuing authority,
   jurisdiction, page/publication date (or leave `null` when absent),
   `lastVerifiedAt`, `nextReviewDue`, and ownership boundaries. Submit updates
   through a reviewed pull request.
3. **Review cadence:** Emergency guidance sources use a **90-day** review
   threshold; standard reference portals use a **180-day** threshold. Records
   past threshold automatically surface as **Stale — re-verify**.
4. **Never invent data:** Do not publish unverified phone numbers, availability
   claims, restoration SLAs, or dispatch promises. Note `1912` only with an
   explicit instruction to verify locally.

## UI states and failure handling

- **Loading:** Shows `LoadingState` from `AsyncStatePanel` while keeping the
  urgent safety alert visible.
- **Empty:** Shows `EmptyState` when no draft or saved follow-up notes exist.
- **Stale-data:** Automatically displays a non-blocking warning banner when any
  source exceeds its 90-day or 180-day verification policy.
- **Error:** Shows `ErrorState` with a retry control that preserves entered
  location and description text in memory.
- **Unavailable-source / offline:** Triggered when regional records are absent,
  marked `unavailable`, offline, or when a contact URL fails validation
  (non-HTTPS, malformed, missing, or user-flagged via **"Link didn't open?"**).
  Broken links are replaced with safe copyable text, retry controls, and the
  `india.gov.in` directory fallback.

## Privacy and limitations

- Memory-only by default; saving sanitised follow-up notes in `localStorage`
  requires explicit user opt-in and can be cleared with one click.
- No incident location, description, or identifier is placed in URLs, logs, or
  analytics. `createSafeAuditNote` records only action/source/status/date.
- No live outage feed, automated dispatch, or real-time helpline availability
  check is performed.
- Local catalog coverage is intentionally limited; unlisted states/UTs fall
  back to `112` and `india.gov.in` rather than substituting another city's data.

## Automated verification commands

```bash
npx vitest run src/services/electricalHazardGuideService.test.js src/pages/ElectricalHazardReportingGuide.test.jsx src/components/Navbar.test.jsx
npx eslint src/services/electricalHazardGuideService.js src/services/electricalHazardGuideService.test.js src/pages/ElectricalHazardReportingGuide.jsx src/pages/ElectricalHazardReportingGuide.test.jsx
npx eslint -c eslint.security.config.js --max-warnings 0 src/services/electricalHazardGuideService.js src/pages/ElectricalHazardReportingGuide.jsx
npm run build
```

## Manual QA matrix

1. Open `/electrical-hazard-guide` via the navigation drawer and direct URL.
2. Confirm the urgent keep-away warning renders above all tabs and form fields.
3. Verify keyboard radio operation, tab navigation (`ArrowLeft`/`ArrowRight`/
   `Home`/`End`), focus rings, and plain-language toggle.
4. Submit empty form and confirm validation alert and focus movement.
5. Enter a door number, phone number, email, or GPS coordinates and verify
   inline PII warnings and redacted/coarsened summary output.
6. Select "Not sure who owns this asset" and confirm dual/fallback guidance.
7. Save a note, enter a matching hazard in the same broad area, and verify
   duplicate detection plus separate-hazard confirmation.
8. Click "Link didn't open?" and verify copyable text fallback and draft
   preservation.
9. Check narrow mobile viewport (`320px`), `200%/400%` zoom, light/dark themes,
   print preview, and offline mode.
