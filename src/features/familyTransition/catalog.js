const mh = {
  jurisdiction: 'Maharashtra',
  agency: 'Social Justice & Special Assistance Department',
  office: 'Collector, Tehsildar (Sanjay Gandhi Niradhar Anudan Yojana branch) or Talathi office',
  dateNote: 'Scheme page displays 1 January 2000 without identifying the date type.',
};
const district = 'https://edistrict.delhigovt.nic.in/';
const records = [
  {
    ...mh,
    id: 'mh-family',
    category: 'Family benefit',
    title: 'National Family Benefit Scheme',
    url: 'https://sjsa.maharashtra.gov.in/en/scheme/national-family-benefit-scheme/',
    disclosure:
      'The department describes one-time assistance following the death of the primary earner in a below-poverty-line household. It lists accidental and natural deaths and an age band of 18–59 for the earner.',
    documents: [
      'Death registration record',
      'Age record for the deceased',
      'Household poverty category record',
      'Record of the earner’s role in the household',
    ],
    question:
      'Ask the local office which record establishes the primary earner and where to lodge the application.',
  },
  {
    ...mh,
    id: 'mh-pension',
    category: 'Pension',
    title: 'Indira Gandhi National Widow Pension Scheme',
    url: 'https://sjsa.maharashtra.gov.in/en/scheme/indira-gandhi-national-widow-pension-scheme/',
    disclosure:
      'The department describes pension support for widows aged 40–79 from below-poverty-line families. The listed offices take applications.',
    documents: [
      'Spouse’s death registration record',
      'Applicant age record',
      'Household poverty category record',
      'Relationship evidence',
    ],
    question:
      'Ask the branch to check the applicable pension programme and whether a separate application is needed.',
  },
  {
    id: 'dl-family',
    category: 'Family benefit',
    title: 'Delhi Family Benefit Scheme',
    jurisdiction: 'Delhi',
    agency: 'Department of Social Welfare',
    office: 'District Social Welfare Office',
    channel: 'Delhi e-District',
    destination: district,
    source: 'Scheme write-up 2024–25 · Delhi Family Benefit Scheme, page 11',
    dateNote: 'Reporting period 2024–25. Confirm current intake with the district office.',
    url: 'https://socialwelfare.delhi.gov.in/sites/default/files/Social/generic_multiple_files/write_up_2024-25.pdf#page=11',
    disclosure:
      'The department describes one-time assistance after a household’s primary earner dies. Its guide points to e-District or the district office. The office scrutinises applications and may call for verification.',
    documents: [
      'Death certificate of the earner',
      'Age proof of the deceased',
      'Residence evidence',
      'Income declaration in the current format',
      'Applicant photograph',
    ],
    question:
      'Ask the district office about the current form, verification appointment and any additional proof to present directly.',
  },
  {
    id: 'dl-pension',
    notice: {
      title: 'Notification of Delhi Pension Scheme to Women in Distress',
      url: 'https://wcd.delhi.gov.in/wcd/notification-delhi-pension-scheme-women-distress',
      listed: '2022-10-18',
    },
    category: 'Pension',
    title: 'Delhi Pension Scheme to Women in Distress (Widow Pension)',
    jurisdiction: 'Delhi',
    agency: 'Department of Women and Child Development',
    office: 'District Women and Child Development office',
    source: 'FAQs · Delhi Pension Scheme to Women in Distress',
    url: 'https://wcd.delhi.gov.in/faqs?page=1',
    channel: 'Delhi e-District',
    destination: district,
    disclosure:
      'The department describes social security assistance for women in distress, including widows. Its FAQ directs applicants to Delhi e-District.',
    documents: [
      'Record of changed family circumstances',
      'Residence evidence',
      'Applicant age record',
      'Income information requested by the office',
    ],
    question:
      'Confirm how to document the change in family circumstances and which district office handles verification.',
  },
  {
    id: 'in-pf',
    category: 'Provident fund',
    title: 'Provident fund after a member’s death',
    jurisdiction: 'India',
    agency: 'Employees’ Provident Fund Organisation (EPFO)',
    office: 'EPFO office handling the employer’s establishment',
    source: 'Employees’ Provident Fund Scheme, 1952 · Form 19 instructions, Who can apply',
    url: 'https://epfindia.gov.in/site_docs/PDFs/Downloads_PDFs/Form19_instructions_Eng.pdf#page=1',
    channel: 'EPFO establishment search',
    destination:
      'https://unifiedportal-emp.epfindia.gov.in/publicPortal/no-auth/misReport/home/loadEstSearchHome',
    disclosure:
      'The instructions direct family members, nominees or legal heirs to Form 20 for a deceased member’s provident fund claim.',
    documents: [
      'Death certificate',
      'Membership or employment record',
      'Nomination or relationship record',
      'Current claim form confirmed by EPFO',
    ],
    question:
      'Use establishment search to identify the employer. Confirm the handling office and current death-claim form with EPFO. Ask separately about pension or insurance procedures.',
  },
];
export default records.map((r) => ({
  version: 1,
  checked: '2026-12-25',
  published: null,
  effective: null,
  source: r.title,
  ...r,
}));
