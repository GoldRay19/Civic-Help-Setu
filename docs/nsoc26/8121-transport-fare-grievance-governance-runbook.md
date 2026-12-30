# Public transport fare grievance governance runbook — issue #8121

## 1. Purpose

This runbook defines how published fare information and passenger-reported amounts should be compared before a public grievance note is prepared. It supports a neutral comparison and source review. It is not a fare adjudication, ticket validator, refund service or legal decision.

## 2. Fare data requirements

A comparison should record:
- district or broad service area;
- operator and route;
- journey date;
- published fare amount, if available;
- passenger-reported amount charged;
- currency code;
- official fare source title and URL;
- last-check date;
- local grievance status.

A fare amount must be numeric and non-negative. If the published fare or charged amount is missing, the record is not comparable.

## 3. Comparison interpretation

| Result | Meaning | Public wording |
|---|---|---|
| Potential difference | Reported amount exceeds cited published amount | Needs authority review |
| Same as published | Amounts match | Confirm route, class and ticket conditions |
| Below published | Reported amount is lower | Confirm applicable concession/conditions |
| Not comparable | One or both amounts missing/invalid | More official information required |

A numeric difference is not proof of unlawful overcharging. Fare may vary by route, class, distance, concession, booking channel, tax or service category. Only the competent authority can determine whether a charge violated applicable rules.

## 4. Source ownership

The source may be an official transport operator, transport department, notified fare authority or public notice. A forwarded image, social post, private blog or unverified screenshot is not enough to establish the official fare.

The maintainer should confirm:
1. the operator;
2. the route/service category;
3. the applicable fare class;
4. the notice publication date;
5. whether a later fare revision supersedes it;
6. the canonical source URL;
7. the last human check date.

HTTPS is a technical link check, not proof of official source ownership.

## 5. Passenger privacy

Do not collect:
- passenger names or phone numbers;
- ticket/booking IDs;
- payment card or UPI details;
- bank account/IFSC details;
- OTPs, passwords or identity documents;
- personal addresses or travel companions' details.

A public comparison can use a route, operator, journey date and amounts. If a formal authority complaint needs a ticket or transaction reference, submit it only through the authority's secure official channel.

## 6. Grievance process

1. Check the published fare from the operator/authority.
2. Confirm that it applies to the route and journey date.
3. Record the passenger-reported amount without personal identifiers.
4. Review the potential difference.
5. Identify the competent operator/authority grievance route.
6. Prepare a neutral note with source links.
7. Submit independently through the official channel.
8. Retain any acknowledgement privately.

The local reference is not a ticket number, refund request number or receipt.

## 7. Stranded passenger boundary

The page may help a resident prepare an enquiry about a public service disruption. It must not invent a replacement route, alternative transport service, contact number, refund promise or emergency instruction. Use only current public information from the competent operator or authority.

## 8. Duplicate and correction handling

Candidate duplicates are grouped by district, operator, route and journey date. A match is only a review prompt. Different ticket classes, service categories or journey legs must not be merged automatically.

When a fare notice changes:
- preserve the old source;
- add the new notice;
- record its publication date;
- mark the old notice superseded or withdrawn;
- update the last-check date;
- explain the change neutrally.

## 9. Accessibility and low-bandwidth requirements

The comparison should work without ticket upload, payment integration, live maps or background polling. Provide visible labels, validation errors, keyboard focus, readable status and mobile layout. Do not require a passenger to upload a receipt into the public guide.

## 10. Maintainer checklist

- [ ] Operator and route are correctly identified.
- [ ] Fare source is official and applies to journey date.
- [ ] Fare amounts are non-negative numbers.
- [ ] Currency code is explicit.
- [ ] Potential difference is not labelled a legal overcharge.
- [ ] No passenger or payment identifiers are collected.
- [ ] Refund confirmation requires an official source.
- [ ] Stale/withdrawn notices are visible.
- [ ] No unverified alternative route or contact is invented.
- [ ] Local references are not called official receipts.

## 11. Production controls

A production implementation should use approved operator fare sources, server-side validation, role-based updates, immutable fare-notice history, secure grievance integration, privacy review and a correction process. Any ticket-specific complaint should be separate from the public directory.

## 12. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Negative fare | Reject |
| Non-numeric fare | Reject |
| Missing amount | Not comparable |
| Charged amount higher | Potential difference only |
| Passenger/ticket identifier | Reject |
| Missing source | Unverified |
| Stale fare source | Stale |
| Refund confirmation without source | Block |
| Duplicate route/journey | Warn; do not merge |
| Local status changed | No refund processed |

## 13. Production limitations

This prototype does not connect to ticketing, payment, operator accounting, fare enforcement or refund systems. It does not validate tickets, determine legal overcharging, calculate statutory compensation or process refunds.
