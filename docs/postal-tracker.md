# India Post parcel evidence tracker

Open /complaint-evidence and choose Open postal tracker. This extends the evidence organizer for domestic India Post parcels only. The private courier guide (#3329) remains separate. Choose non-receipt, damage or missing contents, or disputed delivery. The first three checks measure preparation. Personal events carry no official status. There is no tracking API, submission, compensation estimate or eligibility decision.

## Source review

Reviewers should check sources.js every 30 days and after policy announcements. Follow the India Post tracking, complaint and local routing links. Compare regulations 75–77 on printed page 130 of the Post Office Regulations, 2024 with the latest amendments and product conditions. Section 1 records commencement on 16 December 2024. Do not apply domestic periods to international services. Leave absent publication or commencement dates null and confirm dates before relying on guidance.

Public records change through repository review only. Keep each stable ID and scope. Append sequential versions with UTC checked timestamp, reviewer, reason in note and verification status. Retain earlier versions and Git review history. Check model.js exact URL allowlists and jurisdiction mapping before changing destinations. Mark broken links unavailable manually. Expired checks, conflicting, superseded, unverified and incomplete records withhold summaries. Missing dates alone show a warning. Browser offline detection cannot establish external site availability.

## Privacy and tests

Save is optional. The tracker stores dates, fixed event types, progress and version keys by account and issue in local browser storage until cleared. Guests share one browser profile. Avoid shared devices, clear each issue separately and protect printed timelines. No attachments, parcel numbers or contact details are needed. Source revisions invalidate incompatible drafts. Bump the storage prefix for changed task order or event semantics.

Run Vitest with --globals --environment jsdom against src/features/postalTracker, ComplaintEvidenceOrganizerPage.test.jsx and issue3329CourierParcelDisputeGuideService.test.js. At 360px and desktop width, open with Enter, tab to the official link, add a dated event and save. Switch issues and verify no progress crosses over. Resume the original draft. Check print preview contains its sources and excludes unrelated evidence. Try blocked storage and offline loading, then reconnect and retry.
