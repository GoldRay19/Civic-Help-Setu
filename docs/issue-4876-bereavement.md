# Bereavement planner

The planner provides optional preparation steps for Chennai and Kolkata.
Other jurisdictions require confirmation with the local registrar.
It does not submit notifications, book services or determine entitlements.

## Sources and maintenance

The task catalogue in `src/components/bereavement/tasks.js` links to the
municipal registrars, municipal service and grievance pages, LIC forms and
CPAO bank contacts. The check date is 24 December 2026. The Kolkata transport
notice dates from 2018 and is explicitly treated as historical. The KMC
health charter is also older and should be confirmed before use.

Maintainers should review links, local procedures and translations when
municipal notices change and at least quarterly. Update the source and
verification date together. Add new jurisdictions only after checking the
local registrar and applicable service sources. Insurance and pension routes
are limited to the named institutions and schemes.

## Sharing and retention

The working checklist stays in page memory. With consent, the server stores
only the municipality, selected task IDs and completion marks. Read and
revocation codes are returned to the creator. Anyone holding the read code
can view the snapshot. Revocation deletes the stored snapshot. Access
expires after 24 hours. Configure Firestore TTL on the `expiresAt` field of
the `bereavementShares` collection to remove expired documents automatically.
Without TTL, expired documents remain in storage until administratively
deleted. Sharing requires the existing Firebase Admin configuration.
Keep codes private and retain the revocation code if access may need to be
withdrawn after leaving. Previously viewed or printed copies cannot be recalled.

## Manual checks

1. Open /bereavement-planner from Services and select each municipality.
2. Select only relevant tasks, mark one complete and switch languages.
3. Navigate with Tab and Space, then print and check source URLs appear.
4. Create a shared copy with consent. Open it in another session using the
   view code. Revoke using the revocation code and confirm reopening fails.
5. Check an unsupported municipality and unavailable storage. Neither should
   imply a request was filed.
