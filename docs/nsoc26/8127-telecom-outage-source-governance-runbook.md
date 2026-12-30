# Telecom outage and offline access governance runbook — issue #8127

## 1. Purpose

This runbook describes how public telecom and internet outage notices should be curated for the civic guide. It supports broad-area information, source freshness, provider notice review and official offline alternatives.

It is not a network monitoring system, subscriber support portal, provider ticketing integration, emergency broadcast system or live coverage map.

## 2. Public information model

A public outage record may contain:
- district and broad locality;
- provider name as published;
- affected service category;
- outage/notice date;
- authority/provider notice status;
- official offline alternative if published;
- official source URL;
- last human verification date.

It must not contain subscriber account identifiers, SIM/IMEI numbers, phone numbers, OTPs, passwords, billing details or personal identity information.

## 3. Privacy and credential controls

Never ask a user to enter:
- subscriber/customer account number;
- SIM serial, ICCID, IMEI or device identifier;
- phone number or private email;
- OTP, PIN, password or recovery code;
- bank or billing information;
- identity number or home address.

A public outage report does not need those details. If the user needs account-specific assistance, they should use the provider's secure official channel.

## 4. Source ownership

The source owner may be a telecom provider, district administration, public service authority or another competent body. The source should be the provider's or authority's official public notice page.

A forwarded message, social media post, crowd-sourced status page or user screenshot is not automatically an official source. An HTTPS URL is a technical requirement, not proof of source ownership.

## 5. Source verification steps

1. Open the notice from the provider or authority's official website.
2. Confirm the provider and affected service category.
3. Confirm the district/locality scope.
4. Record the source's publication/update date.
5. Check whether a later notice changes or withdraws the status.
6. Record the actual date a maintainer checked the source.
7. Confirm any offline alternative is explicitly published.
8. Mark a broken or inaccessible source as unavailable.
9. Mark old source dates stale.
10. Re-check after a resident reports a mismatch.

## 6. Outage status language

| State | Meaning | Do not imply |
|---|---|---|
| Community report | User observation | Provider has confirmed it |
| Provider-confirmed | Public provider source | Every subscriber is affected |
| Restored | Current provider/authority source states restoration | The user's device is working |
| Withdrawn | Notice is no longer current | The outage never occurred |
| Stale | Last check exceeds review window | Current network state |
| Unverified | Source/date missing | Provider has no outage |

The page does not run a speed test, ping a network, query cell coverage or verify a subscriber's connection.

## 7. Offline alternatives

An offline alternative may be shown only if the provider or competent authority publishes it. Do not invent:
- phone numbers;
- public Wi-Fi hotspots;
- walk-in office addresses;
- local emergency contacts;
- temporary service points;
- alternate providers or network access guarantees.

If no official alternative exists, say “not published” and link to the provider's official source page.

## 8. Duplicate and correction handling

Candidate duplicates are grouped by district, locality, provider, affected service and outage start date. A match is a review prompt. Different services or different restoration windows must not be merged automatically.

When a provider publishes a correction:
1. preserve the earlier notice reference;
2. add the new source;
3. record the update date;
4. mark the prior notice as superseded or withdrawn;
5. explain the change neutrally;
6. retain the source chronology.

## 9. Resident preparation workflow

1. Select district and broad locality.
2. Choose the affected service category.
3. Record the date the issue was observed.
4. Check the provider/authority notice.
5. Review an official offline alternative if one is published.
6. Do not enter subscriber credentials in the public form.
7. Use the provider's secure process for an account-specific ticket.
8. Keep the official provider ticket privately for follow-up.

The local reference created by this tool is not a provider ticket or network incident ID.

## 10. Accessibility and low-bandwidth requirements

The page should not depend on live maps, GPS, polling or heavy media. It should provide visible labels, keyboard focus, readable status text, clear errors and a mobile-friendly layout. Users should still be able to read the privacy boundary when the network is unavailable.

## 11. Maintainer checklist

- [ ] Provider name comes from an official source.
- [ ] District/locality scope is clear.
- [ ] Affected service category is specific.
- [ ] Source URL is HTTPS and credential-free.
- [ ] Last-check date is recorded.
- [ ] Stale and withdrawn notices are labelled.
- [ ] Offline alternatives are official and current.
- [ ] No subscriber or device identifiers are collected.
- [ ] No unverified phone number is displayed.
- [ ] Local references are not described as provider tickets.

## 12. Incident and correction handling

If subscriber credentials or personal information are accidentally added to a public record, remove the content from public display, notify the data owner, review related records and follow the organisation's incident response procedure.

## 13. Future backend controls

A production system should use approved provider/authority source agreements, role-based editing, immutable notice history, source monitoring, retention rules, privacy review and secure authentication for any account-specific ticketing integration.

## 14. Acceptance test matrix

| Scenario | Expected result |
|---|---|
| Phone/subscriber ID/IMEI in a field | Reject |
| OTP/password in a field | Reject |
| Insecure or credential-bearing URL | Reject |
| Missing source | Unverified |
| Stale source | Stale |
| Withdrawn notice | Not current |
| Restoration without source | Block transition |
| Duplicate report | Warn; do not merge |
| No offline alternative | Say not published |
| Empty register | No inference about network availability |

## 15. Production limitations

The prototype does not connect to provider APIs, subscriber databases, network operations centres, coverage maps, device diagnostics or emergency alert services. It does not test a connection, submit a ticket or guarantee restoration.
