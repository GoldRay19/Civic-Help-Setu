# Housing habitability and temporary accommodation referral governance runbook — issue #8123

## 1. Purpose

This runbook defines how public housing service information and inspection/referral guidance should be reviewed. It helps residents prepare a broad-area enquiry about a publicly observable concern without collecting private household details.

It is not a building inspection standard, structural engineering assessment, tenancy adjudication, eviction service, emergency accommodation allocation system or repair dispatch tool.

## 2. Public information and protected case data

| Information | Public guide | Protected authority channel |
|---|---|---|
| District and broad housing area | Yes | Not normally required |
| Public housing type | Yes | Not normally required |
| Publicly visible service issue | Yes, neutrally | Additional details only if required |
| Private home/flat number | No | Only through official process if required |
| Tenant/landlord names and contacts | No | Only through protected official process |
| Household/medical details | No | Only where legally required |
| Building structural assessment | No | Competent engineering/inspection authority |
| Accommodation allocation decision | No | Competent housing/social support authority |

## 3. Safety boundary

Residents must not be asked to:
- enter a damaged building;
- climb onto a roof or unstable structure;
- touch exposed wiring or damaged utility equipment;
- test a wall, floor, beam or support;
- remove a barrier or support;
- attempt a repair or structural reinforcement.

The page cannot determine that a dwelling is safe or unsafe. If there is an immediate danger, follow official evacuation/emergency instructions and contact the locally applicable emergency authority directly.

## 4. Authority and jurisdiction

The competent authority may be a municipal body, State housing department, development authority, district administration or another notified agency. The inspection authority and temporary accommodation referral authority may differ.

A resident should confirm:
- the housing asset owner;
- the responsible inspection office;
- the published complaint process;
- the temporary accommodation referral process, if relevant;
- the jurisdiction and current source URL.

A landlord or contractor contact is not automatically the public inspection authority.

## 5. Source verification

1. Locate the process on an official authority website.
2. Confirm that the source applies to the selected district and housing type.
3. Check the publication/update date.
4. Record the last human check date.
5. Look for correction, suspension or withdrawal notices.
6. Mark a missing or broken source unverified.
7. Mark an old source stale.
8. Do not infer an inspection result from a public complaint form.

HTTPS is a format check, not proof that the source belongs to the competent authority.

## 6. Resident preparation fields

The minimum record includes a broad district/area, public housing type, neutral visible issue, inspection/referral category and observation date. It should not include a private home address, flat number, tenant name, landlord personal contact or family case details.

The summary should describe what is visible from a safe public location. It should not diagnose structural failure, mould-related illness, electrical risk or habitability.

## 7. Referral status meanings

| State | Meaning | Boundary |
|---|---|---|
| Observation recorded | Local resident observation | Not an inspection finding |
| Authority review | Responsible office being confirmed | Not a received complaint |
| Inspection requested | Local preparation state | Not proof of request submission |
| Temporary accommodation referral | Possible authority process identified | No placement is guaranteed |
| Inspected | Requires current authority source | Not a platform safety certificate |
| Withdrawn | Notice no longer current | Do not present as active |
| Unverified/stale | Source/date is missing or old | Confirm directly |

## 8. Duplicate and correction handling

Candidate duplicates are grouped by district, broad area, housing type, visible issue and date. A match is a review prompt. Different households or different building blocks must not be merged automatically.

When an authority corrects an inspection notice, preserve the earlier source, add the correction, update the last-check date and mark the previous notice superseded or withdrawn.

## 9. Privacy and data minimisation

Do not publish tenant identities, landlord personal contacts, household composition, medical information, exact home addresses or personal photographs. If an authority's formal process requires additional details, the user should provide them only through the authority's protected channel.

## 10. Accessibility

The page should provide plain-language steps, visible labels, field errors, keyboard focus, readable status text and a mobile layout. Do not require photographs or a map. The page should explain when the source is unavailable and should not use colour alone to communicate stale or withdrawn status.

## 11. Maintainer checklist

- [ ] District and broad area are used instead of private address.
- [ ] Housing type and issue category are clear.
- [ ] No structural safety judgement is made.
- [ ] No unsafe inspection or repair instructions are present.
- [ ] Authority source and last-check date are recorded.
- [ ] Inspection status is supported by an authority source.
- [ ] Temporary accommodation is not promised.
- [ ] Tenant and household details are excluded.
- [ ] Stale/withdrawn records are clearly labelled.
- [ ] Local references are not described as inspection receipts.

## 12. Production controls

A production system should use authority-owned data, server-side roles, secure referral integration, privacy review, retention rules, immutable audit history and a correction process. Any protected household submission must be separate from the public directory.

## 13. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Private home address in field | Reject |
| Tenant identity in field | Reject |
| Unsafe inspection instruction | Reject |
| Missing authority source | Unverified |
| Stale source date | Stale |
| Inspection status without source | Block |
| Duplicate broad-area issue | Warn; do not merge |
| No current notice | No inference about habitability |
| Temporary accommodation referral | No placement guarantee |
| Local status changed | No official inspection report created |

## 14. Production limitations

This prototype does not connect to housing inspections, tenancy records, building engineering systems, social housing allocation, temporary accommodation booking or repair dispatch. It does not certify habitability or safety. A production release requires a competent authority source owner, secure referral process, privacy review and backend access controls.
