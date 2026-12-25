# Streetlight failure mapping and repair service levels · #4314

## Inspection before implementation

At b65f86818 the /streetlights dashboard clusters demo reports. StreetlightOutageReportingWorkspace at /streetlight-outage-reports and /report-streetlight uses streetlightOutageWorkflow, /api/streetlight-outage-reports and synthetic streetlightOutageJurisdictions for public reports, tracking codes and staff decisions. The #5210 module provides general checklists. None links a private ward sketch to a source-gated municipal repair clock, separate closure and lighting checks, and a recoverable evidence inventory. Leave existing public reports and authentication unchanged.

Residents and helpers enter via Learn or the reporting workspace, choose a municipality, mark a private ward cell, record an outage and access impact, follow an official link, record an acknowledgement and compare any repair update with a subsequent observation. Only directory maintainers review source disputes. No real-time pole inventory, GPS collection, public incident publication, municipal filing or automated proof of repair.
## Workflow and coverage

Open /learn/streetlight-repair-monitor. Each public ward code has nine compass cells in a schematic grid. Use one site per cell. Ward boundaries, codes and pole identities are not verified. Switching city, ward or cell selects another log. Searching filters the recorded-site list and ward counts. Multiple dates are observation days. An outage after a working-light observation or documented repair is a repeat. Same-time contradictory observations need review.

Record complaint receipt and documented repair times in IST. Choose Official repair record checked only after reading the municipal record or signed update. Enter its repair timestamp. If unavailable choose Repair reported. The latest complaint starts the clock. The first subsequent documented repair in the same issue category stops it. A resident observation alone cannot stop it. Elapsed minutes come from the device clock. These comparisons cannot authenticate a record, determine liability or guarantee a repair.

- Chennai, Tamil Nadu. [GCC lists streetlight failures](https://www.chennaicorporation.gov.in/gcc/complaints/). Use its [complaint form](https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do) and [tracking service](https://erp.chennaicorporation.gov.in/pgr/) or 1913. No single current time is assumed across fault types.
- Mumbai, Maharashtra. The [BMC Street Light Department FAQ, questions 1–4](https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/FAQ/SANKALAN%20FAQ%20-ENGLISH%20COPY-%20MCGM%20MUMBAI.pdf#page=159) identifies the ward electrical sub-engineer and a 24-hour pole repair reference. Apply only to Mumbai pole complaints with a fresh approved source. [BMC complaint procedures](https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3) cover 1916. See [MyBMC status instructions](https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6) for follow-up.

Publication dates are unavailable. Confirm private and campus lights with the facilities operator and other road authorities separately. Fees, escalation periods and other jurisdictions remain unverified. Translations and explanatory tips are unofficial.

## Directory moderation

Municipal content maintainers own the version 1 catalogue in src/features/streetlightMonitor/catalog.js. Recheck service levels every 30 days and reporting and tracking links every 45 days. Check original wording, scope, date and amendments. Update checked in UTC and record the change reason and reviewer in Git. Each area represents one municipality. Add new keys, approved hosts, authorities and filter options together. Stable IDs connect service levels to report and tracking resources within one area. Identical rows collapse and conflicting imports fail validation.

GET /api/streetlight-repair-monitor reads directory states. Curated records begin approved at revision zero when storage is available. A correction sends only source ID, revision, report action and a predefined reason. An anonymous challenge marks the source disputed. Refresh on revision conflicts. Writes are limited to 12 per client per minute per running instance. Use edge controls for distributed abuse.

Admins investigate the original, reject unsupported disputes with reasons, request revision, approve after deploying a checked source patch or permanently retire a record. Approval does not refresh the source date. The server uses the existing Clerk approval actor verifier and requires admin role with matching or global jurisdiction. Missing admin jurisdiction defaults to global in that verifier. Provision explicit scopes for restricted admins. Firestore Admin transactions update streetlightMonitorReviews/{id} and append events/{revision} with timestamp, actor, reason and source snapshot. Keep direct access and audit history private. No resident data belongs in moderation reasons.

## Privacy and rollback

Drafts live in page memory and reset on leaving or account change. Save one version 1 file per cell. JSON recovery accepts up to 64 KB and 100 unique events, revalidates the city, ward, cell, dates, types and evidence, and rebuilds citations. Keep downloaded files private and delete them after use. The text guard cannot identify all personal details. Local PNG previews validate extension, type, header, dimensions and decoding up to 2 MB and 3000 pixels per side. Redrawing omits original metadata but preserves identifying pixels. Redact first. Images never enter the API or exports. No migration of existing outage records. Revert the feature commit to roll back, retaining restricted audit history.

## Verification

1. Tab through city, category and search. Expect visible focus and announced counts. Select Mumbai and a ward. Use Space to select a grid cell. Record a dark stretch and a crossing concern. Check that switching ward or account isolates the log.
2. Enter a pole complaint and a documented repair exactly 24 hours later. Expect reference reached with fresh approval. Record another outage and expect repeat status. Simulate missing, disputed or stale review data and expect the target to disappear while local editing continues.
3. Reject a damaged PNG and preview a small redacted PNG. Inspect network traffic for absence of evidence. Review, download, clear and restore. Expect the same timeline with approval reset. Check print preview before and after review.
4. Run staging checks for real Clerk roles, Firestore isolation, concurrent decisions, throttling and a screen reader. Never submit test complaints to authorities.
5. Run Vitest for streetlightMonitor, LearnRoutes, streetlight pages and services, publicStreetlightRepairStatusMapService, serviceSearchAliases, OfficialSourceFreshnessBadge, issue-5210 and streetlightOutageReportStore. At b65f86818 the 17 suites passed 180 tests. The production lazy JS chunk measured 9.80 kB gzip excluding shared dependencies.
6. Chrome with simulated review responses showed no monitor overflow at 360, 768 or 1280 pixels and no scoped axe violations after recovering the draft.
