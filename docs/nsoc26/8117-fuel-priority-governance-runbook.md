# Fuel supply interruption and essential-service priority governance runbook — issue #8117

## 1. Purpose

This runbook defines how public fuel supply notices and essential-service priority information should be curated. It supports public source review, interruption status, official priority guidance and stale notice handling.

It is not a fuel inventory, depot logistics, rationing, allocation, reservation, payment or emergency dispatch system.

## 2. Public information model

A public notice may contain:
- district and broad public service area;
- fuel type;
- affected essential public service category;
- authority-published interruption notice;
- authority-published priority guidance;
- official source URL;
- notice date and last human verification date;
- local review status.

## 3. Restricted supply and security information

Do not collect or publish:
- depot stock quantities or tank levels;
- storage locations, access codes or security arrangements;
- private delivery routes and depot schedules;
- vehicle registration, driver names or personal contacts;
- customer account numbers, payment details or credentials.

The public directory must not expose operational details that could compromise supply infrastructure or private individuals.

## 4. Essential-service priority boundary

Priority guidance must be copied from a current authority-published notice. The platform must not decide who qualifies, grant an entitlement, promise a fuel allocation, reserve supply or direct a private vehicle to a depot.

If an authority has not published priority guidance, show “not published”. Do not infer priority from occupation, employer, vehicle type or public role.

## 5. Source ownership

The source owner may be a district administration, State/UT department, public utility authority or a competent fuel supply authority. A forwarded message or social media post is not automatically an official source.

Confirm the publisher, district scope, fuel type, affected service, notice date, canonical URL and last-check date.

## 6. Source verification steps

1. Open the notice on the authority's official website.
2. Confirm the district and service area.
3. Confirm the fuel type and affected public service.
4. Check whether the notice is active, corrected or withdrawn.
5. Confirm that priority guidance is explicitly published.
6. Record the canonical source URL and last-check date.
7. Mark a broken source unverified.
8. Mark an old source stale.
9. Preserve earlier notices when a correction is issued.

HTTPS is a technical link check, not proof of authority ownership.

## 7. Status model

| State | Meaning | Boundary |
|---|---|---|
| Interruption reported | A public report exists | Not necessarily authority-confirmed |
| Priority guidance published | Authority has published guidance | Does not grant individual entitlement |
| Service restored | Current authority source reports restoration | Not a fuel availability guarantee |
| Withdrawn | Prior notice is no longer current | Do not rely on old notice |
| Stale | Last check exceeds review window | Re-check before relying |
| Unverified | Source/date missing | Confirm with authority |

A local status change does not dispatch fuel or reserve supply.

## 8. Safety and resident guidance

Do not provide fuel storage, transfer, decanting, handling, improvised distribution or unsafe transportation instructions. Do not tell residents to approach a depot or bypass access controls. The page is a public information navigator only.

## 9. Duplicate and correction handling

Candidate duplicates are grouped by district, fuel type, public service area, affected service and notice date. A match is a review prompt only. Different notices may cover different service windows or fuel types.

When a source is corrected:
- preserve the old source reference;
- add the new notice;
- record the publication date;
- mark the prior notice superseded or withdrawn;
- update the last-check date;
- retain correction chronology.

## 10. Maintainer checklist

- [ ] Fuel type and broad service area are clear.
- [ ] Source belongs to a competent authority.
- [ ] Priority guidance is authority-published.
- [ ] No individual entitlement is inferred.
- [ ] No stock or depot security information is exposed.
- [ ] No vehicle/driver personal details are collected.
- [ ] No unsafe fuel handling advice is present.
- [ ] Stale and withdrawn notices are labelled.
- [ ] Local reference is not an allocation number.
- [ ] No fuel is reserved or dispatched.

## 11. Accessibility and low-bandwidth requirements

The page should work without live inventory polling, maps, GPS or large media. Provide visible labels, field errors, keyboard focus, plain-language status and mobile layout. An empty notice list must not imply fuel availability or shortage.

## 12. Future backend controls

A production service requires an authority-owned source register, role-based editing, immutable notice history, privacy review, source freshness monitoring and a documented correction process. Any restricted supply system must remain separate from the public guide.

## 13. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Depot stock/security detail | Reject |
| Driver or vehicle personal detail | Reject |
| Unsafe fuel handling instruction | Reject |
| Missing authority source | Unverified |
| Stale source | Stale |
| Priority guidance without source | Block |
| Withdrawn notice | Not current |
| Duplicate public notice | Warn; do not merge |
| No priority guidance published | Show not published |
| Local status changed | No allocation/reservation created |

## 14. Production limitations

The prototype does not connect to fuel inventory, depot logistics, delivery schedules, allocation registers, payment systems or emergency dispatch. It does not guarantee availability or grant priority. Production use requires authority source ownership, backend access controls, privacy review and a correction workflow.
