# Municipal Sewage Treatment Plant Capacity, Bypass Event and Compliance Reporting Dashboard

## Purpose and limitations
A public-information dashboard for municipal sewage treatment plant capacity, bypass events and compliance reporting. The seed records are blank verification prompts, not live plant measurements, pollutant readings, incident reports or compliance determinations. The feature does not impersonate a regulator or municipal authority.

## Files and responsibilities
- `src/components/civic-workbenches/SewageTreatmentComplianceDashboard.jsx`: searchable, filterable dashboard, provenance detail, review states, local event notes, draft recovery, CSV export and print view.
- `src/components/civic-workbenches/sewage-treatment-compliance-dashboard.css`: responsive and print styles scoped to the feature.
- `src/data/civic-workbenches/sewage-treatment-compliance-dashboard.js`: structured blank prompts, evidence types, review questions and source lifecycle configuration.
- `src/components/civic-workbenches/__tests__/SewageTreatmentComplianceDashboard.test.jsx`: rendering, filtering and reviewer-view coverage.

## Data governance
Every published facility claim must identify the facility, operator, jurisdiction, reporting period, measurement units, issuing authority, source URL, publication date and last-verified date. Do not infer missing capacity, effluent quality, bypass volumes or compliance status. Keep alleged incidents separate from regulator-confirmed findings.

## Review lifecycle
Use needs-source, in-review, verified, stale, conflicting and withdrawn states. A verified record requires a valid public URL and verification date. Stale or conflicting records must not be presented as current facts. Preserve source provenance when an item is superseded.

## Privacy and operations
Do not collect private complainant details, precise household addresses or personal identifiers in public disclosure records. Local review notes are browser-only and are not an official audit trail. Re-check high-risk disclosures when a new official report is published and run focused tests plus the repository build before merge.
