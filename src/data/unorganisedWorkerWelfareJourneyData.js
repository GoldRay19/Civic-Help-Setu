export const DATASET_VERSION = '3797.2026-12-24.1';
export const REVIEWED_AT = '2026-12-24';

export const OFFICIAL_SOURCES = [
  {
    id: 'eshram-objectives',
    title: 'e-Shram objectives',
    authority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'Central',
    url: 'https://eshram.gov.in/e-shram-objectives',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: REVIEWED_AT,
    status: 'verified',
    version: DATASET_VERSION,
    describes: 'The central e-Shram database and broad unorganised-worker context.',
  },
  {
    id: 'eshram-faq',
    title: 'e-Shram frequently asked questions',
    authority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'Central',
    url: 'https://eshram.gov.in/faqs',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: REVIEWED_AT,
    status: 'verified',
    version: DATASET_VERSION,
    describes: 'Current portal guidance, profile updates, and grievance routes; follow the live source for changing steps.',
  },
  {
    id: 'eshram-portal',
    title: 'e-Shram official portal',
    authority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'Central',
    url: 'https://eshram.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: REVIEWED_AT,
    status: 'verified',
    version: DATASET_VERSION,
    describes: 'Official destination for e-Shram information and user-controlled registration or profile actions.',
  },
  {
    id: 'eshram-grievance',
    title: 'e-Shram grievance management system',
    authority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'Central',
    url: 'https://gms.eshram.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: REVIEWED_AT,
    status: 'verified',
    version: DATASET_VERSION,
    describes: 'Official e-Shram grievance destination. Confirm the current route and instructions on the site.',
  },
  {
    id: 'labour-offerings',
    title: 'Ministry of Labour and Employment offerings',
    authority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'Central',
    url: 'https://www.labour.gov.in/offerings',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: REVIEWED_AT,
    status: 'verified',
    version: DATASET_VERSION,
    describes: 'Central ministry service and scheme directory; it does not verify a particular State/UT board route.',
  },
];

export const STATE_UTS = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands',
  'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
].map((name) => ({
  name,
  status: 'unverified',
  source: null,
  lastReviewedAt: REVIEWED_AT,
  version: DATASET_VERSION,
}));

export const WORKER_CATEGORIES = [
  { id: 'home-based', label: 'Home-based / piece-rate work', relatedPath: null },
  { id: 'street-vendor', label: 'Street vending', relatedPath: '/street-vendor-certificate' },
  { id: 'domestic', label: 'Domestic work', relatedPath: '/domestic-worker-welfare' },
  { id: 'casual-wage', label: 'Casual wage work', relatedPath: null },
  { id: 'platform-gig', label: 'Platform or gig work', relatedPath: '/gig-worker-registration-journey' },
  { id: 'construction', label: 'Construction work', relatedPath: '/construction-worker-welfare' },
  { id: 'other', label: 'Another or mixed occupation', relatedPath: null },
];

export const EVIDENCE_CATEGORIES = [
  { id: 'identity', label: 'Identity evidence category checked against the official process' },
  { id: 'occupation', label: 'Occupation or work evidence category checked against the official process' },
  { id: 'residence', label: 'Residence or jurisdiction evidence category checked against the official process' },
];

export const WORKFLOW_STAGES = [
  { id: 'central', label: 'Central registration information', sourceIds: ['eshram-objectives', 'eshram-faq', 'eshram-portal'] },
  { id: 'state', label: 'State/UT board or welfare enrolment', sourceIds: [] },
  { id: 'correction', label: 'Correction or grievance route', sourceIds: ['eshram-faq', 'eshram-grievance'] },
];
