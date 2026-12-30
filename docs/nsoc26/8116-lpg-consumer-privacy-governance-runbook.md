# LPG supply interruption and consumer complaint routing governance runbook — issue #8116

## 1. Purpose

This runbook defines how public LPG supply notices and complaint routing information should be curated. It supports public distributor-area notices, provider source review, stale status handling and safe grievance preparation.

It is not a consumer booking system, delivery tracker, payment portal, cylinder repair guide or emergency dispatch service.

## 2. Public information model

A public record may include:
- district and broad distributor/service area;
- provider name as publicly listed;
- broad issue category;
- notice publication/observation date;
- authority or provider source;
- last human verification date;
- local review status.

It must not contain consumer numbers, booking IDs, phone numbers, OTPs, payment credentials, private home addresses or staff personal contacts.

## 3. Consumer privacy

Never request:
- LPG consumer/connection number;
- booking or delivery reference;
- phone number or private email;
- OTP, password or PIN;
- bank/UPI/card details;
- home address or identity documents.

Account-specific issues belong in the provider's secure official channel. The public guide should link to that process rather than copy personal details into a local note.

## 4. Gas safety boundary

The page must not provide cylinder, regulator, hose, valve, leak-testing, repair, transfer or storage instructions. Do not advise a user to move, disconnect, repair or test a cylinder.

If a suspected gas leak or immediate danger exists, leave the area and follow the current official emergency guidance from the competent provider/authority. This website is not an emergency response channel.

## 5. Source ownership and jurisdiction

The responsible body may be the LPG distributor, oil marketing company, consumer grievance channel or district authority. The correct route depends on the provider and issue.

Confirm the source publisher, broad service area, provider, notice date, official URL and last-check date. A forwarded message or informal social media post is not an authoritative service status.

## 6. Source verification procedure

1. Open the notice on the provider/authority's official website.
2. Confirm the provider and district/service area.
3. Confirm the notice date and issue category.
4. Check for later corrections or withdrawals.
5. Record the canonical source URL.
6. Record the date a maintainer actually checked the source.
7. Mark missing/broken sources unverified.
8. Mark old source dates stale.
9. Do not infer delivery status from a booking delay report.
10. Preserve the source chronology when a notice changes.

HTTPS is a link format check, not proof of source ownership.

## 7. Status meanings

| State | Meaning | Boundary |
|---|---|---|
| Booking delay reported | A public report exists | Not provider-confirmed |
| Provider review | Provider/source is being checked | Not a delivery promise |
| Supply interrupted | Authority/provider source reports disruption | No stock claim |
| Service restored | Current source reports restoration | Not a booking confirmation |
| Withdrawn | Prior notice no longer current | Do not rely on old notice |
| Stale/unverified | Source/date missing or old | Confirm directly |

A local status does not book, deliver or dispatch a cylinder.

## 8. Complaint preparation

1. Select district and broad service area.
2. Select provider and issue category.
3. Check the provider/authority's current notice.
4. Prepare a neutral public-service summary.
5. Use the official complaint route for account-specific matters.
6. Keep booking references and personal details in the provider's secure process.
7. Retain any official acknowledgement privately.

The local reference is not a booking number or complaint receipt.

## 9. Duplicate and correction handling

Candidate duplicates are grouped by district, service area, provider, issue type and notice date. A match is a review prompt only. Different distributor areas or notice windows must not be merged automatically.

When a provider corrects a notice:
- preserve the old source reference;
- add the new notice;
- record the new publication date;
- mark the old notice superseded or withdrawn;
- update the last-check date;
- preserve correction history.

## 10. Accessibility and low-bandwidth requirements

The page should not depend on live delivery polling, maps, GPS or mandatory uploads. Provide visible labels, field errors, keyboard focus, clear status text and mobile layout. An empty register must not imply that a cylinder is available or unavailable.

## 11. Maintainer checklist

- [ ] Provider and broad distributor area are clear.
- [ ] Source is official and HTTPS.
- [ ] No consumer/booking identifiers are collected.
- [ ] No payment or credential details are collected.
- [ ] No private home address or staff contact is exposed.
- [ ] No unsafe gas handling advice is present.
- [ ] Stale and withdrawn notices are labelled.
- [ ] Delivery/restoration is supported by an official source.
- [ ] Local references are not called booking numbers.
- [ ] No cylinder is booked or dispatched by the tool.

## 12. Future backend controls

A production system should use provider-approved source links, role-based editing, immutable notice history, source freshness monitoring, privacy review, secure authentication for account-specific support and a correction process.

## 13. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Consumer number or booking ID | Reject |
| OTP/password/payment detail | Reject |
| Unsafe cylinder repair instruction | Reject |
| Missing source | Unverified |
| Stale source | Stale |
| Withdrawn notice | Not current |
| Duplicate notice | Warn; do not merge |
| Service restored without source | Block |
| Local status changed | No booking or delivery |
| Empty register | No inference about availability |

## 14. Production limitations

The prototype does not connect to LPG booking, distributor CRM, delivery tracking, payment or emergency dispatch systems. It does not create bookings, process complaints or confirm delivery. Production use requires provider source ownership, privacy review and secure account-specific support integration.

## 15. Reviewer sign-off

Before a public notice is treated as current, confirm the provider, broad service area, source publisher, notice date and last-check date. If any detail is missing, keep the record unverified. Do not infer a booking, delivery or emergency response from a local preparation status.
