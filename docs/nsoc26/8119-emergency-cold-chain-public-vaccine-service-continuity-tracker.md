# Cold-chain disruption and vaccine service continuity tracker

## Purpose
Provide an official-notice and referral workflow for public vaccination service interruptions, affected sites and rescheduling guidance during power or transport disruption, without exposing sensitive stock or patient information.

## Safety and privacy
Only authorised health officials determine whether vaccine stock remains usable. Do not inspect, handle, move, discard or make decisions about vaccine stock or cold-chain equipment. Do not enter patient identities, appointment IDs, health records or sensitive inventory details.

## Authority ownership
The district immunisation and health authorities publish district-level vaccination session information. State / UT health departments issue broader service continuity guidance. The authorised vaccination facility provides local rescheduling instructions. District disaster coordination may issue wider emergency notices. The platform must not determine stock usability or publish sensitive inventory or security details.

## User workflow
1. Read the official health department or facility notice.
2. Record only the district / locality and a general service continuity question.
3. Compare the issuing authority, affected facility and publication time.
4. Confirm rescheduling instructions through the official facility or district health route.
5. Refer cold-chain and stock questions to authorised health officials only.
6. Keep patient and appointment information private; use a confidential official channel if required.

## Notice freshness and conflict handling
Every notice should include its issuing authority, affected district / facility, source URL, last-checked date and public status. Conflicting or stale notices should be labelled unknown until the health authority clarifies them. A service interruption notice is not evidence that vaccine stock is usable or unusable.

## Testing and maintenance
Tests cover required report fields, safe source URL validation, catalogue registration and unavailable-live-feed behaviour. Production use requires a named source steward, official health department source list, review cadence, correction history, authenticated publishing and health-data privacy controls.

## Limitations
This client-side prototype does not inspect cold-chain equipment, assess vaccine stock, manage patient appointments, submit complaints or maintain official case history. No live inventory, session availability or rescheduling time is claimed. Production use requires secure health-authority integrations, privacy and security review, accessibility testing and approved public notices.

## Specialist cold-chain and public vaccine service continuity workflow

The specialist tab tracks public immunisation session changes, clinic continuity notices and official alternative service information. It does not track vaccine inventory or assess whether a vaccine remains usable.

### Cold-chain and clinical boundary

Do not publish vaccine batch/lot identifiers, storage temperatures, refrigerator alarms, stock quantities, cold-room security details, patient names or clinical records. The public page must not declare a vaccine safe, unsafe, viable, expired or suitable for use. Those are decisions for the competent health authority and qualified clinical/cold-chain personnel.

### Public service continuity states

- **Service disrupted:** an authority source reports an interruption.
- **Alternative published:** an authority source identifies another public service point.
- **Restored:** a current authority source reports restoration.
- **Withdrawn:** a prior notice is no longer current.
- **Stale/unverified:** the source or last-check date is missing or old.

A local status is not a vaccination appointment, dose record or guarantee that a session is operating.

### Privacy

Do not collect patient or beneficiary names, dates of birth, health records, allergies, phone numbers, identity numbers or individual vaccination status. A public service notice can be described using a district and broad clinic cluster.

### Alternative service information

An alternative clinic or session may be shown only when the health authority publishes it. Do not invent a clinic address, schedule, phone number, vaccine stock or eligibility. If the source does not publish an alternative, display “not published” and direct the user to the competent health authority.

### Maintainer checklist

- [ ] Source belongs to a competent health authority.
- [ ] District and clinic area match the source.
- [ ] Service date and last-check date are recorded.
- [ ] No patient or beneficiary information is present.
- [ ] No batch, stock, temperature or cold-room operational detail is present.
- [ ] No vaccine viability judgement is made.
- [ ] Alternative service details are authority-published.
- [ ] Stale and withdrawn notices are clearly labelled.
- [ ] Local references are not described as appointments or health records.

### Production limitations

The prototype does not connect to immunisation registries, vaccine inventory, cold-chain monitoring, temperature sensors, clinic scheduling or clinical records. It does not assess vaccine quality, manage doses or confirm an appointment. Production use requires health authority source ownership, privacy review, role-based backend access and a correction workflow.
