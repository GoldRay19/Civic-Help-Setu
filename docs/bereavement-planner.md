# Bereavement checklist (#4896)

Open Services → Funeral and bereavement checklist. The page works without signing in.
The owner draft and reminders exist only in component memory. Printing excludes the
editor, notes and access controls. Copies already saved or printed cannot be recalled.

## Deployment

Use the existing Firebase Admin configuration. Keep client access to
`bereavementShares` denied. Configure a Firestore TTL policy on the timestamp field
`expires` for the collection group `bereavementShares` before production rollout.
The API enforces 24-hour expiry independently of asynchronous deletion. Without TTL,
expired records can remain stored. Revocation deletes the document immediately.
Exclude request and response bodies from monitoring. Rate limiting is per function instance.

Only selected task IDs, completion marks and the municipal area enter the snapshot.
The view code is a bearer credential. The private revoke code includes that credential
and a separate secret. Keep it outside the app for revocation after navigation.
There is no recovery by identity. Reopen the planner and paste the revoke code under
sharing. Open readers recheck every 15 seconds while running. Background tabs may
pause, and a failed check hides the snapshot. No codes belong in links.

## Maintenance and QA

Review the official links in plan.js with the local service owner when procedures
change. Update English and Hindi together and update the displayed check date only
after checking all sources. Confirm local reporting requirements with the registrar.
For unsupported areas retain the generic help route.

Run `npm test -- bereavement`. On staging use two browsers with synthetic selections.
Verify the second browser can read but cannot edit, notes never appear, and revoking
in the first browser blocks the next read. Check print preview in both languages.
