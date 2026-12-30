# Food safety notice and inspection authority tracker

## Purpose
Track official food-safety incident notices affecting public distribution points, relief kitchens and community facilities. Show issuing authority, affected area, notice date, correction history and the official complaint route without independently declaring food safe or unsafe.

## Safety and privacy
This tracker does not assess food, certify a meal or determine whether a product is safe. Follow current notices from the competent food-safety authority. Do not taste, handle or distribute a suspected contaminated item to test it; use the authority's published reporting process.

## Source and authority ownership
- Use only notices published by the competent department, regulator, municipal body or district authority.
- Record issuing authority, jurisdiction, publication / review date and source URL.
- HTTPS is a transport-format check; it does not prove that a page is official.
- Preserve corrected, withdrawn and superseded notices as history rather than silently treating them as current.
- Where authority ownership is unclear, label it unknown and ask the relevant department to confirm.

## Resident workflow
1. Read the safety notice before entering any details.
2. Use the relevant emergency channel directly if there is immediate danger or urgent medical need.
3. Record only the minimum non-identifying context needed to locate the issue or notice.
4. Check the source register and compare the date, issuing authority and affected jurisdiction.
5. Review the authority routing guide; confirm the competent office through its official directory.
6. Prepare a local note and use the authority's own published complaint route independently.
7. Keep any acknowledgement or case reference privately. The local reference generated here is not an official receipt.

## Data quality and status
The interface separates active, corrected, withdrawn, under-review and unknown notices. A missing or stale source is not proof that an incident is absent or that a service is safe. Conflicting notices should be escalated for clarification rather than resolved by guesswork.

## Testing and maintenance
The feature includes tests for required fields, safe source URL format, privacy-oriented validation, issue-specific routing and the unavailable-live-feed state. A production deployment needs a named data steward, source review cadence, correction history, authenticated publishing roles and monitoring for unavailable feeds.

## Limitations
This is a client-side preparation prototype. It does not perform inspections, determine safety, verify individual reports, dispatch emergency services, publish authority notices, contact employers or facilities, or store an official grievance. No live local authority contacts or availability claims are included. Production use requires official source agreements, secure backend storage, access control, privacy and retention review, and accessibility testing.

## Specialist notice and inspection-authority workflow

The specialist tab provides an issue-specific register for official incident notices, affected areas, issuing authorities, inspection-pending states, corrections and withdrawals. It is not a food inspection tool and does not independently decide whether food is safe or unsafe.

### Public notice record model

| Field | Purpose | Rule |
|---|---|---|
| Notice title | Identify the authority-issued notice | Retain the original public title where possible |
| Issuing authority | Attribute the notice | Do not infer the issuing office from a forwarded message |
| Affected area | Describe public geographic scope | Avoid household-level or patient-specific details |
| Facility type | Distinguish relief kitchens, distribution points and markets | Use the controlled list |
| Notice date | Preserve publication chronology | Reject malformed or rollover dates |
| Authority notice status | Record the status stated by the authority | Do not substitute a platform-created safety verdict |
| Neutral summary | Explain the notice in plain language | Avoid words that declare food safe/unsafe or contaminated |
| Source URL | Link to the original public notice | HTTPS syntax is necessary but not proof of authority |
| Last checked | Record the date of human review | Old or missing dates are not current confirmation |
| Local review status | Track local preparation | Does not publish or change an official notice |

### Conflicting and superseded notices

Two records may conflict because one supersedes another, because notices cover different facilities with similar names, or because an update has not yet propagated. The system groups candidate conflicts by affected area, facility type and notice date, then compares the authority-reported notice status. It preserves the records and flags them for human review; it does not decide which notice is legally operative.

A withdrawn notice remains visible as withdrawn so a resident does not mistake it for current guidance. A correction should be represented as a separate authority notice or a documented correction event, not by silently rewriting the old notice.

### Authority-only safety findings

The platform must not:
- declare a meal, food item or distribution batch safe or unsafe;
- infer contamination from a resident report;
- publish a laboratory or inspection result that is not in an authority notice;
- instruct residents to handle, sample or test potentially unsafe food;
- expose patient names, medical records or private contact details.

Residents should follow the latest instructions from the competent food-safety authority and use its official complaint channel. The local draft is not an inspection request receipt or official case number.

### Data freshness and failure states

- **Stale:** the source verification date is older than the configured review window.
- **Unverified:** the source URL or last-checked date is missing/invalid.
- **Withdrawn:** the authority notice is withdrawn and must not be presented as current.
- **Corrected:** a correction is recorded; compare the latest authority publication.
- **Unavailable:** no live government feed is connected.
- **Empty:** no local notice records are available; this does not mean there is no incident.
- **Conflicting:** two records for the same area/facility/date contain different authority-reported statuses.

### Maintainer source workflow

1. Obtain the original notice from the issuing food-safety authority.
2. Record the exact authority name and notice publication date.
3. Preserve the area and facility scope stated by the source.
4. Verify the canonical HTTPS URL and date checked.
5. Compare with earlier notices for the same area and facility.
6. Mark corrections and withdrawals without erasing prior public chronology.
7. Do not infer a laboratory finding or safety status.
8. Re-check the source when a resident flags a mismatch.
9. Keep private complainant details out of the public notice register.
10. Publish a stale/unavailable state when the source cannot be checked.

### Test coverage and production boundary

The tests cover strict dates, secure URL validation, privacy patterns, forbidden safety conclusions, controlled notice statuses, duplicate notices, conflicting official statuses, withdrawn/stale/unverified states, permitted local status transitions, CSV formula escaping and non-submission disclaimers.

The feature is a client-side prototype. It does not connect to FSSAI or State food-safety inspection systems, verify a laboratory report, dispatch an inspector, accept evidence uploads, store case records on a server or publish a live alert feed. A production service needs an approved source owner, authenticated maintainer roles, immutable correction history, source refresh monitoring and privacy/security review.

## Specialist notice and inspection-authority workflow

The specialist tab provides an issue-specific register for official incident notices, affected areas, issuing authorities, inspection-pending states, corrections and withdrawals. It is not a food inspection tool and does not independently decide whether food is safe or unsafe.

### Public notice record model

| Field | Purpose | Rule |
|---|---|---|
| Notice title | Identify the authority-issued notice | Retain the original public title where possible |
| Issuing authority | Attribute the notice | Do not infer the issuing office from a forwarded message |
| Affected area | Describe public geographic scope | Avoid household-level or patient-specific details |
| Facility type | Distinguish relief kitchens, distribution points and markets | Use the controlled list |
| Notice date | Preserve publication chronology | Reject malformed or rollover dates |
| Authority notice status | Record the status stated by the authority | Do not substitute a platform-created safety verdict |
| Neutral summary | Explain the notice in plain language | Avoid words that declare food safe/unsafe or contaminated |
| Source URL | Link to the original public notice | HTTPS syntax is necessary but not proof of authority |
| Last checked | Record the date of human review | Old or missing dates are not current confirmation |
| Local review status | Track local preparation | Does not publish or change an official notice |

### Conflicting and superseded notices

Two records may conflict because one supersedes another, because notices cover different facilities with similar names, or because an update has not yet propagated. The system groups candidate conflicts by affected area, facility type and notice date, then compares the authority-reported notice status. It preserves the records and flags them for human review; it does not decide which notice is legally operative.

A withdrawn notice remains visible as withdrawn so a resident does not mistake it for current guidance. A correction should be represented as a separate authority notice or a documented correction event, not by silently rewriting the old notice.

### Authority-only safety findings

The platform must not declare a meal, food item or distribution batch safe or unsafe; infer contamination from a resident report; publish a laboratory or inspection result that is not in an authority notice; instruct residents to handle, sample or test potentially unsafe food; or expose patient names, medical records or private contact details.

Residents should follow the latest instructions from the competent food-safety authority and use its official complaint channel. The local draft is not an inspection request receipt or official case number.

### Data freshness and failure states

- **Stale:** the source verification date is older than the configured review window.
- **Unverified:** the source URL or last-checked date is missing/invalid.
- **Withdrawn:** the authority notice is withdrawn and must not be presented as current.
- **Corrected:** a correction is recorded; compare the latest authority publication.
- **Unavailable:** no live government feed is connected.
- **Empty:** no local notice records are available; this does not mean there is no incident.
- **Conflicting:** two records for the same area/facility/date contain different authority-reported statuses.

### Maintainer source workflow

1. Obtain the original notice from the issuing food-safety authority.
2. Record the exact authority name and notice publication date.
3. Preserve the area and facility scope stated by the source.
4. Verify the canonical HTTPS URL and date checked.
5. Compare with earlier notices for the same area and facility.
6. Mark corrections and withdrawals without erasing prior public chronology.
7. Do not infer a laboratory finding or safety status.
8. Re-check the source when a resident flags a mismatch.
9. Keep private complainant details out of the public notice register.
10. Publish a stale/unavailable state when the source cannot be checked.

### Test coverage and production boundary

The tests cover strict dates, secure URL validation, privacy patterns, forbidden safety conclusions, controlled notice statuses, duplicate notices, conflicting official statuses, withdrawn/stale/unverified states, permitted local status transitions, CSV formula escaping and non-submission disclaimers.

The feature is a client-side prototype. It does not connect to FSSAI or State food-safety inspection systems, verify a laboratory report, dispatch an inspector, accept evidence uploads, store case records on a server or publish a live alert feed. A production service needs an approved source owner, authenticated maintainer roles, immutable correction history, source refresh monitoring and privacy/security review.
