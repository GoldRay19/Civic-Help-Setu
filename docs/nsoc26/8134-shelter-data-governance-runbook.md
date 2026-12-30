# Shelter service-gap data governance runbook — issue #8134

## 1. Purpose and scope

This runbook describes how an authorised maintainer should review public information about emergency shelter service gaps. It supports the companion navigator by defining what may be recorded, how uncertainty is shown and how an authority correction should be handled.

The runbook is not a shelter operations manual, occupancy dashboard, capacity forecast, security plan or emergency dispatch procedure. It must not be used to infer whether a facility is safe or suitable for a particular person.

## 2. Information classes

| Class | Examples | Public display |
|---|---|---|
| Public authority notice | Published registration instruction, accessibility notice, closure announcement | May be linked with source and date |
| Public service gap category | Accessible sanitation information missing, registration instructions unclear | May be described neutrally |
| Community observation | A resident reports a visible access barrier | Must remain unverified until reviewed |
| Authority review result | A competent agency confirms or corrects a public notice | Display only when the source is public |
| Restricted shelter operations | Occupancy, room layout, security staffing, entry controls | Must not be collected or displayed |
| Personal resident information | Names, phone numbers, medical needs, identity documents | Must not be collected in the public workflow |

## 3. Data minimisation

The minimum useful record consists of a broad district/area, a public facility category, a service-gap category, a date observed and a short neutral summary. An official source URL and last-checked date are included when a published notice exists.

Do not add fields for:
- occupancy or remaining bed counts;
- room numbers, floor layouts or internal access routes;
- guard rosters, security codes or restricted entry points;
- names or contact details of residents;
- medical conditions, disability case notes or family details;
- precise coordinates of sensitive shelter facilities;
- photographs showing vulnerable residents or children.

If a future requirement appears to need restricted information, it must be handled by a separately authorised system with a clear legal basis and security review.

## 4. Source ownership

Every public notice must have an identified publisher. The publisher may be a district administration, State/UT disaster management department, municipal body or another competent authority. A contractor, volunteer group, social media account or forwarded message is not automatically an authority source.

A source owner record should identify:
- the public authority responsible for the notice;
- the jurisdiction and area covered;
- the canonical public URL;
- the publication date and last-checked date;
- the expected review cadence;
- the maintainer role responsible for the next review.

## 5. Source verification steps

1. Open the source from the authority's official domain or official directory.
2. Confirm the title and date match the record.
3. Confirm the notice applies to the district and facility category.
4. Check whether a later notice supersedes or withdraws it.
5. Record the actual date a maintainer performed the check.
6. Set a review due date based on the source's update cadence.
7. Preserve the old source reference if the notice changes.
8. Mark the source unavailable if it cannot be reached; do not infer the status.

An HTTPS address is necessary for a secure link but does not prove that the publisher is a government authority.

## 6. Community report review

A community observation should be reviewed for relevance, duplication and privacy. It must not be promoted to an authority finding merely because multiple residents report the same issue.

A reviewer should:
- confirm the observation describes a public service gap;
- remove or redact personal details before any public summary;
- compare broad area and date with existing reports;
- preserve separate reports if they may refer to different facilities;
- request an authority source before marking an official update;
- retain a clear community-reported label until review is complete.

## 7. Duplicate handling

The navigator compares broad area, facility category, gap category and observation date. A duplicate candidate is only a prompt for human review.

Do not automatically merge records. Two reports may describe separate entrances, different service windows or distinct accessibility barriers. A reviewer should compare source references and public descriptions before linking records.

If records are merged in a future backend, preserve both original references and an auditable reason for the decision.

## 8. Authority review states

| State | Maintainer action |
|---|---|
| Draft | Check that the record contains no restricted details |
| Community-reported | Preserve the unverified label |
| Authority-review | Ask the competent public body to confirm or correct the notice |
| Verified-update | Attach the authority-published source and date |
| Withdrawn | Retain the withdrawn status and prevent display as current |
| Unverified | Keep visible uncertainty and request source verification |

A local status is never an official case outcome.

## 9. Accessibility review

Public notices should be summarised in plain language without changing their meaning. The page should:
- use clear headings and visible form labels;
- show validation errors beside the relevant field;
- provide keyboard-visible focus;
- avoid colour-only status communication;
- work on narrow screens and low-bandwidth connections;
- avoid mandatory image uploads;
- explain when an authority source is unavailable;
- use text alternatives for any meaningful visual element.

Do not promise that a facility is accessible unless the authority source states the relevant feature.

## 10. Incident and correction handling

If a public notice is found to expose restricted information:
1. stop further publication of the affected record;
2. notify the designated data owner;
3. remove the restricted content from public display;
4. preserve a restricted audit note if policy requires it;
5. document the correction and source;
6. review whether similar records are affected;
7. follow the organisation's incident response process.

If a source is corrected or withdrawn, publish the new authority status and preserve the old record's history. Do not silently rewrite dates or pretend the old notice never existed.

## 11. Resident-facing language

Use neutral phrases:
- “A resident has reported an access concern; this report is not yet verified.”
- “The cited notice was last checked on the date shown.”
- “The authority source could not be checked; confirm directly.”
- “The current public instructions are not available in this directory.”

Avoid:
- “The shelter is full.”
- “The shelter is safe.”
- “The shelter is unsafe.”
- “Beds are available.”
- “This facility will accept you.”
- “The authority has resolved the issue” unless a public authority source confirms it.

## 12. Low-bandwidth and offline behaviour

The navigator does not depend on a live map, video, continuous polling or a remote availability API. If the page is offline, users should still be able to read the safety and privacy boundary and understand that the local draft is not submitted.

Do not cache sensitive shelter operations or resident reports in a public browser cache. A future offline mode should be reviewed separately.

## 13. Maintainer roles

A production deployment should distinguish:
- public reader;
- community report preparer;
- source verifier;
- authorised authority publisher;
- privacy/security administrator.

Only authorised server-side roles may publish or withdraw an official notice. A front-end status dropdown is not an access-control mechanism.

## 14. Audit requirements for a future backend

A durable audit event should record the record identifier, actor role, action, reason, timestamp and previous version. The audit log must not expose resident identity or restricted shelter details to public readers.

Recommended controls:
- server-side authorisation for every write;
- immutable version history;
- source URL and date validation;
- rate limiting and abuse monitoring;
- access logs for restricted records;
- retention and deletion policy;
- secure backup and incident response;
- periodic permission review.

## 15. Quality review checklist

- [ ] The notice has a named public source owner.
- [ ] The source applies to the stated district and facility type.
- [ ] The last-checked date is recorded accurately.
- [ ] The notice is not withdrawn or superseded.
- [ ] Community observations remain unverified until reviewed.
- [ ] No occupancy or capacity estimate is present.
- [ ] No security arrangement or sensitive facility location is exposed.
- [ ] No resident or worker personal data is present.
- [ ] Accessibility claims are supported by a public source.
- [ ] The public summary is neutral and plain-language.
- [ ] A correction route is documented.
- [ ] The local reference is not represented as an official receipt.

## 16. Acceptance test matrix

| Scenario | Expected behaviour |
|---|---|
| Missing source | Show unverified state |
| Old source date | Show stale state |
| Community observation | Keep unverified label |
| Authority correction | Preserve correction state and source chronology |
| Withdrawn notice | Do not show as current |
| Duplicate candidate | Warn; do not merge automatically |
| Occupancy count in text | Reject the field |
| Security detail in text | Reject the field |
| Personal data in text | Reject the field |
| No records match | Show an empty state without inferring service status |
| No live feed | Show unavailable state |
| Mobile screen | Single-column readable layout |

## 17. Production limitations

This runbook and the associated UI are a prototype. They do not integrate with shelter registration, capacity, case management or emergency dispatch systems. A production release requires an authority data-sharing agreement, approved public fields, a safeguarding and privacy assessment, accessibility testing, backend authorisation and an operational correction process.
