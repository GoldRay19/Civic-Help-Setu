// Official navigation references, not statements of legal entitlement or deadlines.
// Publication dates are null where the landing page does not publish one.
export const MUTATION_CATALOG_VERSION = 1;
export const SOURCE_REVIEW_DAYS = { portal: 30, guidance: 90 };
export const LOCAL_AREAS = { Odisha: ['Khordha'] };
export const MUTATION_SOURCES = [
  {
    id: 'LRM-IN-DOLR', version: 1, jurisdiction: 'India', category: 'guidance',
    title: 'Digital India Land Records Modernization Programme',
    authority: 'Department of Land Resources',
    url: 'https://www.dolr.gov.in/offerings/schemes-and-services/details/dilrmp-UTMwMTMtQWa',
    publishedOn: null, verifiedOn: '2026-12-29', status: 'approved',
    stages: ['context'],
  },
  {
    id: 'LRM-OD-RDM', version: 1, jurisdiction: 'Odisha', category: 'portal',
    title: 'Revenue and Disaster Management online services',
    authority: 'Odisha Revenue and Disaster Management Department',
    url: 'https://odisharevenueservices.nic.in/LandRecordServices.html',
    publishedOn: null, verifiedOn: '2026-12-29', status: 'approved',
    stages: ['application', 'objection', 'follow-up'],
  },
  {
    id: 'LRM-OD-BHULEKH', version: 1, jurisdiction: 'Odisha', category: 'portal',
    title: 'Bhulekh frequently asked questions',
    authority: 'Odisha Revenue and Disaster Management Department',
    url: 'https://bhulekh.ori.nic.in/FAQ.aspx',
    publishedOn: null, verifiedOn: '2026-12-29', status: 'approved',
    stages: ['record'],
  },
  {
    id: 'LRM-UP-BHULEKH', version: 1, jurisdiction: 'Uttar Pradesh', category: 'portal',
    title: 'BhuLekh land records',
    authority: 'Board of Revenue, Uttar Pradesh',
    url: 'https://upbhulekh.gov.in/bhulekh/',
    publishedOn: null, verifiedOn: '2026-12-29', status: 'approved',
    stages: ['record'],
  },
  {
    id: 'LRM-OD-KHORDHA', version: 1, jurisdiction: 'Odisha', district: 'Khordha', category: 'portal',
    title: 'Khordha district contact directory',
    authority: 'Khordha District Administration',
    url: 'https://khordha.odisha.gov.in/en/directory/contact-directory',
    publishedOn: null, verifiedOn: '2026-12-29', status: 'approved',
    stages: ['context', 'follow-up'],
  },
];

export const MUTATION_STAGES = [
  { id: 'context', label: 'Identify jurisdiction', authority: 'State revenue department', tip: 'Confirm the district and local revenue office before relying on a procedure.' },
  { id: 'application', label: 'Application and acknowledgement', authority: 'Local revenue office', tip: 'Compare the acknowledgement date with your own copy.' },
  { id: 'notice', label: 'Notice and hearing', authority: 'Competent revenue officer', tip: 'Record any notice or hearing information exactly as received.' },
  { id: 'record', label: 'Recorded entry or order', authority: 'State land records office', tip: 'Compare the recorded entry with the order or notice you hold.' },
  { id: 'objection', label: 'Prepare an objection', authority: 'Competent revenue or appellate authority', tip: 'Ask the authority which objection or appeal channel applies.' },
  { id: 'follow-up', label: 'Follow up', authority: 'Office handling the case', tip: 'Ask for the current status and applicable procedure. No deadline is inferred.' },
];

export const PREPARATION_CHECKLIST = [
  'Confirm the jurisdiction and responsible office',
  'Compare the acknowledgement and recorded status',
  'Review notices and note unexplained gaps',
  'Check the current objection procedure directly with the authority',
  'Remove private details and review the summary',
];
