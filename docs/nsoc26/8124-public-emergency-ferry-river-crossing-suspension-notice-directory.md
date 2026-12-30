# Ferry and river crossing suspension notice directory

## Purpose
Provide a source-backed directory for official ferry and river-crossing suspension, reopening, passenger-safety and alternate public-service notices during floods or severe weather, with route and operator filters.

## Safety boundary
Do not approach flooded riverbanks, attempt an unofficial crossing, board an unverified vessel or rely on community posts for operating status. Use only authority-published suspension and reopening notices. This tool does not provide live vessel tracking or guarantee an alternate crossing.

## Authority ownership
The ferry operator or inland water transport agency publishes route-level operating notices. A district disaster-management authority may issue emergency suspensions or local access orders. State transport / inland water transport departments may own the route or operator directory. Local administration or police may enforce a restricted landing area. Confirm the issuer and exact route before relying on a notice.

## User workflow
1. Identify the exact river, crossing, route and operator.
2. Open the latest official suspension / reopening notice and record its publication time.
3. Check whether a later weather or district emergency order supersedes it.
4. Confirm whether the notice applies to passengers, vehicles or both.
5. Use only officially published accessibility and alternate public service information.
6. Do not use unofficial crossings when status is suspended or unknown.
7. Keep any official passenger enquiry reference privately; the local note is not a ticket or authority acknowledgement.

## Notice freshness and conflict handling
Every notice should include the issuing authority, route scope, source URL, publication timestamp, last-checked date and status. Overlapping operators may publish different notices for adjacent crossings. Conflicts must be referred to the competent authority, not resolved by guesswork. A stale reopening notice must not override a later emergency order.

## Testing and maintenance
Tests cover report validation, official source URL checks, catalogue registration and the no-live-feed state. A production directory requires an identified source steward, operator-approved source list, review cadence, correction history and monitoring for unavailable notices.

## Limitations
This client-side tool does not track vessels, determine river conditions, certify crossing safety, publish real-time operating status, book tickets, submit complaints or verify alternate routes. No live local contact or crossing availability is claimed. Production use requires authority-approved feeds, secure backend integrations, privacy review and accessibility testing.

## Specialist ferry and river-crossing notice workflow

The specialist tab provides a source-backed register for ferry route suspensions, reopening notices, crossing points and authority update dates. It does not track vessels, issue crossing clearances or recommend alternative routes.

### Safety boundary

Do not recommend an unofficial boat, unmarked landing, swimming route or informal crossing. A suspension notice must remain visible as suspended. A reopening notice must not be interpreted as proof that the route is currently navigable or safe; users should confirm the exact route and current instructions from the competent authority.

### Notice states

- **Suspended:** the authority notice states a temporary suspension.
- **Reopened:** the authority notice states reopening; exact route and date still require confirmation.
- **Withdrawn:** a previous notice is no longer current.
- **Unverified:** no reliable source or last-check date is available.
- **Stale:** source date exceeds the configured short review window.
- **Date recorded:** source and check date are present, but no live vessel status is implied.

### Authority and operator checks

Confirm the ferry/river authority, route name, crossing point, jurisdiction and official notice. An operator name in a forwarded message is not enough to establish that a route is operating. Do not publish crew personal contact details or invent a telephone number.

### Duplicate and correction handling

Candidate duplicates use district, route, crossing point and notice date. A duplicate is only a human review prompt. Different route segments or different landing points must not be merged automatically. When a new suspension or reopening notice supersedes an earlier one, preserve both source references and the correction chronology.

### Resident preparation

1. Select the district and public route.
2. Check the authority's latest suspension/reopening notice.
3. Confirm the exact crossing point.
4. Review official instructions and any published alternative transport information.
5. Do not attempt an unofficial crossing.
6. Keep any official enquiry acknowledgement privately.

### Test coverage and production limitations

Tests cover private contact rejection, unsafe crossing advice, strict dates, HTTPS sources, duplicate notice detection, suspended/reopened distinction, stale/unverified states, reopening-source requirements and local-only references.

The prototype does not connect to vessel GPS, river gauges, live weather, ticketing, ferry dispatch or emergency rescue systems. It does not certify navigability or safety. Production use requires an official route data owner, source update process, accessible notice format and a clear correction workflow.
