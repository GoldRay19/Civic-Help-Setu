# District Service Centre Performance and Citizen Feedback Directory (`#7335`)

## Scope

Independent, privacy-safe civic-service directory and routing workflow at `/learn/district-service-centre-performance-feedback-directory`.

Features included:
- Verified directory of authorised citizen service centre channels across Indian states/UTs and the national CSC/Digital Seva network.
- Supported services, published fee rule summaries, accessibility disclosures, and official grievance/escalation pathways — each linked to an allowlisted HTTPS `.gov.in` / `.nic.in` official source with jurisdiction and `lastVerified` date.
- Explicit transparency for missing (`incomplete`), `conflicting`, expired (`stale`, >180 days), aging (91–180 days), and `unavailable` data.
- Jurisdiction-aware service routing workflow with plain-language explanations, interactive locally persisted document/evidence checklist, and clear follow-up steps.
- Local, privacy-safe citizen visit observation log with automatic PII/secret redaction, masked references, safe CSV export (CWE-1236 formula neutralization), and clearly labeled illustrative sample records.
- Correction-process draft builder (no automated external submission) and bilingual UI (`en` / `hi`).

## Files Added (Zero Shared File Modifications)

- `src/learn/routes/district-service-centre-performance-feedback-directory.js`
- `src/features/districtServiceCentreDirectory/schema.js`
- `src/features/districtServiceCentreDirectory/privacy.js`
- `src/features/districtServiceCentreDirectory/catalog.js`
- `src/features/districtServiceCentreDirectory/engine.js`
- `src/features/districtServiceCentreDirectory/storage.js`
- `src/features/districtServiceCentreDirectory/translations.js`
- `src/features/districtServiceCentreDirectory/workspace.css`
- `src/features/districtServiceCentreDirectory/DirectoryPanels.jsx`
- `src/features/districtServiceCentreDirectory/DistrictServiceCentreDirectory.jsx`
- `src/features/districtServiceCentreDirectory/engine.test.js`
- `src/features/districtServiceCentreDirectory/privacyAndSchema.test.js`
- `src/features/districtServiceCentreDirectory/DistrictServiceCentreDirectory.test.jsx`
- `src/features/districtServiceCentreDirectory/DistrictServiceCentreDirectory.ssr.test.jsx`
- `docs/district-service-centre-performance-feedback-directory.md`

## Assumptions & Explicit Limitations

1. **No live integration:** Civic Help Setu does not query live counter token counts, operator attendance, queue wait times, or booking APIs. Every centre record explicitly sets `isLiveStatusIntegrated: false`.
2. **No fabricated values:** Street addresses, local phone numbers, individual kiosk coordinates, and official citizen star ratings are intentionally omitted rather than invented.
3. **Fees & timelines vary locally:** Portal schedule links and general RTPS/citizen-charter notes are displayed; district circulars and itemised official receipts govern actual charges and SLA deadlines.
4. **Local-only citizen notes:** Feedback entries and checklist progress are stored strictly in `localStorage` under `chs.district_service_centre_directory.v1` (with memory fallback for SSR/restricted browsers) and are never published as official government ratings.
5. **Independent platform safeguard:** Civic Help Setu is an independent informational platform and does not imply government affiliation or guarantee outcomes.

## Verification & Update Process

- **Freshness thresholds (`schema.js`):**
  - `0–90 days`: `verified`
  - `91–180 days`: `aging` (recheck recommended)
  - `>180 days`: `stale` (expired — confirm before visiting)
  - Missing date: `unavailable`
- **How to update a record:**
  1. Confirm the active HTTPS `.gov.in` or `.nic.in` source URL and check for superseding fee/RTPS/accessibility notifications.
  2. Add any new host to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying it is an official government domain.
  3. Update `lastVerified` (`YYYY-MM-DD`), `verificationNote`, and `dataFlags` / `missingFields` / `conflictNote` in `catalog.js`.
  4. Increment `CATALOG_RULE_VERSION` in `schema.js`.
  5. Run the test suite (`privacyAndSchema.test.js` verifies every source URL, provenance link, and `isLiveStatusIntegrated: false` invariant).
- **Correction process for contributors/users:** Use the in-app **Corrections & Grievance** tab to generate a redacted, official-source-backed draft for manual review via the repository issue tracker.

## Privacy & Security Safeguards

- Strict HTTPS allowlist in `privacy.js` blocks HTTP, embedded credentials, custom ports, `localhost`, IP literals, URL shorteners, and unlisted domains.
- Automatic detection & redaction removes Aadhaar-like 12-digit numbers, PAN, email, UPI, phone numbers, OTP/password/PIN/tokens, bank/IFSC strings, 5+ decimal GPS coordinates, and labeled private/staff names.
- CSV export neutralizes leading formula characters (`=`, `+`, `-`, `@`, `\t`, `\r`) to mitigate CWE-1236.
- No `dangerouslySetInnerHTML`, `innerHTML`, `document.write`, `eval`, or `new Function`.
