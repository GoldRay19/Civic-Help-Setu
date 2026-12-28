function source(title, url) {
  return { title, url, checked: '2026-12-28', status: 'verified' };
}
const maha = 'https://aaplesarkar.mahaonline.gov.in';
const schedule = source(
  'Aaple Sarkar · notified services',
  maha + '/en/CommonForm/CitizenServices_RTS',
);
const mh = {
  state: 'Maharashtra',
  department: 'Revenue',
  remedy:
    'For delay or unjustified refusal, follow the first and second appeal sequence. If dissatisfied, check the third appeal route to the State Commission.',
  references: [
    schedule,
    source(
      'Pune district only · officer directory',
      'https://pune.gov.in/en/about-pune/whos-who/',
    ),
    source(
      'Law and Judiciary · Right to Public Services Act 2015',
      'https://lj.maharashtra.gov.in/en/rts-act/',
    ),
    source(
      'Track an application',
      maha + '/en/TrackApplicationStatus/DisplyaTrackApplicationStatus',
    ),
  ],
};
const od = {
  state: 'Odisha',
  department: 'Revenue and Disaster Management',
  timeline:
    '10 days in the revised schedule. The earlier 15-day entry is superseded. eDistrict describes 10 working days. Confirm counting with the office.',
  officer: 'Tahasildar or Additional Tahasildar',
  first: 'Sub-Collector',
  next: 'Revision — Collector',
  remedy:
    'For rejection or delay, check the appeal route. For an adverse appeal decision or non-disposal, check revision with the Collector. Revision is a further review.',
  references: [
    source(
      'Khordha district only · officer directory',
      'https://khordha.odisha.gov.in/en/about-district/who-s-who',
    ),
    source(
      'General Administration · notification 17890 of 9 July 2021, rows 5–6, in the 2025 compilation',
      'https://ortpsa.odisha.gov.in/assets_web/website/Notification_of_433_no_of_Public_Services_08092025.pdf#page=75',
    ),
    source(
      'Odisha Right to Public Services Act 2012 · appeals and revision',
      'https://ortpsa.odisha.gov.in/assets_web/website/pdf/act_pdf_en/Act.pdf#page=4',
    ),
    source(
      'eDistrict · service information and tracking',
      'https://edistrict.odisha.gov.in/',
    ),
  ],
};
export default [
  {
    ...mh,
    group: 'Income',
    name: 'Income Certificate',
    timeline: '15 days',
    officer: 'Nayab Tahsildar',
    first: 'Tahsildar',
    next: 'Second appeal — Sub-Divisional Officer',
    documents:
      'Check the identity, address and supporting proof options in the income checklist.',
    references: [
      ...mh.references,
      source(
        'Income certificate document checklist',
        maha +
          '/pdf/Fees%2C%20Procedure%2C%20Checklist_Income%20Certificate.pdf#page=2',
      ),
    ],
  },
  {
    ...od,
    group: 'Income',
    name: 'Income Certificate',
    documents:
      'Check income evidence for each relevant source, such as a salary certificate where applicable.',
    references: [
      ...od.references,
      source(
        'Income service and attachments',
        'https://edistrict.odisha.gov.in/getServiceDesc.html?serviceId=9180009',
      ),
    ],
  },
  {
    ...mh,
    group: 'Residence',
    name: 'Temporary Residence Certificate',
    timeline: '7 days',
    officer: 'Tahsildar',
    first: 'Sub-Divisional Officer',
    next: 'Conflict — the notified services list says Collector and the citizen directory says Additional Collector. Confirm the current designation in writing before filing.',
    documents:
      'Select Temporary Residence in the department directory. Ask which local residence proofs apply before gathering copies.',
    references: [
      ...mh.references,
      source(
        'Citizen directory · check conflicting designation',
        maha + '/mr/commonform/citizenservices',
      ),
    ],
  },
  {
    ...od,
    group: 'Residence',
    name: 'Resident Certificate',
    documents:
      'Check the accepted residence evidence, such as an electricity bill or lease agreement, in the attachment list.',
    references: [
      ...od.references,
      source(
        'Resident service and attachments',
        'https://edistrict.odisha.gov.in/getServiceDesc.html?serviceId=9080006',
      ),
    ],
  },
];
