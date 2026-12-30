# Animal shelter capacity and municipal rescue referrals

Open Learn → Animal shelter capacity and municipal rescue referrals at `/learn/animal-shelter-rescue-directory`. This read-only directory covers selected Delhi services. It collects no incident details. It cannot confirm pickup, admission or current vacancies.

## Routing and scope

Choose the jurisdiction of the animal's last known location. When the boundary is unclear, both councils appear as enquiry options. Ask the first responder to confirm the responsible team and coordinate a handover if the animal moves. No council is assigned outside the covered areas. Delhi-wide referral listings are independent of which council takes a complaint.

- The [MCD veterinary control room notice](https://mcdonline.nic.in/portal/downloadFile/contact_details_of_control_rooms_2412060201551255.pdf) and [NDMC public health directory](https://ndmc.gov.in/departments/public_health_other_serv.aspx) list animal complaint desks. Use them to request referral. The [MCD](https://mcdonline.nic.in/portal/feedback) and [NDMC](https://www.ndmc.gov.in/complaints.aspx) complaint pages provide follow-up channels.
- The [Delhi SPCA directory](https://development.delhi.gov.in/development/delhi-society-prevention-cruelity-animal-spcaboard) lists the control room and infirmaries. The [department manual](https://development.delhi.gov.in/sites/default/files/inline-files/1_particulars_of_organization_1.pdf#page=55) describes reporting injured animals on roads. Confirm present response arrangements directly. The [Forest Department](https://wildliferescue.eforest.delhi.gov.in/index.aspx) handles wildlife guidance.
- [Tis Hazari](https://development.delhi.gov.in/development/24-x-7-emergency-services-veterinary-hospital-tis-hazari) and [Moti Bagh](https://ndmc.gov.in/services/vetenary_clinic.aspx) are veterinary referrals. Contact them before arranging transport.

## Capacity and review

The [Development Department table](https://development.delhi.gov.in/development/additional-activity) supplies published site maxima. The [2026–27 planning scheme](https://delhiplanning.delhi.gov.in/sites/default/files/Planning/2026-27/2026-27/vol_i_2026-27_updated.pdf#page=17) identifies four recognised cattle shelters, with a combined limit that differs from the sum of the individual listings. Only the four matching sites are included. No combined figure, occupancy or available spaces are calculated. Darya Ganj has no published phone or limit in the cited SPCA listing. A source check confirms the published information only. No test calls were made.

Maintainers review the official pages in `src/features/animalShelters/referrals.js` at least every 90 days and on correction reports. Record the check date in UTC after verifying the site, species, scope and public number. Use a null phone when unavailable. Only an official published limit can receive verified status. Leave community claims unconfirmed. Expired checks suppress direct call links and capacity figures.

Compare stable IDs, names, alternate spellings and sites before publication. The directory withholds both records for a repeated ID or a matching normalised name, site and service. Check the original agency records, retain one stable ID for a confirmed duplicate and preserve distinct branches. Shared telephone numbers alone do not establish identity.

Run `npx vitest run src/features/animalShelters src/learn/LearnRoutes.test.jsx` after changes.
