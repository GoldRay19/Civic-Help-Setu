# Sewer overflow and wastewater reporting · #4313

## Inspection before implementation

At b65f86818, /sewer-septic-service-guide handles connection and desludging preparation. municipalWaterSewerPlannerService handles connections. SewageIncidentDossierService models hazards, locations and evidence but only tests import it. It depends on node:crypto and requires a landmark or address. The resident workflow needs neither. The Learn registry, vectorControl site history pattern and shared PNG and download helpers provide the integration points.

Residents and helpers choose a jurisdiction, review precautions, record observations against a private site label, optionally attach an approximate location, consult the relevant public service, document the response and revisit a closure. Directory maintainers handle source corrections only. No public incident map, automatic filing, diagnosis, contamination testing or determination that a discharge is untreated.
## Journey and provenance

Open /learn/sewer-overflow-reporting from Learn or the sewer guide. Use one site letter per location per city. Record visible conditions without identifying people or attributing contamination. Multiple observations on one day count once. A reported closure and a user-checked official reply are separate events. Later overflow triggers a reinspection prompt. Same-day conflicts require clarification. No visible overflow cannot establish water quality.

- Delhi public sewers. The [Delhi Jal Board plan, pages 7–8](https://delhijalboard.delhi.gov.in/sites/default/files/Jalboard/universal-tab/sap_2026.pdf#page=7) describes registration via 1800117118, an SMS reference and field routing. Keep the number privately for follow-up. [Delhi PGMS](https://pgms.delhi.gov.in/) is general departmental guidance. Direct wastewater intake and current availability could not be verified.
- Mumbai public sewers. The [BMC ward FAQ](https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/FAQ/SANKALAN%20FAQ%20-ENGLISH%20COPY-%20MCGM%20MUMBAI.pdf#page=307) assigns road sewer overflow to the ward Assistant Engineer (Maintenance). [BMC complaint registration](https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3) covers 1916. Use [MyBMC tracking](https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6) for follow-up. Consult the [MPCB FAQ](https://mpcb.gov.in/en/faq) for concerns about a polluting unit.
- For privately managed systems confirm responsibility with the facilities operator. [CDC floodwater precautions](https://www.cdc.gov/floods/safety/floodwater-after-a-disaster-or-emergency-safety.html) provide general exposure guidance, not an Indian submission route. The existing service guide supplies the sewer entry warning. Publication dates unavailable on local sources remain unknown. No fee, deadline or public escalation entitlement is inferred. Translations are unofficial.

## Directory operations

Sanitation content maintainers own the version 1 catalogue. Review sewer and status channels every 30 days, pollution sources every 45 days and general precautions every 90 days. Verify original wording, authority, exact HTTPS destination, jurisdiction and effective scope. Document edits, reasons and reviewer in Git and update checked in UTC only after review. Add source IDs, authorities, destinations and city options together. Each area currently identifies one city. Exact repeats collapse and conflicting duplicates or invalid hand-offs stop import.

GET /api/sewer-overflow-reporting reads source review states. Curated entries start approved at revision zero when storage is available. Public corrections send only source ID, revision, report action and fixed reason. A dispute marks the source pending. Refresh after a conflicting revision. The write limiter permits 12 attempts per client per minute per running instance. Add edge protection for distributed traffic.

Admins check originals, reject unsupported challenges with reasons, request revision, approve after a reviewed catalogue patch or permanently retire withdrawn entries. Approval does not refresh checked dates. The handler uses the existing Clerk verifier and requires admin role and matching or global jurisdiction. Missing admin jurisdiction defaults to global in the shared verifier. Provision explicit scopes for restricted admins. Firestore Admin transactions update sewerOverflowReviews/{id} and append events/{revision} with time, reason, actor and source snapshot. Keep audit history private. Do not include resident data in reasons. General safety guidance is maintained through Git review.

## Privacy, storage and rollback

Location is optional and requested only on explicit action. The browser may contact its own location provider. Original coordinates are rounded immediately to two decimals. Coarse coordinates can still identify an area and are included in reviewed downloads unless removed. No reverse geocoding or jurisdiction inference. Site drafts live in memory until cleared, navigation away or account change. The reusable PNG preview checks extension, type, size, header, dimensions and decoding. Redrawing discards original metadata but preserves visible faces and text. Redact first. Images are excluded from downloads and API requests.

One version 1 JSON file per site, up to 64 KB and 100 events. Recovery validates city, site, note, rounded pair, dates and evidence. Source citations are rebuilt. Files are readable by anyone with access. Delete them after use. Automated text screening cannot detect every personal detail. No migration of existing records. Revert the feature commit to roll back and retain private audit history.

## Manual verification

1. Open the sewer guide and follow its reporting link. Tab through filters, combine city, topic and search, reset, and try an unsupported city. Expect visible focus, count announcements and no invented authority.
2. Deny location and confirm recording still works. Test synthetic coordinates and inspect the JSON for only rounded values. Remove the location and check it disappears. Inspect network traffic for absence of private drafts.
3. Record an observation, official reply and another overflow on separate dates. Expect a recurrence prompt. Reject a damaged image and preview a small redacted PNG. Review, save, clear and restore. Expect current citations and fresh approval. Check print preview before and after review.
4. Simulate offline, partial and failed reviews after load. Expect continued local editing and warnings. Test real Clerk roles, concurrent revisions, private audit permissions and screen reader output in staging.
5. Run Vitest for sewerOverflow, LearnRoutes, sewageIncidentDossierService, municipalWaterSewerPlannerService, grievanceDepartmentRoutingService, serviceSearchAliases and OfficialSourceFreshnessBadge. At b65f86818, 52 tests passed across nine suites. The Vite lazy JS chunk measured 9.74 kB gzip excluding shared dependencies.
6. Chrome with simulated coordinates and review responses showed no overflow at 360, 768 or 1280 pixels and no scoped axe violations after recovery.
