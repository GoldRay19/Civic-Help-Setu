# Vehicle Ownership Transfer and Registration-Certificate Journey Planner (#3154)

## Official VAHAN portal
- VAHAN 4.0 — Vehicle Related Services: https://vahan.parivahan.gov.in/vahanservice/
- Parivahan transfer of ownership: https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-ownership.html
- Change of address: https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-address-change.html
- Hypothecation termination: https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-hp-termination.html
- Duplicate RC: https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-duplicate-rc.html
- No Objection Certificate: https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-no-objection.html

## Separate transaction pathways
- Same-State sale: Forms 29 and 30. Parivahan guidance states the transferor reports the sale in Form 29 and the transferee applies in Form 30 within 14 days.
- Inter-State sale: Forms 29 and 30 plus Form 28 NOC where applicable. Parivahan guidance states 45 days for the transferee's Form 30 application in an inter-State transfer; confirm both RTOs' current requirements, NOC and reassignment.
- Inheritance / death: Form 31. Parivahan guidance states application within three months. A successor intending to use the vehicle during the interim period must check the separate 30-day intimation condition with the RTO.
- Address change: Form 33. Parivahan guidance states application within 14 days of the address change.
- Hypothecation closure: Form 35, with financier signature / consent and no-dues / NOC evidence as required.
- Duplicate RC: Form 26 to the last registering authority; follow the current police-intimation / affidavit requirements.

## State / RTO differences
The feature lists all 28 States and 8 UTs as selectable jurisdictions. It does not claim that every service is contactless in every RTO. VAHAN authentication modes, document upload, fee components, appointment / physical verification, local forms and road-tax treatment vary by State, RTO and vehicle class. Confirm the live service after selecting the actual State and RTO.

## Fees
No fee amount is hard-coded. Rule 81 fees and State road-tax / smart-card / service components depend on the vehicle class, transaction, State and RTO. The payable amount displayed in the selected VAHAN fee panel is the amount to confirm before payment.

## Hypothecation edge cases
The guide distinguishes active loan / dues outstanding, loan paid but NOC pending, NOC issued, financier dispute and deceased owner with hypothecation. Do not file a routine Form 35 closure while dues are disputed or the financier has not confirmed closure. Where inheritance and a lien overlap, ask both the RTO and financier for the combined route.

## Status and receipts
The local receipt log tracks date, RTO, transaction type, status and optional non-identifying alias / note. It does not store the vehicle registration number, chassis / engine number, VIN, application ID, OTP or password. Check application status only on the official VAHAN portal and keep the full receipt / reference privately.

## Security
Never share VAHAN OTPs, login passwords, full chassis / engine numbers, full RC images, Aadhaar or bank details in this workspace or with an unverified agent. This feature does not access vehicle records or submit applications.

## Pending application escalation
Check the official status, respond to any deficiency memo, contact the processing RTO and use the State Transport Department grievance route if the published timeline is exceeded. For VAHAN technical errors, the official contact page lists helpdesk-vahan@gov.in and 0120-4925505 (6:00 a.m.–10:00 p.m.).

## Navigation
Explore → Vehicle RC Journey Planner, or visit `/learn/vehicle-rc-journey-planner`.

## Tests
`npx vitest run src/features/nsoc26-3154-vehicle-rc`
