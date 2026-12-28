# Public Drinking-Water Point Accessibility and Functionality Directory (#1108)

## Purpose
Provide a location-searchable directory of public drinking-water points, with separate fields for facility operation, physical accessibility, maintenance reporting and laboratory water-quality evidence.

## Current data status
The repository includes two clearly labelled fictional demonstration records. They are not real facilities and have no coordinates, verified contacts or laboratory reports. No real public facility is invented or presented as verified. Production records must come from the responsible municipal / public authority and carry a source URL, jurisdiction and last-verified date.

## Directory schema
Each facility record can contain:
- Non-identifying facility ID, display name, locality, district and facility type.
- Optional paired latitude / longitude with geographic bounds validation.
- Operational state (working, not working, temporarily closed or unknown) and check timestamp.
- Accessibility attributes for step-free approach, tap height, drainage, lighting, seating, handwashing and rest area.
- Public maintenance contact only when officially published.
- Laboratory quality state, test date, testing authority and report URL.
- Source type, source URL, last-verified timestamp and a provenance note.

## Location search
Users can search facility name, locality and district; filter by facility type and accessibility attribute; and optionally share browser location for distance sorting. Location permission is optional. If the directory record has no validated coordinates, distance remains unknown and the record is not presented as nearby. Map links appear only for records with coordinate pairs.

## Operation is not potability
Operational status only describes whether a point is reported to be functioning. It does not prove that the water is safe to drink.

A quality statement is shown only when the record includes:
- A test date.
- A named testing authority.
- An HTTPS source report.
- A test status explicitly marked as tested.

Records with missing provenance are shown as **Water-quality safety unknown**. Records with a test older than 90 days are flagged as stale. A past test is not a guarantee of current quality; users must inspect the linked report and its scope.

## Maintenance report workflow
A report captures the facility ID, issue category, observation date and optional short description. Supported categories include broken tap, no supply, leakage, accessibility barrier and unclean surrounding area. Common phone, email, PAN-like and Aadhaar-like patterns are rejected from the description. Reports are timestamped and begin in pending-review state.

An authorised maintainer may approve or reject a report. Only approved reports can move through maintenance follow-up states: open, in progress, resolved or closed. A local status is not proof that a repair crew was dispatched or that the repair is complete.

## Directory correction workflow
A citizen can propose a correction to a facility name, locality, facility type, operational state, accessibility attribute, maintenance contact or source URL. The request is stored as pending review and does not alter the directory record. An authorised maintainer may approve or reject it after checking an official source.

## Privacy and storage
- Reports do not ask for reporter names, phone numbers, email addresses or identity numbers.
- Citizen reports, corrections and audit events are stored in browser local storage in this prototype.
- Export contains report ID, facility ID, issue, observation date, moderation status and follow-up status only.
- Local browser storage is not a secure shared municipal system. Production deployment must enforce server-side access, retention, audit, spam controls and deletion.
- Never store private complainant details, medical information or identity documents in public directory metadata.

## Roles and moderation
The current UI shows moderation and follow-up controls to admin / water-maintainer roles. These are prototype UI gates only. A production service must verify authenticated roles on the server, log every state transition, prevent self-approval where required and provide a correction / appeal channel.

## Accessibility and resilience
The page supports text search, keyboard-operable controls, responsive cards and explicit unknown states. Location permission is optional. If geolocation is denied or coordinates are absent, users can continue searching by locality. Low-bandwidth deployments should cache only approved public facility metadata and must not cache private report descriptions.

## Tests
`npx vitest run src/features/nsoc26-1108-water-point-directory`
