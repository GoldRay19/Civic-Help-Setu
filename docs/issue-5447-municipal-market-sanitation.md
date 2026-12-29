# Municipal Public Market Sanitation Inspection and Corrective Action Portal

Issue #5447 adds `/learn/municipal-market-sanitation`. The workspace helps
residents find published information, organize references and prepare an
external enquiry. It does not conduct inspections, decide violations,
submit complaints or determine administrative outcomes.

## Workflow

1. Choose a municipal jurisdiction to load its guidance and responsible office.
2. Search and filter references. Select sources for the private checklist.
3. Review available notices and inspection updates. Keep observations and
   notes separate from official material.
4. Prepare an enquiry draft and use the published grievance information where
   available. Review the draft before contacting the authority externally.
5. Record self-reported contact and response dates and follow-up events.

The checklist can be printed or exported as JSON. Private notes and
observations are excluded from both exports and enquiry drafts. Workspace
state lives in browser memory and resets on reload or jurisdiction change.

## Source configuration

`catalog.js` defines jurisdictions, workflow dependencies and versioned
guidance. Keep old guidance entries when adding revisions. Conflicting
versions are flagged by `guidanceState`.

`sourceCatalog.js` contains curated references with jurisdiction, category,
scope, source URL, version, publication and effective dates when known, and
the date the indexed reference was reviewed. The initial entries use
[the Guwahati Health Inspection page](https://gmc.assam.gov.in/information-services/detail/health-inspection),
[the Guwahati grievance page](https://gmc.assam.gov.in/portlets/dissatisfied-let-us-know),
[the Chandigarh Sector 26 inspection update](https://chdpr.gov.in/press/1554),
[the corrective action update](https://chdpr.gov.in/press/4213)
and [FSSAI inspection matrices](https://fssai.gov.in/inspection/inspection-matrices).

The references were reviewed using indexed official page excerpts. Live
availability was unconfirmed. The Chandigarh update describes a historical
visit. The corrective action update reports a notice without linking the notice itself. FSSAI material applies to relevant food businesses. Unknown dates remain
unknown. The catalog does not claim to contain individual market notices for
every jurisdiction.

Review official pages before updating the catalog. Record unavailable or
conflicting sources explicitly. Add hosts to the allowlist only after verifying
the authority and jurisdiction. References older than 180 days are flagged
for review. Source status does not establish current market conditions.

## Privacy and verification

Notes remain in memory. Common credential, contact and identity patterns are
rejected. No files, credentials or identity numbers are requested. Pattern
checks cannot detect every sensitive detail, so residents are reminded to
avoid personal information.

Run the focused checks with

```sh
npx vitest run src/features/municipalMarketSanitation
npx eslint src/features/municipalMarketSanitation src/learn/routes/municipal-market-sanitation.js
npm run build
```
