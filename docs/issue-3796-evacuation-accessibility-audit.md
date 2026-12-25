# Public Evacuation Route Accessibility and Shelter Capacity Audit

## Scope and limits

The `/public-evacuation-accessibility-audit` route reuses the shelter readiness directory at `/accessible-shelter-readiness`. It presents public shelter names and coordinates from the cited Balasore District Disaster Management Plan 2025–26, with accessibility, route and live capacity fields left unknown unless a source supports them. A district plan is historical planning context; it does not confirm a facility is open, accessible or available now.

Community observations are categorical and are labelled as unverified. They are held in component memory for the current page session and included in the browser print view. They are not uploaded, used to match facilities, or persisted as public records. Contradictory yes/no observations remain in a conflict state; the UI does not choose a winning observation. Do not add free-text notes, names, precise personal locations or health details to this workflow.

The correction form uses the existing shelter-readiness API and moderation queue. Its fields are limited to a listed facility, report category, concern category and consent. A reviewed report remains a community observation unless an authority source supports an official fact.

## Sources and maintenance

- Balasore District Disaster Management Plan 2025–26, issued by the Balasore District Disaster Management Authority / Odisha State Disaster Management Authority: <https://www.osdma.org/wp-content/uploads/2019/05/BALASORE_DDMP_2025-26.pdf>. The source record stores the plan period and last-checked date. The evacuation-planning reference is linked separately from the facility table.
- NDMA SACHET official alerts: <https://sachet.ndma.gov.in/>. The page points users to official alerts; it is not treated as a route or capacity feed.
- Odisha State Disaster Management Authority contact: <https://www.osdma.org/contact-us/>.

Review source links and the cited document when updating facility or evacuation-planning records. Record a new verification date only after checking the primary source. Do not infer a route, accessibility attribute, capacity, service status or safety conclusion from a map coordinate or a community report. Broken links and changed documents should be sent to the feature maintainer for source review.

## Data model

- `facility.attributes` and `facility.transport`: authority-published values; absent values remain unknown.
- `facility.capacity`: published state and observation time; stale or missing times are not current availability.
- Community audit: `{ facilityId, target, attribute, value, confidence, observedAt, provenance }`. The validator allowlists every field and rejects additional keys. `target` is `shelter` or `approachRoute`; values are `yes`, `no` or `unknown`; provenance is always `community-unverified`.
- Correction report: category-only submission routed through the existing human review queue.

## Manual QA

1. Open the directory at desktop and narrow viewport sizes. Confirm the list works without the map and controls have visible keyboard focus.
2. Filter by an accessibility feature. Unknown facility data must remain visibly unknown and must not count as a confirmed match.
3. Record one direct observation and then an opposite observation for the same facility, target and attribute. Confirm the page reports an unresolved conflict and does not replace the official value.
4. Attempt to add an extra field to the audit model in a unit test. The validator must reject it.
5. Print the page. Confirm source links and local audit notes remain, while input forms and map controls are omitted.
6. Disable the network. Confirm the list and printable view remain available and the page warns that reports need a connection.
7. Confirm emergency text directs users to local authorities and never treats community reports as official instructions.

## Limitations

The directory currently contains a small, source-backed Balasore example. Other jurisdictions, facility conditions, routes and current capacity are not covered by that fixture. This interface is not an evacuation route planner or emergency dispatch service. Users must follow current instructions from local authorities and confirm current route, accessibility and capacity before travel.
