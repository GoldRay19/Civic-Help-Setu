# LPG supply disruption and emergency complaint routing guide

## Purpose
Help residents distinguish routine LPG booking or delivery problems from suspected leaks or immediate danger, verify distributor information and follow official consumer complaint escalation.

## Safety boundary
If a gas leak is suspected, move away to a safe location, avoid flames and do not operate electrical switches near the suspected leak; contact the authorised LPG emergency service or emergency responders from a safe location. Do not attempt repairs. Never enter OTPs, passwords, consumer IDs or payment credentials in this workspace.

## Separate emergency and routine pathways
- Suspected leak / immediate danger: move to safety and contact the authorised emergency response route directly. Do not wait for a routine booking complaint.
- Routine booking or delivery: use the oil marketing company's official consumer portal or distributor grievance channel.
- Distributor identity / mapping: verify through the provider's official distributor directory.
- Unresolved routine complaint: follow the provider's published escalation sequence.

## Authority ownership
The authorised distributor and oil marketing company own routine consumer service and complaint handling. The Ministry of Petroleum and Natural Gas publishes national policy and public information. Immediate safety response must use the provider's published emergency route or the appropriate emergency responders; this tool does not dispatch help.

## User workflow
1. Classify the issue as routine booking / delivery or immediate safety concern.
2. For a suspected leak, move to a safe location and contact the authorised emergency route directly.
3. For routine matters, record only an approximate locality and non-sensitive issue description.
4. Verify distributor information on the provider's official website.
5. Register a routine complaint and retain its acknowledgement privately.
6. Follow the provider's published escalation route if unresolved.

## Privacy and source freshness
Do not enter consumer IDs, full home addresses, phone numbers, OTPs, passwords, payment details or PINs. Every public notice should identify the issuing provider, coverage area, source URL and last-checked date. A stale or missing notice is unknown, not proof of current supply.

## Testing and maintenance
Tests cover required fields, HTTPS source checks, catalogue registration and unavailable-live-feed behaviour. Production use requires provider source agreements, a named data steward, review cadence, correction history, authenticated roles and a secure process for emergency contact information.

## Limitations
This client-side prototype does not track cylinder stock, verify a specific distributor, book deliveries, submit complaints, repair equipment or dispatch emergency response. No live supply availability or delivery time is claimed. Production use requires secure provider integrations, privacy review, accessibility testing and approved source data.

## Specialist LPG supply disruption and complaint routing workflow

The specialist tab records public LPG service notices, broad distributor-area disruptions and official consumer complaint routing information. It does not access a consumer account, book a cylinder or dispatch a delivery.

### Privacy boundary

Do not collect:
- LPG consumer or connection numbers;
- booking/reference IDs;
- phone numbers, OTPs, passwords or PINs;
- payment or bank information;
- private home addresses;
- driver or distributor staff personal contacts.

A public service notice can be described without a consumer account. Account-specific booking issues belong in the provider's secure official process.

### Safety boundary

Do not provide cylinder, regulator, valve, hose, leak-testing or repair instructions. Do not tell a user to move or disconnect a leaking cylinder. For a suspected gas leak, leave the area and follow the official emergency guidance from the competent provider/authority; do not rely on this form as an emergency response service.

### Complaint routing

The route may involve a distributor, oil marketing company, consumer grievance channel or district authority. The exact route depends on the provider and issue. Use only official provider/authority source links; do not invent a phone number or promise delivery.

### Service status and freshness

- Booking delay reported: not necessarily provider-confirmed.
- Supply interrupted: requires an authority/provider source for a public status.
- Service restored: requires a current source.
- Withdrawn: prior notice no longer current.
- Stale/unverified: source or last-check date is missing or old.

### Maintainer checklist

- [ ] Provider and broad distributor area are clear.
- [ ] Source is official and HTTPS.
- [ ] No consumer number or booking ID is collected.
- [ ] No payment or contact credentials are collected.
- [ ] No unsafe gas handling advice is given.
- [ ] Stale and withdrawn notices are labelled.
- [ ] Local reference is not a booking number.
- [ ] No cylinder is described as booked or delivered without official evidence.

### Production limitations

The prototype does not connect to LPG booking systems, distributor CRM, delivery tracking, consumer accounts or emergency dispatch. It does not create a booking, process a complaint or confirm a delivery. Production use requires provider source ownership, secure authentication for account-specific support, privacy review and a correction process.
