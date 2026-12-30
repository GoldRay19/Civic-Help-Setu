# School meal continuity data governance runbook — issue #8128

## 1. Purpose

This runbook defines how public school meal continuity notices should be reviewed before they appear in a civic guide. It focuses on service notices, jurisdiction, source freshness, corrections and child privacy.

It is not a nutrition assessment, food-safety inspection, meal-delivery system, student attendance tool or child health record.

## 2. Public and protected information

| Information | Public directory | Protected authority channel |
|---|---|---|
| District and broad school cluster | Yes | Not normally required |
| Public meal programme | Yes | Not normally required |
| Published continuity notice | Yes, with source/date | Not normally required |
| Student name or roll number | No | Only if required by official process |
| Allergy or medical record | No | Only through authorised secure process |
| Family phone/address | No | Only when required by authority |
| Individual meal consumption | No | Not part of this directory |
| Nutrition/health assessment | No | Qualified professional process only |

The public workflow must not become a student case-intake form.

## 3. Source ownership

The competent source owner may be a district education office, State/UT education department or another public authority responsible for the programme. A school social media account, forwarded message or parent group message is not automatically an authoritative continuity notice.

Each record should include:
- authority publisher;
- district and broad school cluster;
- meal programme;
- service/notice date;
- authority-stated continuity status;
- canonical public URL;
- last human verification date;
- correction/withdrawal reference.

## 4. Source verification steps

1. Open the notice on the official education/district authority website.
2. Confirm that the notice applies to the district and school cluster.
3. Check the programme name and service date.
4. Compare the notice with later updates.
5. Record the exact source URL and last-check date.
6. Mark missing or broken sources unverified.
7. Mark old source dates stale.
8. Preserve superseded and withdrawn notices.
9. Do not infer that meals were delivered from a schedule notice.
10. Re-check the source after a resident reports a mismatch.

HTTPS validation checks URL format only; it does not prove authority ownership.

## 5. Continuity status model

| State | Meaning | Public language |
|---|---|---|
| Draft | Local preparation | Not submitted |
| Source check | Source is being checked | Awaiting source review |
| Authority review | Jurisdiction/notice is being checked | Awaiting authority confirmation |
| Continuity confirmed | Authority source supports the status | Source/date shown; not a delivery guarantee |
| Service disrupted | Authority source reports disruption | Follow current authority notice |
| Restored | Authority source reports restoration | Confirm current service date |
| Withdrawn | Notice withdrawn | Do not rely on the old notice |
| Unverified | Source/date unavailable | Contact the competent authority |

A local status update is not proof that a school served a meal.

## 6. Child privacy and safeguarding

Do not request or display:
- student name, date of birth or roll number;
- family contact details;
- allergy, diagnosis, disability or medical details;
- individual nutrition or consumption records;
- photographs of children or identifiable classroom details.

A concern about a particular child must be handled through the authority's protected process. It must not be copied into a public directory or public CSV export.

## 7. Nutrition and food-safety boundary

The platform must not:
- score the nutritional quality of a meal;
- label a meal healthy or unhealthy;
- declare food safe or unsafe;
- infer contamination;
- make a medical or dietary recommendation;
- determine whether a child has received adequate nutrition.

Only competent authorities and qualified professionals may publish inspection or health findings through their official processes.

## 8. Duplicate and correction handling

Candidate duplicates are grouped by district, broad school cluster, programme and service date. A match is only a review prompt. Two notices may refer to different schools or different meal service windows.

When an authority issues a correction:
1. preserve the original notice reference;
2. record the corrected source;
3. mark the prior notice as superseded or withdrawn;
4. update the last-check date;
5. explain the change neutrally;
6. do not delete the public history.

## 9. Resident-facing preparation

1. Select the district and broad school service area.
2. Choose the public meal programme.
3. Check the authority notice for the service date.
4. Record only non-identifying public information.
5. Use the authority's official grievance route for an interruption.
6. Keep student-specific details out of this workspace.
7. Retain any official acknowledgement privately.

The local reference is not a school complaint number or proof of service.

## 10. Accessibility and low-bandwidth operation

The page should work without a live map, student login, background polling or large media. It should provide visible labels, field errors, keyboard focus, readable status labels and a mobile layout. An empty record list must not be described as evidence that meals are unavailable.

## 11. Maintainer review checklist

- [ ] The publisher is a competent education/district authority.
- [ ] District, cluster and programme match the source.
- [ ] Service date and last-check date are accurate.
- [ ] No child identity or health data is present.
- [ ] No nutrition or food-safety conclusion is inferred.
- [ ] Community reports remain unverified until source review.
- [ ] Withdrawn and superseded notices are labelled.
- [ ] A correction history is preserved.
- [ ] Local references are not described as official acknowledgements.

## 12. Production controls

A production implementation requires an approved education authority data owner, authenticated maintainer roles, source refresh monitoring, immutable correction history, privacy review and a separate protected channel for student-specific complaints. The public directory must not connect directly to student information systems.

## 13. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Student name or roll number in a field | Reject |
| Allergy/medical detail in a field | Reject |
| Unsupported nutrition statement | Reject |
| Missing source | Unverified |
| Stale source date | Stale |
| Duplicate notice | Warn, do not merge |
| Withdrawn notice | Not current |
| Local status change | No claim of actual delivery |
| CSV formula value | Escaped |
| Empty register | No inference about service availability |

## 14. Production limitations

This prototype does not connect to meal delivery schedules, student records, school attendance, food inspection, nutrition assessment or health systems. It does not confirm that a meal was served or guarantee future service.
