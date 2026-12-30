# Telecom outage grievance and offline access navigator

## Purpose
Help residents prepare telecom outage complaints, understand operator grievance escalation and identify officially published offline alternatives when connectivity blocks emergency notices or welfare access.

## Privacy and safety
Do not enter phone passwords, OTPs, SIM PINs, account credentials, full subscriber numbers or identity documents. Do not rely on unverified public Wi-Fi claims or share sensitive data over an unknown network. Use an available emergency communication channel directly for immediate danger.

## Complaint ownership
The telecom service provider owns first-level service complaint registration and publishes its escalation process. An operator's Appellate Authority is the next route where applicable. TRAI provides regulatory and consumer guidance; it should not be presented as the direct resolution authority for every individual complaint. The Department of Telecommunications handles matters within its published jurisdiction. Confirm the current route from official provider and regulator pages.

## User workflow
1. Record approximate service area, affected service type and date / duration.
2. Do not include full subscriber numbers, passwords, OTPs or SIM credentials.
3. Check the operator's current outage or maintenance notice and last-updated time.
4. Register the complaint through the operator's official channel and keep its reference privately.
5. If unresolved, follow the provider's published Appellate Authority process.
6. Use regulatory or department guidance only where the issue falls within its scope.
7. Keep essential emergency information available offline from trusted official sources; do not rely on unknown networks.

## Source and freshness rules
Every outage notice should identify the operator or issuing authority, affected area, publication timestamp, source URL and last-checked date. A stale or missing notice is unknown, not proof that service is restored. The navigator does not query a live network feed.

## Testing and maintenance
Tests cover required report fields, source URL validation, catalogue registration and the unavailable-live-feed state. Production maintenance requires official provider source agreements, a named data steward, update cadence, correction history and monitoring for stale or unavailable notices.

## Limitations
This client-side tool does not measure network availability, query operator systems, locate public Wi-Fi, submit complaints, confirm restoration or store official case history. No live outage or alternate connectivity availability is claimed. Production use requires authenticated provider integrations, privacy and security review, accessibility testing and approved source data.

## Specialist telecom outage and offline-access workflow

The specialist tab records broad-area outage information, provider notices, source freshness and official offline alternatives. It does not test connectivity, query a subscriber account, submit a provider ticket or restore service.

### Privacy and credential boundary

Do not enter or export:
- subscriber/customer account numbers;
- SIM identifiers, IMEI or device serial numbers;
- phone numbers or personal email addresses;
- OTPs, passwords, PINs or recovery codes;
- identity numbers or private billing details.

A public outage report can be prepared using a district, locality, provider name as published and affected service category. A provider's protected account process must be used for subscriber-specific matters.

### Outage information states

- Community outage report: unverified until checked against an authority/provider source.
- Provider-confirmed notice: source-backed status, not a live test.
- Restored: only when a current provider/authority source states restoration.
- Withdrawn: the notice is no longer current.
- Stale: the source check is older than the configured review window.
- Unverified: no valid source or last-check date is recorded.

### Offline alternatives

An offline alternative may be displayed only when an authority or provider publishes it. The page must not invent a phone number, local office, public Wi-Fi location or emergency contact. If no official alternative is published, display “not published” and direct the user to the provider's official website or competent authority directory.

### Duplicate and correction handling

Duplicate candidates use district, locality, provider, affected service and outage start date. A match is a review prompt, not proof of the same outage. A provider may have multiple affected services or different restoration notices. Preserve the source chronology and avoid merging records automatically.

### Resident preparation steps

1. Select the district and broad locality.
2. Select the affected public service category.
3. Record the date the interruption was observed.
4. Check the provider or authority's current public notice.
5. Use an official offline alternative only if one is published.
6. Keep subscriber credentials out of the form.
7. Use the provider's own secure ticket process for account-specific matters.

### Maintainer checklist

- [ ] Provider name is copied from an official source.
- [ ] Service category is specific.
- [ ] Source URL is HTTPS and credential-free.
- [ ] Last-checked date is recorded.
- [ ] Restoration is not inferred from an old notice.
- [ ] Offline alternatives are official and current.
- [ ] No subscriber identifiers or credentials are collected.
- [ ] No phone number is invented.
- [ ] Withdrawn notices remain distinguishable.
- [ ] Local references are not described as provider tickets.

### Production limitations

The prototype does not integrate with telecom network monitoring, provider ticket APIs, subscriber systems, emergency alert systems or live coverage maps. It does not test a user's connection or guarantee restoration. Production use requires provider/authority source agreements, privacy review, secure authentication for account-specific support and source freshness monitoring.
