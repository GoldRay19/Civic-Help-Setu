# State Pension Life Certificate Exception and Beneficiary Grievance Resolution Workbench

## Scope and safety
This is a citizen-facing information and preparation workspace for pension life certificate exceptions and beneficiary grievance resolution. It is not a government system, does not authenticate beneficiaries, does not determine an individual entitlement and does not submit claims or grievances.

## Architecture
- `src/components/civic-workbenches/PensionLifeCertificateGrievanceWorkbench.jsx`: searchable, filterable, paginated workflow with citizen/reviewer/admin views, source validation, local draft recovery, lifecycle transitions, event notes, CSV/JSON export and print support.
- `src/components/civic-workbenches/pension-life-certificate-grievance-workbench.css`: responsive, keyboard-visible and print-specific styles scoped to the feature root.
- `src/data/civic-workbenches/pension-life-certificate-grievance-workbench.js`: jurisdiction-aware content, workflow states and blank verification prompts. No real beneficiary data or invented authority records are included.
- `src/components/civic-workbenches/__tests__/PensionLifeCertificateGrievanceWorkbench.test.jsx`: main rendering, filtering and role-boundary tests.

## Roles
- Citizen: browse public guidance and prepare questions without entering sensitive identifiers.
- Reviewer: check provenance, publication date, jurisdiction, duplicates and source freshness.
- Content administrator: maintain public-source references and lifecycle notes. The interface does not publish changes to an authority.

## Source model
A verified entry must have a valid HTTP(S) URL and last-verified date. Editors should record the issuing authority, jurisdiction, publication date, last-verified timestamp and any supersession notice. Never infer missing details. Preserve conflicting source links and mark the entry conflicting until a responsible human resolves it.

## Lifecycle and freshness
The workspace supports needs-source, in-review, verified, stale, conflicting and withdrawn states. Verified entries older than the configured freshness window are displayed as stale. Re-check urgent or time-sensitive notices immediately when a new circular is published.

## Privacy
Do not store names, Aadhaar numbers, bank account numbers, passwords, OTPs, medical records or other sensitive personal data. Local drafts and event notes remain in the browser session and are not an official audit log. Exported files are user-prepared working notes.

## Maintenance and validation
Review official State / UT department pages and the responsible disbursing authority before publishing any jurisdiction-specific statement. Run the focused Vitest suite and repository build. Test keyboard-only use, mobile layout, empty results, invalid URLs, stale records, conflicting records and withdrawn information before merge.
