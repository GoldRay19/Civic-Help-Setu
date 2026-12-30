# Public vaccine service continuity and cold-chain information governance runbook — issue #8119

## 1. Purpose

This runbook defines how public immunisation service continuity notices should be curated. It covers clinic/session notices, authority source verification, public alternative service information, stale notices and privacy.

It is not a vaccine inventory system, cold-chain monitoring system, clinical decision tool or immunisation registry.

## 2. Public service data model

The public directory may include:
- district and broad clinic/health-centre cluster;
- public immunisation service type;
- service/notice date;
- authority-stated continuity status;
- official alternative service, if published;
- issuing health authority;
- official source URL;
- last human verification date.

## 3. Restricted cold-chain and clinical data

Do not collect or publish:
- patient or beneficiary names and dates of birth;
- individual vaccination history or medical records;
- allergy, diagnosis or clinical notes;
- vaccine batch/lot identifiers;
- vaccine stock quantities;
- storage temperatures or temperature excursions;
- refrigerator/freezer alarms or cold-room security details;
- private staff contact details.

The public service continuity page must remain separate from health facility operations and clinical records.

## 4. Vaccine viability boundary

The platform must not declare a vaccine safe, unsafe, viable, expired or suitable for use. It must not advise staff or residents to use, discard, move or administer a vaccine following a cold-chain interruption. Such decisions require the competent health authority and qualified cold-chain personnel following official procedures.

## 5. Source ownership

The source owner may be a district health authority, State/UT health department, public health facility or another competent immunisation programme authority. A forwarded message or informal clinic post is not automatically an official source.

The maintainer should confirm:
1. authority publisher;
2. district and clinic area;
3. service type and date;
4. notice publication/update date;
5. any later correction or withdrawal;
6. official alternative service details;
7. last human verification date.

## 6. Source verification procedure

1. Open the notice on the health authority's official website.
2. Confirm it applies to the district and public clinic cluster.
3. Check the service date and public session information.
4. Look for later service disruption/restoration notices.
5. Confirm any alternative clinic is explicitly published.
6. Record the canonical source URL.
7. Record the date a maintainer checked the source.
8. Mark missing or broken sources unverified.
9. Mark old sources stale.
10. Preserve prior notices when a correction is issued.

HTTPS is a format check, not proof of authority ownership.

## 7. Service continuity states

| State | Meaning | Boundary |
|---|---|---|
| Service disrupted | Authority source reports an interruption | Not a clinical judgement |
| Alternative published | Authority source lists an alternative service | Does not guarantee capacity |
| Restored | Current authority source reports restoration | Not an appointment guarantee |
| Withdrawn | Notice no longer current | Keep the old notice withdrawn |
| Stale | Last check exceeds review window | Re-check before relying |
| Unverified | Source/date missing | Contact authority directly |

A local status does not create an appointment or update an immunisation registry.

## 8. Alternative service information

Only display an alternative clinic/session when the health authority publishes it. Do not invent a clinic address, operating hours, contact number, vaccine availability or eligibility. If no alternative is published, show “not published” and link to the authority source.

## 9. Resident-facing workflow

1. Select the district and broad public clinic area.
2. Check the current health authority notice.
3. Confirm the service date and programme.
4. Review an official alternative if one is published.
5. Use the authority's own channel for questions about an individual appointment.
6. Do not enter personal health information into this public workspace.
7. Keep any official acknowledgement privately.

## 10. Duplicate and correction handling

Candidate duplicates are grouped by district, clinic area, service type and service date. A match is a review prompt only. Different sessions or facilities must not be merged automatically.

When a health authority issues a correction:
- preserve the earlier notice reference;
- add the new source and publication date;
- mark the old notice superseded or withdrawn;
- update the last-check date;
- retain the correction chronology.

## 11. Accessibility and low-bandwidth requirements

The page should not depend on live maps, patient login, large media, continuous polling or mandatory uploads. Provide visible labels, keyboard focus, clear field errors, readable status and mobile layout. An empty notice list must not imply that no immunisation service exists.

## 12. Maintainer checklist

- [ ] Source belongs to a competent health authority.
- [ ] District and clinic cluster match the source.
- [ ] Service type/date are explicit.
- [ ] Alternative service is officially published.
- [ ] No patient/beneficiary information is present.
- [ ] No vaccine batch, stock or temperature data is present.
- [ ] No viability or clinical judgement is made.
- [ ] Stale and withdrawn notices are labelled.
- [ ] Last-check date is accurate.
- [ ] Local reference is not an appointment or health record.

## 13. Production controls

A production implementation requires an approved health authority source owner, role-based editing, immutable notice history, source freshness monitoring, privacy review, retention rules and a correction process. Clinical or cold-chain operational integrations require separate approval and access controls.

## 14. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Patient identity in a field | Reject |
| Batch/stock/temperature detail | Reject |
| Vaccine viability claim | Reject |
| Missing authority source | Unverified |
| Stale source | Stale |
| Alternative clinic not published | Show not published |
| Withdrawn notice | Not current |
| Duplicate clinic/session notice | Warn; do not merge |
| Local restoration status | No appointment guarantee |
| Empty register | No inference about service availability |

## 15. Production limitations

This prototype does not connect to immunisation registries, clinic schedules, vaccine inventory, cold-chain sensors, temperature logs or clinical records. It does not assess vaccine viability, allocate doses or confirm an appointment.
