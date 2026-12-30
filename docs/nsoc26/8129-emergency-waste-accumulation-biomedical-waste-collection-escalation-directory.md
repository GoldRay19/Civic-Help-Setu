# Waste accumulation and biomedical waste escalation directory

## Purpose
Help residents and facilities identify separate official routes for municipal household-waste collection disruption and regulated biomedical-waste collection failures, with source-backed authority details and safe reporting guidance.

## Safety boundary
Do not sort, open, move, burn, compact, transport or otherwise handle suspected biomedical, infectious, sharps or unknown hazardous waste. Keep away from the material and use the responsible facility or municipal authority's published reporting route. This guide is not a hazardous-waste handling manual.

## Separate waste pathways
- Household / municipal solid waste: confirm the municipal ward or zone, collection schedule and local body complaint route.
- Biomedical waste: the healthcare facility must use its authorised collection and treatment arrangement and follow the applicable regulatory process.
- Unknown waste: do not handle it to identify the category. Report the location and visible disruption safely to the competent authority.

## Authority ownership
Municipal departments generally own household waste collection and public sanitation services. Healthcare facilities are responsible for their regulated biomedical-waste arrangements. State Pollution Control Boards / Pollution Control Committees provide relevant regulatory oversight. An operator's authorisation and service coverage must be confirmed from current official records by the facility or regulator; an advertisement is not proof.

## Reporting workflow
1. Stay away from waste, sharps, leaking containers and restricted storage areas.
2. Record only an approximate locality or public facility area and the observed collection gap.
3. Do not identify a waste stream by touching, opening or moving material.
4. Confirm the municipal or healthcare-facility owner and competent regulator.
5. Use the official complaint route independently and retain any acknowledgement privately.

## Source governance
Every source-backed notice should include issuer, jurisdiction, HTTPS source, last-checked date and publication state. HTTPS is only a URL hygiene check. Missing or stale records must be labelled unknown or overdue; they must not imply that a collection service is available or authorised.

## Privacy and maintenance
Do not enter patient, worker or facility security details. A production implementation needs a named source steward, current authorisation records, scheduled review, correction history, authenticated publishing and a confidential process for any facility-specific report.

## Limitations
This client-side prototype does not collect, classify, transport or treat waste; verify operator authorisation; submit complaints; or maintain official case history. It contains no live local contacts or collection schedules. Production use requires authority-approved data, secure backend workflows, privacy review and accessibility testing.

## Specialist waste-stream and authorised-operator workflow

The specialist tab distinguishes municipal solid-waste collection from biomedical waste collection. This distinction is important because biomedical waste must be handled by an authorised operator under the applicable rules and must not be handled by residents using instructions from this guide.

### Waste-stream classification

| Stream | Scope of this navigator | Boundary |
|---|---|---|
| Municipal solid waste | Public collection point, missed collection notice, local authority route | Does not provide waste handling or disposal instructions |
| Biomedical waste | Public information about authorised collection arrangements and service interruption | Does not expose patient details or permit public handling |

### Authorised operator check

For a biomedical waste record, the operator authorisation state must be confirmed by the competent authority before the local workflow can move to collection-scheduled. A provider name or vehicle sighting is not proof of authorisation. If authorisation is not confirmed, the record remains unverified and the resident should contact the responsible health facility or competent authority through its official channel.

### Safety and privacy

Do not open bags, sort waste, move containers, transport biomedical waste, burn waste or attempt to clean a spill. Do not enter a healthcare facility's restricted area to collect evidence. Do not include patient names, medical records, ward numbers tied to a patient, phone numbers or identity details in a public summary.

### Source and status lifecycle

- **Draft:** local preparation only.
- **Authority review:** the public source or service owner is being checked.
- **Operator confirmed:** the competent authority has confirmed the operator's authorisation.
- **Collection scheduled:** a public authority source states a schedule; this does not dispatch a collection.
- **Collected:** only a public authority/operator source can support this state.
- **Withdrawn:** a previous notice is no longer current.
- **Unverified/stale:** source or last-check metadata is missing or old.

### Duplicate and correction handling

A duplicate candidate is based on the broad service area, waste stream, collection point and observation date. Similar records must be compared by a human reviewer. The application does not merge complaints or decide that a collection has occurred.

### Maintainer checklist

1. Confirm the waste stream.
2. Identify the competent local authority.
3. For biomedical waste, confirm the authorised operator from an official source.
4. Record only a public collection point or facility category.
5. Preserve the notice URL and last-checked date.
6. Keep patient and staff personal details out of public records.
7. Mark source failures as unverified.
8. Do not claim collection completion without an authority source.
9. Preserve corrections and withdrawals.
10. Review the record when a new authority notice is published.

### Production limitations

The current front-end prototype does not dispatch a collection vehicle, verify operator licences against a live registry, track waste containers, provide disposal instructions, collect patient data or maintain a durable audit log. A production deployment requires an authority-owned source, authorised operator registry, backend roles, privacy review and a documented incident escalation process.
