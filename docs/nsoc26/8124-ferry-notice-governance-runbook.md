# Ferry and river-crossing notice governance runbook — issue #8124

## 1. Purpose

This runbook defines how public ferry and river-crossing suspension notices should be curated. It covers source ownership, route identity, suspension/reopening chronology, stale notice handling and safe resident messaging.

It is not a vessel tracking system, navigation service, rescue dispatch system, ticketing portal or safety certification.

## 2. Route information model

A public notice record may include:
- district and broad river area;
- public route name;
- operator as named by the authority;
- public crossing/landing point;
- notice type and publication date;
- official source URL;
- last human verification date;
- local review status.

Do not include crew personal phone numbers, private operator contacts, security arrangements or non-public landing details.

## 3. Source owner and jurisdiction

The responsible body may be a district administration, ferry authority, State transport department, inland water transport department, local body or another notified operator. Confirm which body has jurisdiction over the route and landing point.

An operator name in a forwarded message is not proof that a ferry is operating. A social media post or crowd-sourced map is not a substitute for an official notice.

## 4. Notice verification procedure

1. Locate the notice on the authority/operator's official website.
2. Confirm the exact route and crossing point.
3. Confirm the notice publication date.
4. Check for a later suspension, reopening or withdrawal notice.
5. Record the source URL and last human check date.
6. Set a short review window for fast-changing notices.
7. Mark missing or inaccessible sources unverified.
8. Mark old source dates stale.
9. Do not infer service status from an old timetable.
10. Preserve the original notice when a correction is issued.

HTTPS validation is a format check; it does not prove source authority.

## 5. Suspension and reopening states

| State | Meaning | Public language |
|---|---|---|
| Suspended | Authority notice states the crossing is suspended | Do not attempt this crossing; check current official instructions |
| Reopened | Authority notice states reopening | Verify the exact route and date; no safety guarantee |
| Withdrawn | Previous notice is withdrawn | Do not rely on the old notice |
| Unverified | Source or last-check date missing | Confirm directly with authority |
| Stale | Last check exceeds review window | Re-check before relying |
| Date recorded | Source and check date exist | Not a live navigability assessment |

A reopening notice does not establish water level, weather, vessel availability, landing safety or current navigability.

## 6. Safe resident guidance

Do not recommend:
- unofficial boats or private operators;
- unmarked landing points;
- swimming or wading across a river;
- crossing on a damaged or unverified structure;
- a route not named in an official notice;
- bypassing barriers or operator instructions.

Residents should follow current instructions from the competent authority and use only officially published alternatives.

## 7. Duplicate and correction handling

Candidate duplicates are grouped by district, route, crossing point and notice date. A match is a review prompt only. A route may have multiple segments, landing points or operators; do not merge records automatically.

When an authority changes a notice:
1. preserve the earlier source reference;
2. add the new notice and publication date;
3. mark the previous notice superseded or withdrawn;
4. update the last-check date;
5. retain the correction chronology;
6. avoid implying that the route is safe or navigable.

## 8. Privacy

Do not publish crew personal contacts, operator private numbers, identity details or personal information. Public service notices should link to the authority's official contact page rather than copy unverified phone numbers.

## 9. Accessibility and low-bandwidth behaviour

The page should not depend on vessel GPS, live maps, continuous polling or mandatory media. It should display clear text status, visible form labels, field errors, keyboard focus and mobile layout. An empty directory must not be described as proof that no ferry exists.

## 10. Maintainer checklist

- [ ] Route and crossing point are confirmed.
- [ ] Operator is named by the authority.
- [ ] Source URL is official and HTTPS.
- [ ] Publication and last-check dates are recorded.
- [ ] Suspension/reopening chronology is preserved.
- [ ] Withdrawn notices are not current.
- [ ] Stale notices are clearly labelled.
- [ ] No unofficial crossing is recommended.
- [ ] No crew personal contact is exposed.
- [ ] Local reference is not a ticket or clearance.

## 11. Incident and correction handling

If a notice is found to be inaccurate, publish the correction with a source and date, preserve the previous version and notify the data owner. If a public record exposes private crew information, remove it from public display and follow the organisation's privacy incident process.

## 12. Future backend controls

A production system should use an authority-owned route register, authenticated maintainer roles, immutable notice history, source freshness monitoring, correction controls, privacy review and a clear incident escalation route.

## 13. Acceptance test matrix

| Scenario | Expected behaviour |
|---|---|
| Suspension notice | Display suspended state |
| Reopening notice | Require current source; no safety guarantee |
| Missing source | Unverified |
| Stale source | Stale |
| Withdrawn notice | Not current |
| Unofficial crossing suggestion | Reject |
| Private crew contact | Reject |
| Duplicate route notice | Warn; do not merge |
| No records | No inference about ferry availability |
| Local status changed | No ticket or crossing clearance created |

## 14. Production limitations

The prototype does not integrate with ferry dispatch, vessel GPS, weather, river gauges, ticketing, emergency rescue or navigation systems. It does not confirm navigability, vessel availability or safety. Production release requires an approved route data owner, source refresh process and correction workflow.

## 15. Reviewer sign-off

Before a route record is presented as current, confirm the exact route, crossing point, authority source and last-check date. If the notice is stale or the route cannot be confirmed, keep the item unverified. Never interpret a reopening notice as a navigation or safety clearance.
