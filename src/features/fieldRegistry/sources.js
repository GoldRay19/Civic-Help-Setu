const checked = '2026-12-26T06:25:24Z';

export const forms = [
  {
    office: 'eci',
    id: 'form-6',
    title: 'Form 6 · New voter application',
    url: 'https://voters.eci.gov.in/formspdf/Form_6_English.pdf',
    amendment:
      'https://cdn.s3waas.gov.in/s3ed265bc903a5a097f61d3ec064d96d2e/uploads/2022/08/20220824100.pdf',
    date: '2022-08-01',
    basis: 'Revised forms effective',
    checked,
    status: 'verified',
    version: 1,
    note: 'Initial review of items 1, 7 and 8. Check constituency questions with the Electoral Registration Officer.',
    fields: {
      name: [
        '1 · Name',
        'The form separates first and middle names from the surname, if any. Check both the state language and English spellings.',
      ],
      birth: [
        '7 · Date of Birth',
        'Use day, month and year. Check the age evidence list in 7(b), including the alternative document option.',
      ],
      address: [
        '8 · Present Ordinary Residence',
        'Where you normally live now. Check whose address evidence is accepted in 8(b) before using a relative’s document.',
      ],
    },
  },
  {
    office: 'uidai',
    id: 'form-1',
    title: 'Form 1 · Adult Aadhaar enrolment or update',
    url: 'https://old.uidai.gov.in/images/Form_1_Eng.pdf',
    amendment:
      'https://uidai.gov.in/images/The_Aadhaar_Enrolment_and_Update_Amendment_Regulations_2024_published_on_16_1_2024.pdf',
    date: '2024-01-16',
    basis: 'Amendment published',
    checked,
    status: 'verified',
    version: 1,
    note: 'Initial review of sections 3–5. Confirm the latest adult form with UIDAI before use.',
    fields: {
      name: [
        '3(a) · Name',
        'Follow the spelling on the proof of identity. Leave out titles and aliases.',
      ],
      birth: [
        '3(c) · Date of Birth',
        'Check whether the date is verified or declared. The approximate option applies to age.',
      ],
      address: [
        '5(a) · Address',
        'For document verification, fill this for enrolment or an address change. Check section 4 for the family confirmation option.',
      ],
    },
  },
];
