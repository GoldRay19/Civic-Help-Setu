const check = {
  version: 1,
  checked: '2026-12-27T11:21:00Z',
  published: null,
  effective: null,
  status: 'verified',
  reviewer: 'Editorial source review',
};
export default [
  {
    id: 'india-register',
    scope: 'act',
    versions: [
      {
        ...check,
        authority: 'Parliament of India · India Code',
        title:
          'Registration of Births and Deaths Act 1969 · sections 13, 15 and 17',
        url: 'https://www.indiacode.nic.in/bitstream/123456789/1682/3/A1969-18.pdf#page=8',
        summary:
          'Section 17 covers a search of the register. Section 13 addresses late reporting of an event. Under section 15 the registrar holding the entry can consider a correction based on proof and applicable rules.',
        note: 'A missing certificate alone does not establish that registration is missing. Ask for a search first.',
      },
    ],
  },
  {
    id: 'india-delay-2023',
    scope: 'amendment',
    versions: [
      {
        ...check,
        authority: 'Parliament of India · Gazette of India',
        title: '2023 amendment · section 11 replaces section 13(2) and (3)',
        published: '2023-08-11',
        effective: '2023-10-01',
        url: 'https://cgat.gov.in/CAT_application/public/research/uploads/652f63b7661a7_NotificationsregardingRegistrationofBirthsandDeathsAct2023.pdf#page=5',
        summary:
          'After the prescribed reporting period through day 30, section 13(1) provides for a prescribed late fee. After 30 days and within one year, written permission from the District Registrar or other prescribed authority, a prescribed fee and self-attested documentation apply. After one year, an order from the District Magistrate, Sub-Divisional Magistrate or an Executive Magistrate authorised by the District Magistrate with jurisdiction over the event location is required, with verification and a prescribed fee.',
        note: 'Self-attested means you confirm the document yourself. Verify the reporting period, calendar anniversary, fee and authorised office locally. See India Code for commencement and section 13(1).',
      },
    ],
  },
  {
    id: 'kerala-registration',
    scope: 'local',
    versions: [
      {
        ...check,
        authority: 'Kerala Local Self Government Department',
        title: 'Birth and Death Registration · Kerala',
        url: 'https://lsgd.kerala.gov.in/en/civil-registrations/birth-and-death-registration/',
        summary:
          'Kerala lists a 21-day reporting period and the front office of the local body where the event occurred. After 30 days and within one year, the page identifies the District Birth and Death Registrar for village councils (Grama Panchayats) and the Municipal Secretary for municipalities and corporations.',
        note: 'For an event over one year old the page names the Revenue Divisional Officer. Confirm the officer’s authority under the amended national law before applying.',
      },
    ],
  },
  {
    id: 'kerala-correction',
    scope: 'secretary',
    versions: [
      {
        ...check,
        authority: 'Kerala Local Self Government Department',
        title: 'Right to Service schedule · entry 1.4, page 36',
        url: 'https://lsgd.kerala.gov.in/wp-content/uploads/2025/03/LSGD_RTS.pdf#page=36',
        summary:
          'The schedule lists the Local Registrar (Secretary) for correction in a birth or death register.',
        note: 'Check which local body holds the original entry. Confirm the current document list and any special handling for older records.',
      },
    ],
  },
];
