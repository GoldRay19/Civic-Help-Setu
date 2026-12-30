# Fuel supply interruption and essential-service information hub

## Purpose
Provide source-backed public information about official fuel supply interruption notices, affected service areas, authorised outlet updates and department grievance routes without inventing live availability.

## Safety boundary
Do not store fuel, approach restricted depots, queue in unsafe locations or rely on forwarded stock rumours. Do not publish sensitive depot inventory, security or delivery details. This hub does not show live fuel availability or determine who receives priority supply.

## Authority ownership
Routine consumer service and immediate safety response are different pathways. Confirm the authorised provider and distributor from official sources. Use the published emergency service directly for immediate danger; do not wait for a routine complaint acknowledgement. The Ministry's public grievance route should only be used for matters within its stated jurisdiction.

## User workflow
1. Classify the concern as routine service, supply information or immediate safety risk.
2. Record only an approximate locality and non-sensitive issue details.
3. Check the authorised provider's current public notice and distributor directory.
4. For routine issues, use the provider's first-level complaint channel and then its published escalation process.
5. For immediate danger, move to safety and contact the authorised emergency response route directly.
6. Keep consumer identifiers and acknowledgements private; this page does not create an official complaint.

## Source and freshness rules
Each public notice should include issuer, coverage area, source URL, publication date and last-checked date. A missing or stale notice must be labelled unknown. Do not infer live supply or delivery availability from an old notice.

## Privacy
Do not enter consumer IDs, full home addresses, phone numbers, OTPs, passwords, payment details or PINs. Never share credentials with unsolicited callers or intermediaries.

## Testing and maintenance
Tests cover required fields, source URL validation, catalogue registration and the no-live-feed state. Production use requires official provider source agreements, a named source steward, review cadence, correction history, authenticated roles and a process for unavailable sources.

## Limitations
This client-side prototype does not track fuel or cylinder stock, dispatch emergency response, verify individual distributors, book deliveries, submit complaints or retain official case history. No live supply availability is claimed. Production use requires secure provider integrations, privacy and security review, accessibility testing and authority-approved source data.

## Specialist fuel supply and essential-service priority workflow

The specialist tab tracks public fuel service notices and authority-published essential-service priority information. It does not monitor depot stock, reserve fuel, allocate supply or determine individual entitlement.

### Public information boundary

The directory may contain district, fuel type, broad public service area, affected essential service, authority notice, source URL and last-check date. It must not publish:
- depot stock quantities or tank levels;
- fuel storage locations, security codes or access arrangements;
- private delivery schedules or logistics details;
- driver names, personal contacts or vehicle registration;
- customer identity, payment credentials or account information.

### Essential-service priority guidance

Priority information must be copied from a current authority-published notice. The platform must not decide who qualifies, grant a priority entitlement, promise a fuel allocation or reserve fuel for an individual. If no authority guidance is published, show “not published” rather than infer priority rules.

### Safety boundary

Do not provide fuel storage, transfer, decanting, handling or improvised distribution instructions. The page is an information navigator only and does not handle fuel or provide emergency dispatch.

### Source and status checks

- Interruption reported: a report exists; it is not necessarily authority-confirmed.
- Priority guidance published: an authority source states the public guidance.
- Service restored: a current authority source reports restoration.
- Withdrawn: a prior notice is no longer current.
- Stale/unverified: source or last-check date is missing or old.

### Maintainer checklist

- [ ] Fuel type and public service area are clear.
- [ ] Source is from a competent authority.
- [ ] Priority guidance is quoted only when published.
- [ ] No stock, storage or depot security details are exposed.
- [ ] No vehicle/driver personal details are collected.
- [ ] No individual entitlement or fuel reservation is implied.
- [ ] Stale and withdrawn notices are labelled.
- [ ] Local reference is not an allocation number.

### Production limitations

The prototype does not connect to fuel inventory, oil company depot systems, delivery logistics, emergency allocation registers or payment systems. It does not guarantee availability or reserve fuel. Production use requires authority source ownership, backend access controls, privacy review and a correction workflow.
