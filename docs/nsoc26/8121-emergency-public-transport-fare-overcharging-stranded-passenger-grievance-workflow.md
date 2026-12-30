# Emergency transport fare and stranded passenger grievance workflow

## Purpose
Prepare a jurisdiction-aware passenger grievance about emergency fare irregularities, cancelled journeys, inaccessible replacement transport or refund delays, using published operator notices and official escalation routes.

## Safety and privacy
Do not enter payment card numbers, UPI PINs, OTPs, passwords, ticket barcodes, full booking references or identity documents. This tool does not calculate current fares or guarantee a refund. If stranded in immediate danger, seek help from the transport operator or appropriate emergency authority directly.

## Authority ownership
The transport operator owns first-level ticket, fare, cancellation and refund complaints. State / UT transport departments may issue bus fares and oversee public services. Rail and metro operators publish their own passenger grievance and refund processes. Regulatory or consumer authorities apply only within their stated jurisdiction. Confirm the current escalation sequence from the operator's official website.

## User workflow
1. Record route, transport mode, operator (if known), journey date and issue category.
2. Check the official fare or disruption notice for the route and date.
3. Keep ticket and payment evidence privately; redact barcodes and credentials before sharing.
4. Register the issue through the operator's published complaint channel.
5. Retain the official acknowledgement and follow the published appeal route if unresolved.
6. Use consumer or regulatory channels only where the matter falls within their current scope.

## Source and freshness rules
Every fare or disruption notice should identify the issuing operator / authority, route, publication date, source URL and last-checked date. A stale or missing notice is unknown, not proof of a fare, refund entitlement or current service. Do not infer a fare from a different route or service class.

## Testing and maintenance
Tests cover required fields, safe source URL validation, catalogue registration and unavailable-live-feed behaviour. Production use requires official operator source agreements, a named source steward, review cadence, correction history and monitoring for stale notices.

## Limitations
This client-side prototype does not calculate fares, authenticate tickets, determine refund entitlement, submit complaints, contact operators or maintain official case history. No live fare, replacement transport or refund timeline is claimed. Production use requires secure operator integrations, privacy review, accessibility testing and approved source data.

## Specialist fare comparison and grievance workflow

The specialist tab compares a cited published fare with a passenger-reported amount and prepares an enquiry for the competent transport authority. It does not decide that an overcharge occurred, validate a ticket, calculate compensation or process a refund.

### Fare comparison rules

- Both amounts must be numeric and non-negative to be compared.
- A higher reported charge is labelled a **potential fare difference**.
- A lower or equal charge is not treated as proof that the fare was correct; ticket conditions and service categories may differ.
- Missing published fare data is marked not comparable.
- The currency code is explicit and must use a three-letter format.
- A comparison is not a legal or regulatory finding.

### Privacy and passenger protection

Do not collect passenger names, phone numbers, ticket/booking IDs, card details, UPI IDs, bank account numbers, OTPs, passwords or identity documents. A public grievance note can use a route, operator, journey date and fare amounts without identifying the passenger.

If the authority's formal process requires a ticket or transaction reference, the passenger should submit it only through the authority's secure official channel.

### Source verification

The published fare must be linked to an official operator/authority notice. Record the date it was last checked and confirm that the notice applies to the route, service class and journey date. A forwarded fare image or crowd-sourced post is not enough to establish the official fare.

### Stranded passenger support

The page may help prepare a grievance about a published service disruption, but it must not invent an alternate bus/rail service, contact number, refund promise or emergency route. Only official public information should be shown.

### Resident preparation steps

1. Select district, operator and route.
2. Record the journey date.
3. Enter the published fare only when an official source is available.
4. Enter the passenger-reported charged amount.
5. Review the potential difference label.
6. Check the operator/authority grievance process.
7. Keep ticket and payment evidence private and use the official secure channel.
8. Retain the official acknowledgement privately.

### Maintainer checklist

- [ ] Route and operator are correctly identified.
- [ ] Published fare source is official and current.
- [ ] Journey date is valid.
- [ ] Fare amounts are numeric and non-negative.
- [ ] Currency code is explicit.
- [ ] No passenger or payment identifiers are collected.
- [ ] Potential difference is not called a legal overcharge.
- [ ] Refund status requires an authority/operator source.
- [ ] Local references are not described as refund receipts.

### Production limitations

The prototype does not connect to ticketing, payment, transport operator or fare enforcement systems. It does not validate tickets, calculate statutory penalties, adjudicate overcharging, refund money or dispatch stranded-passenger assistance. Production use requires an official fare source, secure grievance integration, privacy review and an auditable correction process.
