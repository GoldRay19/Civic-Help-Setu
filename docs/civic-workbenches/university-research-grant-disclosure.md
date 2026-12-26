# Public University Research Grant Utilization and Milestone Evidence Disclosure Explorer

## Purpose
A source-first public disclosure explorer for public university research grant utilization and milestone evidence disclosure. It does not assess research quality, make a finding of misuse or replace a university audit.

## Implementation files
- `src/components/civic-workbenches/UniversityResearchGrantDisclosure.jsx`: searchable and filterable explorer, provenance detail, role-specific review controls, local event history, draft recovery, CSV export and print view.
- `src/components/civic-workbenches/university-research-grant-disclosure.css`: responsive and print styles scoped to this feature.
- `src/data/civic-workbenches/university-research-grant-disclosure.js`: 84 blank disclosure prompts with evidence types, review questions and lifecycle metadata.
- `src/components/civic-workbenches/__tests__/UniversityResearchGrantDisclosure.test.jsx`: rendering, search and reviewer boundary tests.

## Evidence rules
Keep award amount, sanctioned budget, fund release, expenditure, utilisation certificate and research output as separate concepts. Attach the exact public document, issuing body, institution, grant period, publication date and last-verified date. Missing evidence must remain unavailable, not be estimated.

## Review lifecycle
Use needs-source, in-review, verified, stale, conflicting and withdrawn. A verified item requires an HTTP(S) source and a verification date. Preserve revised sanctions and audit responses as separate records with provenance.

## Privacy and maintenance
Use public institutional documents only. Do not include private researcher data, bank information or confidential proposal content. Re-check records after a new university annual report, funding-agency circular or audit publication. Run focused tests and the repository build before merging.
