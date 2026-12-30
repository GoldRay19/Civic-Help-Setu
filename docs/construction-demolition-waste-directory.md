# Construction and Demolition Waste Permission and Collection Guide (#3193, #7821)

## Included
- C&D material categories and facility search.
- Community-submitted facility leads clearly distinguished from verified authority listings.
- Facility open / closed / unknown status with source freshness.
- Notified fee records requiring amount, unit, currency, effective date and official source.
- Material-specific collection preparation checklist.
- Private booking / collection receipt log.
- Local draft for reporting illegal disposal through the responsible municipal authority.
- Local-authority permission navigator with service-area boundary prompts and plain-language responsibilities for waste generators, contractors, project producers and local authorities.
- Official 2025 Rules source, publication and effective dates, and explicit unavailable states for unconfirmed local collection providers and fees.

## National Rules and Local Variations (#7821)

The guide links the [Environment (Construction and Demolition) Waste Management Rules, 2025](https://cpcb.nic.in/uploads/hwmd/C%26D_rules_2025.pdf), notified 2 April 2025 and effective 1 April 2026. The rules cover waste generators, contractors, producers, local authorities, development authorities and State Pollution Control Boards. The page summarizes Rules 3–5 and 9–17 and points users to the source for full legal text.

The 2025 Rules define a producer as the occupier or person in charge of a building or building-complex project with built-up area of 20,000 m² or more. Producers have registration, EPR and waste-management-plan obligations. Waste generators must segregate and store waste, then use the appropriate collection point, intermediate storage facility, authorised agency or recycler. Contractors and service providers assist with collection and coordination. Confirm how local approvals and the project boundary apply with the local or development authority.

The navigator currently has source-backed pointers for Delhi MCD, Mumbai MCGM, and historical district records for Rohtak and Sonipat. Those records do not confirm current providers, pickup slots, accepted loads or fees. The interface shows those details as unavailable and asks users to confirm the relevant ward or service area. Unlisted municipalities remain unverified. Community-submitted facility leads do not count as authorisations.

For suspected illegal dumping, the guide directs residents to the responsible local authority’s official complaint route and identifies the State or Union Territory Pollution Control Board/Committee as the rules’ enforcement body. The guide does not submit a complaint or publish private addresses or identifying details.

## Data integrity
No live municipal facility or fee registry is connected. The workspace starts empty. Community leads are not presented as authorized facilities. Fee and operating-status claims require an official source and effective date. Stale or incomplete information is labelled accordingly.

## Safety
Keep construction debris separate from household waste. Confirm the local authority's handling route for hazardous or suspect materials. Do not dump debris in roads, drains, vacant land or waterbody edges. The tool does not submit an official complaint.

## Navigation
Learn route: `/learn/construction-demolition-waste-directory`.

## Test
`npx vitest run src/features/nsoc26-3193-cd-waste-directory`
