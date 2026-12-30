# Public building structural hazard source and inspection governance runbook — issue #8118

## 1. Purpose

This runbook defines how public building hazard notices and resident observations should be curated. It supports source attribution, safe reporting, inspection follow-up and stale notice handling.

It is not a structural engineering manual, building inspection checklist, evacuation order, occupancy certificate or safety certification.

## 2. Public information boundary

A public record may contain a district, broad public building area, building category, neutral observation, notice date, authority source and last-check date.

Do not publish:
- private home addresses or unit numbers;
- occupant names, phone numbers or family details;
- security layouts, access codes or restricted entry points;
- private photographs from inside a potentially unsafe building;
- engineering measurements or structural conclusions made by unqualified observers.

## 3. Resident safety boundary

Residents must not be asked to enter a damaged building, climb onto a structure, measure cracks, test beams, touch exposed wiring, remove supports or take photographs from inside a potentially unsafe area.

The page must not tell a resident that a building is safe or unsafe. If an immediate danger exists, follow the competent authority's evacuation/restriction instructions and use the locally applicable emergency process.

## 4. Authority and jurisdiction

The competent public body may be a municipality, district administration, development authority, public building owner or another notified inspection authority. The owner and inspection authority may differ.

Confirm the responsible office from an official source. Do not invent an officer name, inspection schedule, contact number or complaint reference.

## 5. Source verification procedure

1. Locate the notice on the authority's official website.
2. Confirm that it applies to the public building and broad area.
3. Record the notice publication date.
4. Check for a later restriction, inspection, correction or withdrawal notice.
5. Record the exact source URL and last human check date.
6. Mark a missing/broken source unverified.
7. Mark an old source stale.
8. Do not infer an inspection result from a complaint acknowledgement.
9. Preserve the source chronology when a new notice supersedes an old one.

HTTPS is a link format check, not proof of source ownership.

## 6. Observation versus inspection finding

| Category | Meaning | Public treatment |
|---|---|---|
| Resident observation | Visible sign from a safe public place | Keep as observation |
| Authority review | Office is checking the concern | Do not imply inspection |
| Inspection requested | Local preparation status | Not proof of receipt |
| Inspected | Authority source records inspection | Link source/date |
| Restricted access | Authority publishes a restriction | Show current instruction |
| Resolved | Authority source records resolution | Do not infer broader safety |
| Withdrawn | Notice no longer current | Retain withdrawn state |

A resident observation must never become an official engineering conclusion automatically.

## 7. Duplicate and correction handling

Candidate duplicates are grouped by district, broad area, building category, visible sign and observation date. A match is only a review prompt. Different buildings or different notices must not be merged automatically.

When an authority publishes a correction:
1. retain the earlier notice reference;
2. add the new source and publication date;
3. mark the old notice superseded or withdrawn;
4. update the last-check date;
5. record the correction reason;
6. preserve the chronology.

## 8. Privacy and data minimisation

Do not collect occupant names, home addresses, private contact details, family circumstances or personal photographs. A public building service concern can be described using a broad area and a neutral observation.

## 9. Accessibility and low-bandwidth requirements

The page should work without live maps, GPS, continuous polling or mandatory uploads. It should provide visible labels, field errors, keyboard focus, clear text statuses and mobile layout. Do not use colour alone to distinguish stale, withdrawn or unverified notices.

## 10. Maintainer checklist

- [ ] Public building and broad area are identified.
- [ ] No private home address or occupant identity is present.
- [ ] Observation is based only on safe public visibility.
- [ ] No structural safety conclusion is made.
- [ ] No unsafe inspection or repair instruction is included.
- [ ] Authority and source are confirmed.
- [ ] Last-check date is recorded.
- [ ] Inspection/resolution status has an authority source.
- [ ] Stale and withdrawn notices are clearly labelled.
- [ ] Local references are not described as inspection certificates.

## 11. Incident and correction process

If a public record exposes private resident information, remove it from public display, notify the data owner, review related records and follow the organisation's privacy incident procedure. If a safety notice is corrected, preserve the previous version and link to the current authority notice.

## 12. Future backend controls

A production implementation requires:
- authority-owned source register;
- server-side maintainer roles;
- immutable notice history;
- correction and withdrawal workflow;
- privacy and security review;
- retention and deletion policy;
- source freshness monitoring;
- documented incident response.

## 13. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Private address/occupant detail | Reject |
| Unsafe entry/measurement instruction | Reject |
| Missing source | Unverified |
| Stale source | Stale |
| Inspection outcome without authority source | Block |
| Withdrawn notice | Not current |
| Duplicate public observation | Warn; do not merge |
| No notice available | Do not infer safety |
| Local status change | No inspection certificate created |

## 14. Production limitations

The prototype does not connect to engineering inspection systems, structural reports, building occupancy systems, public works databases, emergency dispatch or evacuation management. It does not certify structural safety or issue restrictions. Production use requires an authority source owner, secure audit history and a documented correction process.
