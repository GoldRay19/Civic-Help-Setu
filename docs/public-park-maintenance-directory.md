# Public Park Facility Directory with Maintenance Reporting (#2842)

## Included
- Source-backed park candidates with public locality, district, opening hours and official local-body contact route.
- Amenity details for playgrounds, walking trails, seating, drinking water, toilets, accessible routes, wheelchair access, lighting, open gyms, sports courts, shade and waste bins.
- Evidence freshness states that distinguish official, operator-confirmed and community-reported observations.
- Duplicate detection by normalized park name and locality.
- Anonymous maintenance issue reporting.
- Admin-only park approval / rejection / correction and maintenance report moderation.
- Append-only change history containing the moderation action, actor, reason, previous state and new state.

## Moderation and authorization
The `parks.moderate` permission is admin-only and is checked in the service functions as well as the UI. Direct calls to moderation functions by a citizen or unauthenticated actor are rejected. Each moderation decision requires a reason and creates an audit entry.

## Important backend limitation
The current Civic Help Setu client stores this feature's records in browser local storage. Role checks prevent accidental or unauthorized actions through the application, but they are not server-side security and cannot prevent a person from editing local storage through developer tools. A shared, tamper-resistant municipal directory requires a backend API and server-side authorization. This PR does not claim to provide that backend.

## Data integrity and privacy
- No live municipal park registry is connected; the directory starts empty.
- New park candidates remain pending review and are not publicly listed until approved.
- Stale amenity observations are marked for re-verification.
- Maintenance reports do not collect reporter identity and reject common personal contact details.
- Official sources and local-body contact routes must be confirmed before publication.

## Navigation
Explore → Public Park Directory, or visit `/public-park-maintenance-directory`.

## Test
`npx vitest run src/features/nsoc26-2842-public-parks/publicParkDirectoryService.test.js`
