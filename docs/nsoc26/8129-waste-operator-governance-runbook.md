# Waste accumulation and biomedical collection governance runbook — issue #8129

## 1. Purpose and boundaries

This runbook describes how public waste-collection information should be checked before it is displayed in the civic guide. It distinguishes municipal solid-waste service information from biomedical waste collection and defines privacy, source and operator-authorisation boundaries.

This guide is not a waste handling manual, hazardous-material response procedure, clinical waste disposal instruction or collection dispatch system. Residents must not handle biomedical waste based on this page.

## 2. Waste stream classification

| Stream | Public information supported | Out of scope |
|---|---|---|
| Municipal solid waste | Public collection point, published service notice, missed collection process | Instructions to sort, move, burn or dispose of waste |
| Biomedical waste | Public information about an authorised operator and authority-published collection process | Handling, opening, transporting, storing or treating biomedical waste |
| Unknown / mixed | Ask the competent local authority to classify the service | Guessing the waste category or giving disposal advice |

A resident should not be asked to inspect a waste container to determine its contents.

## 3. Biomedical operator authorisation

A provider name, vehicle sighting, logo, contractor advertisement or forwarded message is not proof that an operator is authorised to collect biomedical waste.

Before a biomedical collection record is marked as scheduled, a maintainer must confirm:
- the competent authority responsible for the facility/service;
- the operator's authorisation from an official source;
- the public area and facility category covered by the notice;
- the current source URL and last-check date;
- whether the notice has been superseded or withdrawn.

If authorisation cannot be confirmed, the record remains unverified. Do not publish a collection schedule or suggest that a resident may handle the waste.

## 4. Privacy and protected information

The public directory must not contain:
- patient names, identifiers or medical records;
- patient ward/bed details that could identify a person;
- phone numbers, personal email addresses or identity numbers;
- facility staff personal contacts;
- photographs showing patients or restricted clinical areas;
- private addresses or credentials.

A public service interruption can be described using a broad area and facility category. If a formal health-facility process requires protected details, those details belong only in the authority's secure channel.

## 5. Source ownership

The source owner may be a municipality, district administration, health department, public health facility or authorised waste-management authority. The exact division of responsibility varies by State/UT and service contract.

Every source record should preserve:
1. publisher/authority name;
2. jurisdiction and broad area;
3. waste stream;
4. public collection point or facility category;
5. source URL;
6. publication date, if available;
7. last human verification date;
8. local review state;
9. correction or withdrawal reference.

HTTPS is required for source links but does not prove the publisher is authoritative.

## 6. Source verification procedure

1. Locate the notice on the official authority website.
2. Confirm that it refers to the stated waste stream.
3. Confirm the broad district and facility category.
4. Check that the operator authorisation is stated by the competent authority.
5. Verify the notice date and whether a later notice supersedes it.
6. Record the date of the human check.
7. Mark a broken source as unavailable.
8. Re-check stale notices before presenting them as current.
9. Do not infer collection completion from an old schedule.
10. Preserve the original source when a correction is issued.

## 7. Collection status meanings

| State | Meaning | User-facing language |
|---|---|---|
| Draft | Local preparation | Not submitted |
| Authority review | Source/owner is being checked | Awaiting confirmation |
| Operator confirmed | Authorisation has been confirmed by the authority | Reconfirm source before relying |
| Collection scheduled | Public source states a schedule | Not a dispatch confirmation |
| Collected | Authority/operator source confirms completion | Date/source must be visible |
| Withdrawn | Prior notice is no longer current | Do not rely on the old notice |
| Unverified | Source or operator confirmation is missing | Contact the competent authority |

A local status change does not dispatch a vehicle or update a municipal/health department system.

## 8. Resident safety instructions

The interface must not instruct a resident to:
- open a waste bag or container;
- touch or move biomedical waste;
- sort or transport biomedical waste;
- burn, bury or pour chemicals on waste;
- clean a spill or handle a sharps container;
- enter a restricted healthcare or waste facility;
- approach a vehicle or operator to obtain proof.

If a resident observes an immediate hazard, they should move away and use the locally applicable emergency or public health reporting process.

## 9. Duplicate and conflict review

Candidate duplicates are grouped by broad area, waste stream, collection point and observation date. A duplicate warning is not a reason to merge or discard records automatically.

Two reports may refer to different collection windows, waste streams or facility areas. A human reviewer should compare the public source and service scope before linking them. Preserve both original references and record the correction reason.

## 10. Accessibility and low-bandwidth operation

The public page should:
- work without live maps, GPS or background polling;
- use text labels and clear form errors;
- provide keyboard-visible focus;
- show stale and unverified states in text;
- avoid mandatory photo uploads;
- remain usable on narrow screens;
- explain that an empty register does not mean collection is available or complete.

## 11. Maintainer review checklist

- [ ] Waste stream is explicitly selected.
- [ ] Public area and collection point are broad and non-identifying.
- [ ] Competent authority is named from an official source.
- [ ] Biomedical operator authorisation is confirmed where applicable.
- [ ] Source URL is HTTPS and contains no credentials.
- [ ] Last-check date is recorded.
- [ ] No patient or staff personal details are present.
- [ ] No handling or disposal instructions are included.
- [ ] Collection status is supported by an authority source.
- [ ] Withdrawn and stale records are not presented as current.
- [ ] Correction history is preserved.
- [ ] The local reference is not described as a collection receipt.

## 12. Incident and correction procedure

If the public page exposes patient or staff information:
1. remove the sensitive content from public display;
2. notify the data owner and privacy contact;
3. preserve a restricted audit note only if required by policy;
4. review other records for the same exposure;
5. follow the organisation's incident response process.

If a collection notice changes, preserve the old source, add the new notice, record the update date and mark the earlier item as superseded or withdrawn.

## 13. Future backend controls

A production implementation should separate public service metadata from protected facility reports. It should require:
- server-side role checks;
- an approved authority source owner;
- operator-authorisation verification;
- immutable record version history;
- secure audit logs;
- retention and deletion policy;
- privacy/security review;
- a correction and withdrawal process;
- monitoring for broken sources;
- rate limiting and abuse prevention.

A hidden client-side button is not an access-control mechanism.

## 14. Acceptance test matrix

| Scenario | Expected behaviour |
|---|---|
| Biomedical stream with unconfirmed operator | Reject collection-scheduled state |
| Patient name in public summary | Reject the field |
| Unsafe handling instruction | Reject the field |
| Missing HTTPS source | Unverified state |
| Stale last-check date | Stale state |
| Duplicate area/stream/point/date | Warn; do not merge automatically |
| Withdrawn notice | Do not present as current |
| No records | Empty state without availability inference |
| Local status changed | Explicitly state no dispatch occurred |
| CSV formula value | Escape before export |

## 15. Production limitations

This PR is a client-side prototype. It does not connect to municipal collection schedules, biomedical waste operator registries, health facility systems, GPS, vehicle dispatch, incident reporting backends or payment systems. A production release requires approved data owners, authoritative operator verification, server-side roles, privacy review and an incident escalation procedure.
