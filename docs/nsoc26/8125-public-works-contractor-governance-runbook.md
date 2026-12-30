# Public works repair and contractor notice governance runbook — issue #8125

## 1. Purpose

This runbook defines how public works notices and resident observations should be reviewed before they appear in a civic guide. It distinguishes an observed public asset issue from an official finding about contractor performance.

This guide is not a procurement investigation, contractor rating system, engineering inspection, repair order or emergency dispatch tool.

## 2. Asset ownership and authority

Public assets may be owned or maintained by:
- urban local bodies and municipalities;
- State public works departments;
- development authorities;
- highway authorities;
- water, sewer, electricity or telecom utilities;
- other notified public agencies.

The contractor performing work is not automatically the grievance authority. The road/asset owner, work-order issuer, permit issuer and repair authority may be different bodies.

## 3. Evidence categories

| Category | Meaning | Public treatment |
|---|---|---|
| Resident observation | What a person reports seeing from a safe public place | Keep as unverified observation |
| Public work notice | Authority-published project/work-order notice | Link to source and date |
| Authority review | Competent office is checking the issue | Do not imply a finding |
| Contractor-notified | Authority source states that a contractor was notified | Quote the source neutrally |
| Repair scheduled | Authority source states a repair schedule | Not a repair order from this site |
| Repair confirmed | Current authority source confirms completion | Show source and date |
| Withdrawn | Previous notice is withdrawn | Do not present as current |

A resident observation must never be converted automatically into a contractor-failure finding.

## 4. Source verification

1. Identify the public asset and broad area.
2. Confirm the asset owner from an official source.
3. Locate the public work notice or work-order reference.
4. Confirm the notice covers the stated area and asset type.
5. Record the source URL and publication date.
6. Record the date of the human source check.
7. Check for corrections, suspension or withdrawal.
8. Mark missing or inaccessible sources unverified.
9. Re-check stale records before describing them as current.

An HTTPS URL is necessary for a source link but does not prove that the publisher is authoritative.

## 5. Contractor allegation boundary

The platform must not label a contractor negligent, failed, fraudulent or in breach based only on a resident report. Such a conclusion requires a competent authority's published finding or formal process.

Use neutral language:
- “A resident has reported a repair delay.”
- “The public work notice was last checked on the date shown.”
- “The authority source does not publish a completion update.”
- “The responsible asset owner needs to be confirmed.”

Avoid:
- “The contractor has failed.”
- “The contractor is corrupt.”
- “The contractor is refusing work.”
- “The repair is complete” without a current source.
- “The authority has ordered repair” without an official notice.

## 6. Safety and evidence collection

Residents must not be asked to:
- enter a drain, manhole or confined space;
- climb a bridge or unstable structure;
- touch live wires or electrical equipment;
- move barriers or operate machinery;
- repair a road, drain or utility asset;
- stand in traffic to photograph a hazard.

Only describe what is visible from a safe public place. Evidence is optional and should be shared only through the authority's official process, with unrelated personal details redacted.

## 7. Privacy rules

Do not collect contractor or worker personal phone numbers, private email addresses, home addresses, identity numbers, bank details or personal allegations. A public work-order reference may be included only when it is published by the authority.

## 8. Duplicate and correction handling

Candidate duplicates are grouped by district, broad area, asset type and observation date. A match is a review prompt, not proof that two reports refer to the same asset or work order.

When a new authority notice supersedes an older one:
1. preserve the earlier source reference;
2. add the new notice;
3. record the new publication/last-check date;
4. mark the prior notice superseded or withdrawn;
5. document the correction reason;
6. keep the chronology visible.

## 9. Status and review model

A local status is a preparation state. It is not a government case status. The system should distinguish draft, observation-recorded, authority-review, contractor-notified, repair-scheduled, repair-confirmed, withdrawn and unverified.

Only an authority source can support repair-confirmed. The page does not issue an order, notify a contractor or dispatch a repair crew.

## 10. Accessibility and low-bandwidth requirements

The workflow should work without live maps, GPS polling or mandatory uploads. It should provide visible labels, field errors, keyboard focus, plain-language status and a mobile layout. Empty data must not be interpreted as proof that no public works are underway.

## 11. Maintainer checklist

- [ ] Asset type and broad area are clear.
- [ ] Asset owner is confirmed from an official source.
- [ ] Work-order reference is public and accurate.
- [ ] Resident observation is separate from authority finding.
- [ ] No contractor personal contacts are exposed.
- [ ] No unsafe repair instructions are present.
- [ ] Source URL and last-check date are recorded.
- [ ] Stale and withdrawn records are labelled.
- [ ] Repair completion is supported by an authority source.
- [ ] Corrections and superseded notices are preserved.

## 12. Production controls

A production deployment requires an asset-owner source agreement, work-order integration, server-side authorisation, immutable audit history, privacy controls, correction workflow and an incident response process. Client-side status changes are not access control.

## 13. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Resident observation only | Do not label contractor failure |
| Authority-confirmed finding without source | Reject |
| Unsafe repair instruction | Reject |
| Private contractor contact | Reject |
| Missing source | Unverified |
| Stale source | Stale |
| Repair completion without source | Block transition |
| Duplicate report | Warn; do not merge |
| Withdrawn notice | Not current |
| Local status changed | No repair order created |

## 14. Production limitations

This prototype does not connect to procurement portals, contractor registries, work-order systems, asset GIS, repair dispatch or payment records. It does not adjudicate performance, issue a repair order or verify completion. A production release requires approved authority data, role-based backend controls, privacy review and a source correction process.

## 15. Reviewer sign-off

Before a record is presented as an authority-confirmed finding, verify the work-order source, asset owner, jurisdiction, notice date and current status. If any evidence is missing, keep the record as a resident observation or mark it unverified. Never convert an unresolved allegation into a public contractor-performance conclusion.
