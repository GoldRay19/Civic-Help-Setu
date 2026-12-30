# Public cremation and burial facility service information runbook — issue #8133

## 1. Purpose

This runbook defines a privacy-conscious process for reviewing public notices about disruptions at municipal cremation and burial facilities. It covers public access, water/sanitation service, published closures, accessibility information and public fee disclosures.

It does not manage bookings, reserve facilities, allocate resources, determine eligibility, collect family case information or make arrangements for an individual.

## 2. Respectful information boundary

The public directory should describe only the public service. It must not collect or publish:
- names of deceased people or family members;
- personal phone numbers or home addresses;
- identity documents or death certificate references;
- medical records, cause-of-death details or private circumstances;
- payment receipts or personal financial details;
- photographs that expose a family or private ceremony.

A resident can describe a public service disruption without identifying a family. If a formal municipal process requires personal details, the user should provide them only through the authority's own protected channel.

## 3. Public information classes

| Information | Public directory? | Notes |
|---|---|---|
| Facility category | Yes, when publicly designated | Cremation facility or burial ground |
| Broad district/ward | Yes | Avoid private location details |
| Published service closure | Yes, with source/date | Keep withdrawn state visible |
| Public water/sanitation interruption | Yes, with source/date | Do not infer duration |
| Accessibility information | Yes, when officially published | Do not guess |
| Published public fee schedule | Yes, with source/date | Do not calculate private charges |
| Family names or details | No | Not needed for public service directory |
| Booking or capacity information | Only if official public source provides it | Never infer availability |
| Private facility staff details | No | Do not publish personal contacts |

## 4. Source ownership

The competent data owner may be a municipality, urban local body, district administration or another public facility authority. A private operator may provide service information, but the public authority and legal responsibility must be confirmed.

Each record should identify:
- issuing/public authority;
- broad district and facility category;
- public notice title and publication date;
- canonical HTTPS source URL;
- last human verification date;
- local review state;
- correction or withdrawal reference.

## 5. Source verification procedure

1. Locate the facility notice on the official authority website.
2. Confirm that the notice names the correct facility or public service area.
3. Check the publication date and any later correction.
4. Confirm whether the notice is active, suspended, withdrawn or superseded.
5. Record the exact source URL and last-check date.
6. Do not infer operating hours, capacity or availability if the source does not state them.
7. Mark missing or inaccessible sources as unverified.
8. Re-check stale sources before presenting them as current.

An HTTPS link is a technical requirement, not proof of government ownership.

## 6. Public service disruption categories

- Public water or sanitation service interruption;
- published service closure notice;
- accessibility information unavailable;
- public fee information unclear.

A category is not a statement that a facility is closed or available. The source and date must be visible so a resident can confirm the current position.

## 7. Duplicate and correction handling

A duplicate candidate is based on broad district, facility category, disruption type and date. A match does not prove that two records describe the same event. A human reviewer should compare the original notice and facility scope before linking records.

When an authority issues a correction:
1. preserve the earlier notice reference;
2. add the corrected notice;
3. record the new source date;
4. mark the old record as superseded or withdrawn;
5. provide a neutral explanation of the correction;
6. do not erase the history.

## 8. Resident reporting guidance

A resident should:
1. choose a broad district or public service area;
2. select the facility category;
3. describe the public service interruption without family details;
4. check for a current authority notice;
5. identify the responsible local authority from an official directory;
6. submit independently through the official channel;
7. retain any official acknowledgement privately.

The local reference created by this tool is not a complaint receipt, booking number or facility allocation.

## 9. Accessibility and plain-language requirements

Public information should be readable on a low-bandwidth mobile connection and should avoid legal or technical jargon. The interface should provide:
- visible labels and clear field errors;
- keyboard focus on interactive controls;
- readable status labels, not colour-only status;
- mobile-responsive layout;
- source dates and jurisdiction in plain language;
- an empty state that does not infer closure;
- an unavailable-source state that does not guess.

## 10. Maintainer review checklist

- [ ] The source publisher is identified.
- [ ] The notice applies to the stated facility and district.
- [ ] The notice date and last-checked date are accurate.
- [ ] No family or deceased-person data is present.
- [ ] No private contact details are exposed.
- [ ] Accessibility claims are supported by an official source.
- [ ] Fee information is quoted only when publicly published.
- [ ] Withdrawn and superseded notices are labelled.
- [ ] A correction history is preserved.
- [ ] No booking, availability or capacity guarantee is implied.

## 11. Incident and privacy handling

If a public record accidentally contains family details, the maintainer should remove the sensitive text from public display, notify the data owner, preserve only a restricted audit note if required and follow the organisation's incident response procedure. Similar records should be reviewed for the same exposure.

## 12. Production controls

A production service should use server-side authorisation for notice edits, immutable correction history, source ownership records, retention rules, a secure correction channel and regular access reviews. It should keep public directory metadata separate from any protected complaint or booking process.

## 13. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Missing source | Unverified state |
| Old source date | Stale state |
| Withdrawn notice | Not shown as current |
| Duplicate candidate | Human review; no automatic merge |
| Family identity in a field | Validation rejection |
| Medical/death certificate detail | Validation rejection |
| Public fee source missing | No fee amount inferred |
| No current notice | Empty/unavailable message |
| Local report created | Clearly labelled local-only reference |
| Official service restored | Requires authority source before public update |

## 14. Production limitations

The current front-end prototype does not book a facility, verify operating hours, allocate capacity, accept payments, send a municipal complaint, provide a live status feed or store protected family information. A production rollout requires a public authority data owner, approved source process, privacy assessment, accessibility review, backend audit controls and an incident response plan.

## 15. Source update and review cadence

A source review should be triggered when:
- the authority publishes a new notice;
- a public service is reported as interrupted or restored;
- the source URL changes or becomes unavailable;
- the notice is corrected, superseded or withdrawn;
- a resident reports a mismatch between the directory and the official source;
- the configured review date is reached.

The review cadence should be set by the data owner based on the source's actual update frequency. Do not assign an arbitrary review date and then treat it as evidence that a service is available.

## 16. Public language for uncertainty

Use:
- “The authority notice was last checked on the date shown.”
- “The source does not publish an accessibility detail.”
- “The public facility status could not be confirmed.”
- “This notice has been withdrawn; confirm current arrangements with the authority.”

Avoid:
- “The facility is definitely open.”
- “A place is guaranteed.”
- “The family can use this facility now.”
- “The fee is fixed” unless a current official fee notice supports it.
- “The municipal authority has resolved the issue” unless an authority source confirms that outcome.

## 17. Separation of public directory and protected case handling

A future booking or complaint service may need protected information. That information must not be stored in the public notice register. A separate protected workflow must define the legal basis, purpose, access roles, retention, deletion, audit logging and incident response before collecting personal details.

## 18. Reviewer sign-off

Before a public record is treated as current, a reviewer should be able to answer:
1. Who published the source?
2. Which district and facility does it cover?
3. What date was it published?
4. When was it last checked?
5. Has it been corrected or withdrawn?
6. Are any family or deceased-person details exposed?
7. Does the summary avoid implying a booking or guaranteed service?
8. Is the official correction route documented?

If any answer is unknown, retain an unverified or stale state and escalate to the data owner.
