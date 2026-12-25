# Heatwave Relief, Cooling-Shelter and Worker Protection Dashboard (#3793)

## Existing application integration

Issue #3793 reuses the existing `/heatwave-action-dashboard` feature route. The page and shared domain service remain in the current navigation; this update does not create a second dashboard or route.

## Data integrity and alert behaviour

- `src/data/heatwaveActionDashboardData.js` holds jurisdiction metadata, translations, generic preparedness steps, and clearly named `HEATWAVE_SYNTHETIC_TEST_FIXTURES` for tests only.
- `OFFICIAL_HEATWAVE_RECORDS` is empty until maintainers verify a real notice or facility record, its issuing authority, source URL, publication date, effective period, and verification date. Synthetic examples are not rendered in the user-facing dashboard.
- The dashboard evaluates source age and expiry against the current runtime date. Dated records are snapshots, not live alerts or real-time facility availability.
- Unavailable districts show an authority portal link and an explicit missing-data message. No unverified emergency, ambulance, or labour contact numbers are displayed.
- Worker guidance is general and non-diagnostic. It does not state local legal duties or replace emergency services or clinicians.

## Source maintenance and limits

- Civic Help Setu maintainers own review of records added to `OFFICIAL_HEATWAVE_RECORDS`. Before publishing a record, check the issuing authority's original page and retain its canonical URL, publication date, effective period, last-verified date, and jurisdiction.
- Freshness is calculated from saved record metadata. The dashboard does not automatically monitor source pages or deliver live heat alerts; maintainers need to recheck records when the authority updates a notice and before relying on seasonal information.
- No verified heat-alert, cooling-centre, water-point, or worker-advisory records are bundled. The jurisdiction links are navigation aids, not proof that a current heat notice or facility listing exists.
- Resident observations and chronology entries are browser-local. There is no direct authority submission, remote storage, public moderation queue, or authority-response integration in this feature.

## Resident reports and privacy

Residents can save a closed-facility, access-barrier, water, ORS, shade, or hours observation as a private browser draft. The form does not transmit a report, contact an authority, or change a listing. Residents must use the linked authority portal to find a current reporting channel. Draft persistence requires explicit browser-storage consent and uses the shared sensitive-storage guard. Inputs are checked for common personal identifiers and credentials; users are still told not to add private details.

The page does not expose local review buttons as official moderation actions. Manual milestones and chronology exports are user-controlled. The application does not collect a diagnosis, identity document, or medical record.

## Verification

The service tests cover jurisdiction routing, unavailable records, source staleness and expiry, conflict handling, synthetic fixture isolation, duplicate facility observations, privacy rejection, consent-gated local storage, and chronology export. Page tests cover the static-not-live alert notice, empty/error states, keyboard tab navigation, multilingual/low-bandwidth mode, private observation drafts, and export.

## Manual QA

1. Open `/heatwave-action-dashboard` on desktop and a narrow mobile viewport.
2. Verify no sample facility, heat alert, or unverified hotline is rendered as official data; the unavailable state links to the selected authority portal.
3. Switch districts and languages, enable low-bandwidth mode, and use the dashboard tabs with keyboard arrows, Home, and End.
4. Save a closed-facility and an accessibility-barrier observation. Confirm it is described as browser-local and not submitted.
5. Try adding a phone number or identity information. Confirm validation rejects it.
6. Enter a private milestone and export its chronology. Confirm stored data requires explicit consent and can be cleared by revoking consent.
7. Seek current alerts and facility reporting instructions through the linked authority portal; do not use this dashboard as a live alert feed.
