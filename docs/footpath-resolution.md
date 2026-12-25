# Footpath resolution planner · #4316

## Repository inspection before implementation

At b65f86818, /pedestrian-barrier-map, /pedestrian-routes and /accessible-routes render AccessibleRouteBarrierWorkspace. RoutePlannerPanel and pedestrianRouteEngine work with nodes, segments, preferences and barriers. InteractiveBarrierMap and AccessibleRouteTable present mapped data. The existing pedestrian-barriers API moderates observations. The continuity audit scores broken links and the encroachment evidence service covers inspections. None connects a private link-by-link alternative to dated follow-up, reviewed municipal sources and a recoverable checklist.

Residents, wheelchair users and helpers enter from the map or Learn. They choose a city, sketch public walking links, compare a possible alternative, prepare a neutral evidence inventory and review a cited export. They contact the authority themselves and update the plan after a response. Directory moderators see source disputes only. No live navigation, location capture, public accusations, enforcement decision or municipal submission.
## Journey and authority boundaries

Open /learn/footpath-resolution from Learn or the existing barrier map. Select the municipality responsible for the street. A–B–C–D represents the main path and A–E–D a possible bypass. Use public junctions as landmarks and keep exact locations private. This fixed schematic neither geocodes locations nor imports live barriers. A candidate requires passage observed on both alternative links and all four access checks. A closure message never clears an observed obstruction.

Use the municipal channels below only for municipal links. For campus access ask the facilities manager. For other roads confirm ownership and the appropriate road agency with the relevant authority. Those suggestions are planning tips. There is no verified state, district or national escalation path, fee or deadline in this dataset. Language summaries are unofficial.

- Chennai, Tamil Nadu. The [Greater Chennai Corporation form](https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do) provides a complaint number. Use the [status service](https://erp.chennaicorporation.gov.in/pgr/) or 1913 to follow up.
- Mumbai, Maharashtra. The [BMC complaint procedure, page 3](https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3) describes civic complaints via 1916 and the municipal portal. See [MyBMC status instructions](https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6) for lookup by reference or ward and date.

## Source operations

Municipal directory maintainers own the version 1 catalogue. Publication dates were unavailable. Review reporting sources every 30 days and follow-up sources every 45 days. Verify the exact official URL, responsible authority, scope, original instructions and date before updating checked in UTC. Keep edit reasons and reviewer attribution in Git. Each area code currently identifies one city. Add separate codes, host allowlists, issuer mappings and filter options before extending coverage. Use stable IDs and same-area follow-up references. Identical rows collapse and conflicting duplicates fail validation.

GET /api/footpath-resolution reads review states. Curated records start approved at revision zero when storage is available. An anonymous correction sends only source ID, revision, report action and a fixed reason. It marks the source disputed. Duplicate pending reports and revision conflicts return 409. Refresh before retrying. The write limit is 12 attempts per client per minute per running instance. Use edge limits for distributed traffic.

Review pending entries against the original source. Reject unsupported challenges with reasons, request revision for corrections, approve after deploying checked catalogue changes or permanently retire withdrawn records. Approval alone cannot refresh checked dates. The server uses the existing Clerk verifier and requires admin role and matching or global jurisdiction. The shared verifier treats missing admin jurisdiction as global, so provision explicit scopes for restricted reviewers. Firestore Admin transactions write footpathResolutionReviews/{id} and append events/{revision} with reason, time, actor and source snapshot. Keep direct access private. Never enter case details in review reasons.

## Local files and rollback

One version 1 draft per city lives in component memory, cleared on account change or leaving the page. JSON recovery (16 KiB maximum) validates city, link conditions, dates, progress, inventory and notes. Current citations replace imported references. Downloads are readable to anyone with file access. Delete them after use. The text guard cannot reliably detect all personal details. The shared local PNG preview checks type, extension, header, dimensions and decoding before redrawing. Original metadata is discarded from the preview. Identifying pixels and original files remain unchanged. Images never enter the export or review API.

No existing schema migration. Revert the feature commit to roll back, retain the private review collection for audit and keep exported text summaries readable independently.

## Verification

1. Tab from the city filter to category, combine search and filters and reset. Expect announced counts, visible focus, an empty state and an unknown-city warning. Simulate offline and failed review responses after loading. Expect unverified citations and continued editing.
2. Mark B–C as a blocked ramp. Set both bypass links to passage observed. Toggle all access checks using Space. Expect the sketch and textual description to agree. Change either bypass link to steps and expect an interrupted alternative. Enter conflicting dates and expect a warning.
3. Reject a damaged PNG and preview a small redacted PNG. Inspect network requests for absence of notes and images. Review, export, clear and restore. Expect the barrier and checks to return with current citations and approval reset. Check print preview before and after approval.
4. In staging verify restricted and out-of-area admin decisions, transaction conflicts, public rate limiting and private audit access. Test real screen reader output. No live authority submission is part of testing.
5. Run Vitest for footpathResolution, LearnRoutes, pedestrianBarrier and footpath services, serviceSearchAliases and OfficialSourceFreshnessBadge. At b65f86818, 280 tests passed across 11 suites. Vite built successfully with an 8.35 kB gzip lazy JS chunk excluding shared dependencies. Chrome with simulated review responses showed no planner overflow at widths 360, 768 and 1280 and no scoped axe violations after recovery.
