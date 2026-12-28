# Bid security release guide (#6469)

Open /tender-watchlist and choose Prepare a release enquiry. Match the authority on the tender, including the division. The state examples cover Ernakulam PWD Roads and Pune PWD only. Never apply the central goods example to a state tender. Resolve conflicting or missing clauses with the issuer.

## Fictional walkthrough

Select central goods, unsuccessful at first stage and paid deposit. Check off the result notice. Expect one of four reviewed. Leave the release date blank unless the issuer or tender confirms it. Changing the outcome or instrument resets the evidence and date. Changing jurisdiction also resets the selections. Reload before reviewing another tender with identical settings.

This component stores only in-memory selections and an optional date. It does not query accounts, verify release, upload documents or file representations. Follow links to official sites for actual records.

## Maintenance

Check sources.js against each official publication and portal before 90 UTC days elapse. Confirm the manual edition, amendments, trigger language and issuing office. Mark broken destinations unavailable and disputed guidance unverified. Update checked only for records reviewed together, splitting the shared date if needed. Add matching jurisdiction and exact HTTPS hosts in model.js for new authorities. Availability is editorially reviewed, not monitored live.

Run npx vitest run src/features/bidRelease src/pages/TenderWatchlistWorkspace.test.jsx src/services/tenderChangeWatchlistService.test.js and check keyboard focus and wrapping at 360px.
