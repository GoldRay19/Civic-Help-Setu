export const AGRI_PROCUREMENT_SCHEMA_VERSION = 'agri-procurement-dispute/v1';
export const AGRI_PROCUREMENT_LAST_VERIFIED = '2026-12-25';
export const AGRI_SOURCE_REVIEW_DAYS = 180;

export const AGRI_STATES_UTS = Object.freeze([
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh',
  'Lakshadweep', 'Puducherry',
]);

export const PROCUREMENT_CHANNELS = Object.freeze([
  { id: 'regulated-market', labelKey: 'agriProcurement.channels.regulatedMarket' },
  { id: 'public-procurement', labelKey: 'agriProcurement.channels.publicProcurement' },
  { id: 'private-buyer', labelKey: 'agriProcurement.channels.privateBuyer' },
  { id: 'unknown', labelKey: 'agriProcurement.channels.unknown' },
]);

export const PROCUREMENT_DISPUTE_TYPES = Object.freeze([
  { id: 'weighment', labelKey: 'agriProcurement.types.weighment' },
  { id: 'quality', labelKey: 'agriProcurement.types.quality' },
  { id: 'deduction', labelKey: 'agriProcurement.types.deduction' },
  { id: 'payment', labelKey: 'agriProcurement.types.payment' },
  { id: 'records', labelKey: 'agriProcurement.types.records' },
]);

export const PROCUREMENT_EVIDENCE = Object.freeze([
  { id: 'procurement-or-auction-slip', label: 'Procurement, auction, or lot slip' },
  { id: 'weighment-record', label: 'Weighment slip or receipt' },
  { id: 'quality-record', label: 'Quality, grading, or assaying record' },
  { id: 'deduction-record', label: 'Written deduction or rejection explanation' },
  { id: 'payment-record', label: 'Payment statement or receipt' },
  { id: 'written-communication', label: 'Written communication or acknowledgement' },
]);

const history = (note) => [{ version: 1, changedAt: AGRI_PROCUREMENT_LAST_VERIFIED, note }];

export const AGRI_PROCUREMENT_SOURCES = Object.freeze([
  {
    id: 'enam-trader-information', schemaVersion: AGRI_PROCUREMENT_SCHEMA_VERSION, version: 1,
    title: 'e-NAM trader information', issuingAuthority: 'National Agriculture Market (e-NAM), Government of India',
    jurisdiction: 'India; e-NAM platform information with state/market context', authorityLevel: 'central-platform-guidance',
    sourceType: 'official-platform-guidance', channels: ['regulated-market'],
    publicationDate: null, effectiveDate: null, lastVerifiedAt: AGRI_PROCUREMENT_LAST_VERIFIED,
    canonicalUrl: 'https://enam.gov.in/stakeholders-Involved/traders', status: 'active-reference',
    ruleType: 'official guidance',
    summary: 'The page describes e-NAM trader registration, says there is no fee for registration on e-NAM, lists a trading licence among registration documents, and describes electronic transparent bidding. These statements apply to e-NAM platform context only.',
    scopeNote: 'Does not establish a state trader-licence fee, every local market procedure, or the result of a procurement dispute.',
    changeHistory: history('Added the official e-NAM trader page with platform-only scope. Publication/effective date not stated on the page.'),
  },
  {
    id: 'enam-market-integration-faq', schemaVersion: AGRI_PROCUREMENT_SCHEMA_VERSION, version: 1,
    title: 'e-NAM frequently asked questions', issuingAuthority: 'National Agriculture Market (e-NAM), Government of India',
    jurisdiction: 'India; participating physical market context', authorityLevel: 'central-platform-guidance',
    sourceType: 'official-platform-guidance', channels: ['regulated-market'],
    publicationDate: null, effectiveDate: null, lastVerifiedAt: AGRI_PROCUREMENT_LAST_VERIFIED,
    canonicalUrl: 'https://enam.gov.in/resources/faqs-of-enam', status: 'active-reference',
    ruleType: 'official guidance',
    summary: 'The FAQ describes e-NAM as an online network connected to physical markets and notes state-act customization. It does not set a universal local procedure.',
    scopeNote: 'Use the selected market’s current notice and state rule source for local steps; do not silently generalize the FAQ.',
    changeHistory: history('Added a scoped official platform reference. Publication/effective date not stated on the page.'),
  },
  {
    id: 'cpgrams-public-grievance', schemaVersion: AGRI_PROCUREMENT_SCHEMA_VERSION, version: 1,
    title: 'CPGRAMS public grievance portal — scope information',
    issuingAuthority: 'Department of Administrative Reforms and Public Grievances, Government of India',
    jurisdiction: 'India; grievances against government organizations, subject to portal scope',
    authorityLevel: 'central-public-grievance-platform', sourceType: 'official-public-grievance-information',
    channels: ['public-procurement'], publicationDate: null, effectiveDate: null,
    lastVerifiedAt: AGRI_PROCUREMENT_LAST_VERIFIED, canonicalUrl: 'https://pgportal.gov.in/Home/AboutUs',
    status: 'active-reference', ruleType: 'official guidance',
    summary: 'The portal says it accepts grievances against government organizations and routes them to the concerned ministry, department, or state government. The portal states its own exclusions; users must check current scope before choosing it.',
    scopeNote: 'Not a general dispute forum for private buyers or a guarantee of a particular outcome. This workspace does not lodge a CPGRAMS grievance.',
    changeHistory: history('Added the official portal scope page. Publication/effective date not stated; portal showed a current update when checked.'),
  },
  {
    id: 'fci-cmr-rice-miller-notice', schemaVersion: AGRI_PROCUREMENT_SCHEMA_VERSION, version: 1,
    title: 'FCI public notice for rice millers delivering custom-milled rice',
    issuingAuthority: 'Food Corporation of India, Government of India',
    jurisdiction: 'India; FCI custom-milled rice (CMR) rice-miller grievance scope only',
    authorityLevel: 'central-procurement-agency', sourceType: 'official-public-notice',
    channels: ['public-procurement'], publicationDate: null, effectiveDate: null,
    lastVerifiedAt: AGRI_PROCUREMENT_LAST_VERIFIED,
    canonicalUrl: 'https://fci.gov.in/admin/storage/ckeditor/%283%29_Public_Notice_1711517581.pdf',
    status: 'historical-scope-reference', ruleType: 'official notice; narrowly scoped',
    summary: 'This FCI notice describes a grievance channel for rice millers delivering custom-milled rice to FCI. It limits the helpline to that group and directs other FCI stakeholders to their respective grievance authority. The notice does not establish that the channel is still operating.',
    scopeNote: 'Not a farmer/MSP procurement route. Confirm the channel is current with FCI before relying on it; do not use it for a farmer procurement dispute unless the situation matches the notice.',
    changeHistory: history('Added the official FCI notice and preserved its CMR rice-miller-only limitation. Publication/effective date not stated in extracted notice text.'),
  },
]);

export const PROCUREMENT_WORKFLOW_STATES = Object.freeze({
  draft: 'Draft in this page session',
  prepared: 'Summary prepared for user review',
  'user-marked-contacted': 'User marked an external contact as made (not verified)',
  'response-recorded': 'User recorded a response (not verified)',
  'closed-by-user': 'User marked the private worksheet closed',
});

export const PROCUREMENT_EVENT_TYPES = Object.freeze([
  'Procurement or auction', 'Weighment', 'Quality assessment', 'Deduction or rejection',
  'Payment', 'Contact or acknowledgement', 'Response', 'Other user note',
]);
