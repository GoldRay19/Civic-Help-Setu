// Source dates describe the documents or building opening, never today's operations.
const checked = '2026-12-26T05:57:07Z';
export const directory = [
  {
    id: 'vadodara-court', scope: 'vadodara', name: 'District Court, Vadodara',
    address: 'Diwalipura, Old Padra Road, Vadodara',
    versions: [{
      version: 1, checked, date: '2018-03-19', dateLabel: 'Building in use from',
      title: 'District Court Vadodara · History',
      url: 'https://vadodara.dcourts.gov.in/about-department/history/',
      status: 'incomplete',
      note: 'The court describes its building and filing floors. The exact accessible gate and daily queue arrangements need confirmation.',
      facts: {
        entrance: 'The court lists a ramp and public entrances separate from the judicial officers’ entrances.',
        lift: 'The building description lists lifts at visitor entrances. Confirm which one serves your floor.',
        assistance: 'The court lists wheelchairs and corridor benches. Ask where to collect a wheelchair.',
        counter: 'Central filing sections handle filing, case enquiries and certified copies.',
      },
      counters: [
        ['Magistrate courts (JMFC)', 'Ground floor'],
        ['Appellate courts', 'First floor'],
        ['Civil courts', 'Second floor'],
        ['Family courts', 'Third floor'],
        ['Small causes court', 'Fourth floor'],
      ],
    }],
  },
  {
    id: 'ask-akshardham', scope: 'uidai', name: 'Aadhaar Seva Kendra, Akshardham',
    address: 'Akshardham Metro Station Building, Delhi · historical listing',
    versions: [
      {
        version: 1, checked, date: '2019-08-22', dateLabel: 'Published',
        title: 'UIDAI · Aadhaar Seva Kendra pilot announcement',
        url: 'https://uidai.gov.in/images/Revised_Press_Release_UIDAI_on_ASKs_220819.pdf',
        status: 'verified',
        note: 'The release names Akshardham. The counter sequence describes the centre network, not an inspection of this branch.',
        facts: {
          queue: 'UIDAI described electronic token displays and seated waiting.',
          counter: 'The published sequence starts with a token, followed by verification and assignment to an operator.',
        },
        counters: [['Enrolment or update', 'Assigned operator counter · floor unconfirmed']],
      },
      {
        version: 2, checked, date: '2020-01-01', dateLabel: 'Published',
        title: 'Ministry of Electronics & IT · UIDAI-run centres, entry 9',
        url: 'https://uidai.gov.in/images/pressrelease/Press_Release_Jan_2020_English.pdf',
        status: 'verified',
        note: 'This later listing confirms the historical location and updates the waiting guidance only. Check the current centre before travel.',
        facts: { queue: 'The centre network used a token system with seating for visitors waiting for their turn.' },
      },
    ],
  },
];
