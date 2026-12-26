# Government hospital patient feedback and service recovery (#5832)

Page: `/learn/hospital-feedback-recovery`. Also listed in the site menu.

## What it does

- Says how to give feedback or complain about a public hospital, with a source on every step.
- Links to the existing grievance and medical record guides instead of repeating them.
- Shows a feedback trend and a service recovery workflow on **invented** records.

Nothing is sent or stored. Changes made on the page are lost on reload. It is not a government service.

## Data

| Record | Fields |
| --- | --- |
| Facility | `id`, `name`, `state`, `district` |
| Feedback | `facilityId`, `state`, `district`, `month`, `category`, `rating` (1 to 5). Any other field is rejected. |
| Action | `id`, facility and jurisdiction, `month`, `category`, `action`, `status`, `updatedAt`, `history` |

`Dashboard` takes a `loadData` function, so real records can replace `sampleData.js`.

## Rules

These are this page's own rules, not official ones.

- A district group under 5 responses is hidden, and so is any all-districts figure that would reveal it.
- Figures from different states are never combined.
- Status runs reported, acknowledged, planned, done, verified. Only a reviewer verifies or sends back.
- An action that is not verified and not updated for 30 days is flagged as stale.
- Two records of the same action with different status are flagged as conflicting. A reviewer closes one as a duplicate, with a note.
- Notes and actions that contain phone numbers, email addresses, Aadhaar, PAN or card numbers are rejected.

## Limits

- Names and hospital patient numbers in free text are not detected. The page asks people not to enter them.
- Roles are a practice switch, not access control. A real deployment needs sign-in and server-side checks.
- No State or district rules are included.
- The Mera Aspataal portal did not respond on 26 December 2026, so current ways to use it are not confirmed.

## Refreshing the sources

Sources live in `src/features/hospitalFeedbackRecovery/sources.js`. At least every six months:

1. Open each `url`. If it does not respond, set `unreachable: true`. Remove the flag once it loads.
2. Check that each guide step still matches its source. Change or remove anything that does not.
3. Set `published` to the date shown on the source (`null` if none) and `checked` to today.
4. Keep to official domains. `sources.test.js` enforces this.

The page warns by itself when a source is five or more years old, undated, unreachable, or not checked for six months.
