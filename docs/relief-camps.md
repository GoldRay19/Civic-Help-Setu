# Relief camp coordination (#6200)

Open /accessible-shelters → Relief camps and supplies. Admin → Balasore shelter review → District relief camp coordination contains the private queue and check form. These controls use the existing server-side Clerk admin check and Firebase Admin connection. Only grant the admin role to trusted staff. The app cannot independently verify government employment. Before deployment, the operator must confirm who can publish district checks.

## What can be trusted

The Balasore 2025–26 district plan published by OSDMA lists Bishnupur and Baripada cyclone shelters on PDF page 226. Source links come from src/components/shelterAccess/model.js. Exact publication day is unknown. The directory uses plan names only. A plan entry does not confirm opening or safe travel. The emergency contacts page requires selecting BALASORE. Confirm conditions and accessible evacuation directly with the district. No automatic dispatch or government submission exists.

Before each season and whenever a new plan is issued, a maintainer and a second reviewer should verify the page, site names, district, source dates and OSDMA contact selector. Update districts and camps in src/features/reliefCamps/model.js. Keep stable IDs and bilingual labels. Identify the responsible authority for each district. Never import residents, staff contact lists, coordinates or route details. If a source fails, retain the audit history and withdraw unsupported checks.

## Operation

The relief view uses /api/shelter-access?view=relief and a separate data model from the older access checks. GET retrieves the latest snapshots. Add &site= plus an allowed site ID for history. POST accepts only a site, category and broad zone. The handler uses the shared abuse guard and a transactional 30-minute duplicate window. Private platform reviewers must manually relay concerns via the mapped district contact and mark them reviewed. Never wait for this queue during an emergency.

PATCH requires a verified admin bearer token. Configure the existing CLERK_SECRET_KEY, FIREBASE_SERVICE_ACCOUNT and allowed origins on the server. Load latest versions, verify directly with district staff and submit a full snapshot. Report available, limited, no places or unknown using the district description. Each stock and access item defaults to unknown. Do not estimate from a community observation. A correction replaces the snapshot. Withdrawal clears all values. Reload after a concurrent edit. Server acceptance time is the check timestamp and effective time. Refresh on changes and reconfirm within 30 minutes. The public screen polls every minute, rechecks expiry every second and drops totals on retrieval failure. Counts are numbers of reporting sites, never beds or inventory quantities. A zero count means no affirmative checks. Printed copies can go stale.

Firestore creates reliefCampChecks/{site} and its history/{version} atomically. The reviewer ID stays private. Public history contains only the approved fields. reliefReports stores coded observations and the review decision. reliefReportWindows holds the last timestamp for each duplicate key. There is no automatic deletion. Operators should apply their retention policy to closed reports. Keep client Firestore access denied. No existing collection needs migration. To roll back, revert the feature and preserve the separate audit collection for authorised review.

## Verification

Run Vitest for src/features/reliefCamps, src/components/shelterAccess and api/_lib/handlers/relief-camps.test.js. Handler tests use an in-memory store. In a configured staging project, check anonymous PATCH rejection, submit the same coded concern twice, verify one queue item, and confirm it has no effect on totals. Publish a check, correct it and withdraw it. Expect three history entries and no current stock. Verify expiry at 30 minutes, retry after network loss, keyboard filters, Hindi labels and print preview. Avoid production test reports.
