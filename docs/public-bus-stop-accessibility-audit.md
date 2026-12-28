# Public Bus Stop Accessibility and Passenger Amenity Audit (#1106)

## What this feature does

The audit presents a text-first stop directory, a structured amenity observation form, and a stop-level improvement report. It records shelter, seating, lighting, step-free kerb access, tactile guidance, and route signage independently from route and timetable accuracy.

## Data and moderation boundaries

- The included stop records are fictional demonstration records and are not official inventory.
- Citizen observations are stored locally in the submitting browser and marked `pending-review`.
- The feature does not provide an API or claim that observations have been reviewed by a transport authority.
- A citizen observation or demonstration record can never receive an accessibility assessment.
- Even a complete verified feature checklist is not a legal accessibility certification or a guarantee of an accessible journey.
- No names, contact details, identity numbers, or photographs are requested.

## Navigation

Open **Explore → Public Bus Stop Accessibility Audit**, or visit `/learn/public-bus-stop-accessibility-audit`.

## Verification

Run:

```sh
npx vitest run src/services/busStopAccessibilityAuditService.test.js
npm run lint
npm test
```

Before connecting an official inventory, maintainers should add the authority, source URL, verification date, geographic precision, and moderation policy for each record. Do not convert sample records into official records without source review.
