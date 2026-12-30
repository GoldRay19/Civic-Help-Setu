# Roadwork and excavation hazard source governance runbook — issue #8139

## Purpose

This runbook defines how public roadwork and excavation notices should be reviewed before being displayed in a civic guide. It focuses on source ownership, jurisdiction, freshness, safe resident reporting and privacy. It is not an engineering inspection standard or emergency dispatch procedure.

## Responsibility matrix

| Asset or work | Possible responsible body | What must be confirmed |
|---|---|---|
| Municipal street or footpath | Urban local body / municipality | Ward, road register and published work notice |
| State road | State public works department or notified road agency | Road classification, division and work-order scope |
| National highway | Notified highway authority or concessionaire | Exact highway segment and official notice |
| Water/sewer excavation | Relevant utility plus road-owning agency | Work permit issuer and surface restoration responsibility |
| Electricity/telecom excavation | Relevant utility plus road owner | Utility permit and public complaint route |
| Development authority road | Development authority | Asset register and current grievance route |

The visible contractor is not automatically the competent authority. The road owner, permit issuer and reinstatement authority may be different organisations.

## Source verification checklist

1. Confirm the publisher is an official public authority.
2. Confirm the notice applies to the exact broad road segment.
3. Record the official notice/work-order reference as published.
4. Check the notice publication date and last-updated date.
5. Look for later suspension, reopening or withdrawal notices.
6. Record the date a maintainer actually checked the source.
7. Set a review date according to the source's update cadence.
8. Keep the source URL and jurisdiction together.
9. Do not infer worksite status from community posts.
10. Mark a broken or unavailable source as unavailable.

## Resident safety boundary

Residents must not be asked to:
- enter a trench, excavation or worksite;
- touch, move or test barricades or equipment;
- stand in traffic to take a photograph;
- inspect a manhole, utility pit or unstable surface;
- measure an excavation or assess its structural condition;
- approach a hazard to identify a contractor;
- attempt a temporary repair or warning barrier.

The report should describe only what can be observed from a safe public place. For an immediate threat to life, move away and use the locally applicable emergency channel directly.

## Notice status meanings

- **Active:** an authority source reports work as active. This is not a safety finding.
- **Suspended:** an authority source reports work as suspended. The hazard may remain.
- **Reopened:** an authority source reports reopening. Confirm the exact road segment and current instructions.
- **Withdrawn:** the notice is withdrawn and must not be described as current.
- **Unknown:** the source does not establish a current state.
- **Stale:** the last-checked date exceeds the review window.
- **Unverified:** the URL, source owner or verification date is missing/invalid.

## Privacy rules

Do not collect reporter names, phone numbers, home addresses, vehicle plates, Aadhaar numbers, bank details or account credentials. Optional evidence must never be required if obtaining it would create risk. If an authority's own channel requests evidence, redact faces, vehicle plates, private addresses and unrelated personal information before sharing.

## Duplicate review

Candidate duplicates are grouped by broad road segment, work type and observation date. A match is a warning, not an automatic merge. Two observations may refer to separate points on the same road. A human reviewer should compare public work-order references and exact segment coverage before linking reports.

## Correction and withdrawal procedure

When an authority changes a notice:
1. retain the old record and source reference;
2. create or link the new notice;
3. record the source update and last-check date;
4. mark the old notice as superseded or withdrawn;
5. explain the change in neutral language;
6. avoid describing the road as safe unless the authority explicitly publishes such a determination;
7. keep any restricted reporter details outside the public directory.

## Accessibility and low-bandwidth requirements

The page should remain usable without maps, live GPS, large media, background polling or mandatory uploads. Forms need visible labels, clear errors, keyboard focus, status text and a responsive layout. Colour must not be the only way to communicate stale, withdrawn or unverified status.

## Maintainer quality gate

- [ ] The authority and road/utility owner are identified.
- [ ] The official notice covers the stated segment.
- [ ] The source is HTTPS and contains no embedded credentials.
- [ ] The last-checked date is accurate.
- [ ] The notice is not withdrawn or superseded.
- [ ] The worksite status is not inferred from a community post.
- [ ] No resident identity or private contact details are public.
- [ ] No unsafe evidence collection is requested.
- [ ] A reopening notice is not presented as a safety assessment.
- [ ] The correction and review owner are documented.

## Production requirements

A production system would need an approved road-asset data owner, authoritative GIS or work-order feed, authenticated maintainer roles, server-side audit history, privacy controls, a correction channel and a security review. This PR does not implement those backend integrations and must not imply that reports are submitted or emergency crews are dispatched.
