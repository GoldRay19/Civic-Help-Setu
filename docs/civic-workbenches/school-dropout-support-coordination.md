# Government School Dropout Risk Referral and Multi-Department Support Coordination Workspace

## Purpose and safeguarding boundary
A privacy-first public service directory for government school dropout prevention referral and multi-department support coordination. It is not a child case-management system, attendance-monitoring tool, risk-scoring model or referral submission endpoint. Seed records are blank prompts only.

## Files
- `src/components/civic-workbenches/SchoolDropoutSupportCoordination.jsx`: searchable support pathway directory, source review, lifecycle controls, local event notes, draft recovery, CSV export and print support.
- `src/components/civic-workbenches/school-dropout-support-coordination.css`: responsive and print styles.
- `src/data/civic-workbenches/school-dropout-support-coordination.js`: 84 public-service prompts with evidence and privacy boundaries.
- `src/components/civic-workbenches/__tests__/SchoolDropoutSupportCoordination.test.jsx`: rendering, filtering and role-gating tests.

## Data minimisation
Never store child names, dates of birth, attendance histories, school IDs, diagnoses, family circumstances, precise addresses or identifiable case narratives. Use broad public service categories only. Identifiable support must remain in authorised school and child-protection systems.

## Referral safety
Do not calculate a dropout-risk score or make automated safeguarding decisions. Immediate safety concerns must use the authorised child-protection or emergency pathway. Public guidance must link to the responsible department and state the applicable jurisdiction.

## Maintenance
Verify education, transport, scholarship, disability inclusion and child-protection service links at least quarterly and after department updates. Mark missing or stale contacts unavailable. Run focused tests and repository build before merge.
