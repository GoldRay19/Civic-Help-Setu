# Construction and Demolition Waste Booking Directory (#3193)

## Current legal framework
The Environment (Construction and Demolition) Waste Management Rules, 2025 (G.S.R. 219(E), dated 2 April 2025) superseded the 2016 Rules and came into force on 1 April 2026. The current CPCB portal provides the Rules 2025, amendments, notifications, producer / recycler SOPs, compliance guidance and online monitoring resources.

Official sources:
- CPCB C&D Waste Portal: https://cdwm.cpcb.gov.in/
- CPCB rules overview: https://cdwm.cpcb.gov.in/about-construction-demolition
- MoEFCC Gazette PDF: https://www.moef.gov.in/uploads/pdf-uploads/pdf_68400a20010e08.34881498.pdf
- PIB commencement update: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2354870&lang=2&reg=48
- State Pollution Control Board / PCC directory: https://cpcb.nic.in/state-pollution-control-boards/

## Facility roles
The directory distinguishes designated collection points, intermediate waste storage facilities, recycler / processing facilities and locally authorised collection / transport operators. The local authority must confirm designation, operator, service area, accepted material and operating conditions.

## Material categories
The feature includes concrete, bricks / masonry, soil / sand / gravel, metals, wood, glass / ceramics, plastics and mixed inert waste. Asbestos / hazardous materials, e-waste, batteries, biomedical waste, chemicals and other sector-specific streams are explicitly separated from ordinary C&D waste.

## City-specific directory
The initial directory is empty. It does not invent collection point locations, operating hours, fee rates, quantity limits or booking windows. A candidate facility must have a public city / state / address and an official HTTPS source. User-added candidates remain unverified. Filters support city, state, role, material, status and free-text search. Duplicate candidates are collapsed by operator, address, city, state and role.

## Fees and limits
Fees are local and time-sensitive. A fee entry requires an amount, INR currency, unit, effective-from date, optional effective-to date and official source URL. User-entered fees remain unverified; this feature does not publish invented charges or quantity limits. Users must confirm vehicle charges, minimum loads, maximum loads, loading rules and collection windows with the authority / operator.

## Booking preparation
The booking form creates a local draft only. It does not reserve a truck, confirm availability, send a booking request, collect payment or issue an official acknowledgement. Confirm the current designated facility, transport operator, material acceptance and official booking route before acting.

## Segregation and illegal dumping
The guide includes a collection preparation checklist, material segregation guidance, separate-stream warnings and a factual reporting checklist for illegal dumping. Users should report through the municipal corporation / local body grievance channel or the relevant SPCB / PCC. Do not confront suspected dumpers or enter hazardous sites.

## Receipts and privacy
Handover receipts are stored in page memory only and can be exported as plain text. Do not enter identity numbers, passwords, OTPs or bank details. Keep the official booking acknowledgement and final receipt separately in a secure location.

## Corrections
The correction form prepares a local draft for a closed facility, wrong location, incorrect material category, outdated fee schedule or unverified authorization claim. It is not submitted automatically.

## Navigation
Explore → C&D Waste Booking, or visit `/learn/cdw-waste-booking-directory`.

## Tests
`npx vitest run src/features/nsoc26-3193-cd-waste`
