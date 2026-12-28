# Cooperative society record check

Open /cooperative-housing → Open record check. The same workspace is available at /cooperative-housing-records and /registrar-complaint-prep. Choose the registering jurisdiction, society type and April–March financial year. The selector covers the current and nine preceding financial years. Confirm other reporting periods directly. The existing housing complaint packet and its audit filters are separate.

## Scope and sources

Kerala uses CAMIS, the Department of Cooperation district directory and Registrar contact page. The directory is historical. Confirm the current district office before sharing documents. Delhi uses Registrar complaint handling, public notices, audit, meeting and contact pages. Neither an archive nor a district total supplies live society status. Other jurisdictions and multi-state cases stop at the registration certificate.

The new worksheet accepts selections only. It never collects identifiers, sends reports or saves observations. Scope changes clear answers. The existing opt-in housing draft saves edited summaries and regenerates default text on load. Tier and text filters also apply to the existing audit summary.

## Maintenance

Review each URL in src/features/societyAudit/sources.js at least every 90 days. Confirm the agency, jurisdiction, route and relevant text before updating the checked date. Mark inaccessible records unavailable. An offline browser cannot verify external links. Update model.js host and source lists for new jurisdictions and keep the Registrar contact last. Run Vitest on the feature folder, CooperativeHousingWorkspace, cooperativeHousingService and cooperativeHousingStorage.

## Fictional walkthrough

For Sample Grove Housing Society, choose Delhi, housing and 2023–24. Mark registration located, report missing, meeting details different. Expect guidance to compare both versions without attributing fault. Select completed without a matching report and verify the recheck warning. Change to Kerala and credit society. Confirm zero completed checks, the CAMIS reference and a redaction reminder. Choose an unknown jurisdiction and confirm the state links disappear.
