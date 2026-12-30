# Industrial Hazard Incident Reporting and Public Safety Information Hub

Issues #6864 and #6884

## Purpose and entry points

Residents can identify an official starting point, prepare a factual checklist and follow up with the receiving office. The workspace is available at `/learn/industrial-hazard-incident-reporting` and in International Support under the existing industrial hazard journey. It does not receive reports, dispatch responders, determine responsibility or guarantee an outcome.

For immediate danger or uncertainty, the workspace directs users to emergency services on 112 in India. Do not approach or handle unknown material. Users outside India should use their local emergency service.

## Data flow and jurisdiction

The browser accepts fixed choices for safety, state, concern and reporting stage. The routing table in `catalog.js` maps supported states to official starting points. Maharashtra includes pollution, industrial safety and district coordination references, with a Mumbai municipal disaster management page for the selected municipal area. Tamil Nadu includes a pollution complaint help desk and industrial safety help desk, Delhi a workplace safety directorate, Uttar Pradesh a district coordination reference, Madhya Pradesh and Karnataka district-level pollution control board references. Other combinations fall back to the national government directory. A directory entry is a starting point, and the responsible local office must be confirmed.

The national emergency page and directory are separate from state regulators. District disaster authorities coordinate disaster management, while local bodies may handle local nuisance. Responsibilities vary by incident and location. The workspace does not invent deadlines or provide statutory determinations.

Selections and checklist progress live in component memory. The dedicated workspace has no uploads, free-text fields, server submission, analytics or persistent storage. Download and print create user-controlled copies of the checklist and source citations. The surrounding International Support page has its own separate optional notes and export controls, which warn against sensitive information.

## Source maintenance

Each source records its title, authority, geography, HTTPS URL, publication date when available, version description and verification date. Page publication dates are left unknown when not stated. The source checker validates official hosts and dates and marks sources stale after 180 days. Missing, invalid and conflicting sources are not presented as verified. A conflict can be supplied to the routing engine by maintainers while a reference is under review.

Maintainers should open each official page, check the authority and geographic scope, verify any published date or version, and update the verification date only after review. Set `conflicting: true` on a source under review to withhold its link until the conflict is resolved. Review changed routing and run the focused tests before releasing. Use the repository's issue tracker to report incorrect guidance, providing the public source URL and general jurisdiction only. Do not attach personal records or incident material.

## Validation and manual checks

Run `npm test -- src/features/industrialHazardSafetyHub src/data/international-support/issue-6864-industrial-hazard-safety-hub.test.jsx`.

Check immediate danger and uncertainty show the emergency direction without requesting details. Select Maharashtra and Tamil Nadu pollution concerns to see different official pages. Select an unsupported area to see the unavailable state and directory. Check keyboard focus, reset, offline messaging, checklist download and print. Source changes should be tested for stale dates, mismatched jurisdictions and invalid URLs.
