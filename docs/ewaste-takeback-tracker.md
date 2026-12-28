# E-Waste Producer Take-Back and Recycling Receipt Tracker (#3194)

## Purpose
This feature helps a resident or institution understand the regulated e-waste handover chain, check official source records, prepare a safe device handover and keep a local receipt record.

## Stakeholder roles
The UI distinguishes:
1. **Producer take-back** — a producer's EPR / brand channel.
2. **Collection point** — a physical drop-off location operated by or for a registered entity. The location name alone does not establish a separate CPCB registration.
3. **Refurbisher** — a portal-registered refurbisher receiving eligible equipment for refurbishment.
4. **Recycler** — a portal-registered recycler processing e-waste.

The CPCB portal identifies manufacturer, producer, refurbisher and recycler as registration categories under the 2022 Rules. Verify the legal entity and the current registration category. A collection point may be operated by or on behalf of another registered entity; do not infer independent authorization from a directory label.

## Official sources
- CPCB E-Waste EPR Portal: https://eprewaste.cpcb.gov.in/
- CPCB FAQ: https://eprewaste.cpcb.gov.in/assets/PDF/faqewaste.pdf
- CPCB: https://cpcb.nic.in/
- State Pollution Control Boards / Pollution Control Committees: https://cpcb.nic.in/state-pollution-control-boards/
- CPCB Battery Waste EPR Portal: https://eprbatterycpcb.in/
- CPCB notice on the Battery Waste EPR Portal: https://cpcb.nic.in/uploads/hwmd/Notice_for_BMW.pdf

The portal provides the rules index, registered producer information and guidance. Always check the latest amendments and live records. Link-check date in the source registry: 2026-12-28. This date does not mean that a particular facility's authorization was independently verified.

## Facility directory model
The initial directory is deliberately empty. The application does not fabricate facility addresses, phone numbers, registration references or authorization status. Users may add candidate records from official public sources. UI-added records are always labelled unverified. Facility candidates can be filtered by state, role, equipment category, status and text; duplicate candidates are collapsed by operator, address, state and role.

A verified status in a candidate data record is not an official endorsement. The UI requires a registration reference and verification date and still displays a reminder to confirm live registration with CPCB / SPCB. Expired, closed, disputed and unverified records are not presented as usable.

## Equipment and battery categories
The category list covers common electrical and electronic equipment, including computers, telecom, consumer electronics, appliances, lighting and solar PV equipment. The battery category is explicitly labelled a separate legal stream. Waste batteries are governed by the Battery Waste Management Rules, 2022 and have a separate CPCB EPR portal. Do not hand over batteries through an ordinary e-waste box unless the operator confirms acceptance under the applicable battery rules.

## Data wiping and safe handling
The page gives high-level steps: back up files, sign out of accounts, remove removable storage, use manufacturer-supported reset / secure erase procedures and follow organisational sanitisation requirements for managed devices. It does not provide destructive instructions or certify that data has been erased.

Battery guidance warns against puncturing, crushing, opening, burning or heating batteries. Damaged, swollen, leaking or hot batteries require isolation from ordinary drop-off and advice from an appropriate emergency service or authorised battery handler. Follow the manufacturer's and authorized operator's instructions.

## Receipt tracker
The user may record handover date, receiving channel, role, receipt reference, category and quantity. Validation blocks common identity numbers, passwords, OTPs and payment credentials in reference and note fields. Records are page-memory only and may be exported as plain text. Notes are not included in the export. Do not enter identity documents, private account information or passwords.

## Corrections
The correction form prepares a local draft for closed, duplicate, wrong-address, expired-authorization or incorrect-role listings. It does not submit a complaint. The user must submit factual corrections through CPCB / the relevant SPCB / PCC official contact route and retain the acknowledgement.

## Privacy and limitations
- No facility data is fetched dynamically from CPCB in this release.
- No user-submitted facility candidate is automatically verified.
- No receipt is uploaded to a server.
- No data destruction certificate is generated.
- No complaint or correction is transmitted automatically.
- No battery is assumed to be covered by the ordinary e-waste channel.

## Navigation
Explore → E-Waste Take-Back, or visit `/learn/ewaste-takeback-tracker`.

## Tests
`npx vitest run src/features/nsoc26-3194-ewaste`
