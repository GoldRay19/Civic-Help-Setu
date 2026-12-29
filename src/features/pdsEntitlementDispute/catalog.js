// Navigation references only. A catalogue version is not a statutory notice version.
const checked = '2026-07-18';
export const CATALOG_VERSION = '1.0.0';
export const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam',
  'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];
export const ISSUES = [
  { id: 'correction', label: 'Correct a ration-card record' },
  { id: 'household', label: 'Add, remove or split household members' },
  { id: 'portability', label: 'Ration portability failed' },
  { id: 'denial', label: 'Transaction denied or quantity disputed' },
  { id: 'grievance', label: 'Follow up or escalate a grievance' },
];

function source(id, title, authority, jurisdiction, state, url, scope, district = '') {
  return {
    id, title, issuingAuthority: authority, jurisdiction, state, district,
    sourceUrl: url, version: 1, publicationDate: null, effectiveDate: null,
    lastVerifiedAt: checked, freshnessWindowDays: 180, verificationStatus: 'verified',
    officialStatement: scope, generalGuidance: '', limitations: 'Navigation reference only. Confirm current procedures with the authority.',
  };
}

export const SOURCES = [
  source('PDS-NAT-DIRECTORY', 'State/UT Food Portals', 'Department of Food and Public Distribution, NFSA', 'national', 'India',
    'https://www.nfsa.gov.in/portal/State_Food_Portals', 'Directory of State and UT food portals.'),
  source('PDS-NAT-FAQ', 'Food and public distribution FAQs', 'Department of Food and Public Distribution', 'national', 'India',
    'https://dfpd.gov.in/faqs/en', 'Explains portability and the district grievance and State Food Commission mechanisms.'),
  source('PDS-MH-GRIEVANCE', 'Grievance Redressal', 'Maharashtra Food, Civil Supplies and Consumer Protection Department', 'state', 'Maharashtra',
    'https://mahafood.gov.in/en/grievance-redressal/', 'Maharashtra grievance information and official channels.'),
  source('PDS-MH-DIRECTORY', 'Maharashtra food portal directory entry', 'Department of Food and Public Distribution, NFSA', 'state', 'Maharashtra',
    'https://nfsa.gov.in/state/mh', 'Lists Maharashtra food department and grievance portals.'),
  source('PDS-DL-PDS', 'Public Distribution System', 'Delhi Department of Food Supplies and Consumer Affairs', 'state', 'Delhi',
    'https://fsd.delhi.gov.in/fs/public-distribution-system-0', 'Delhi public distribution and grievance information.'),
  source('PDS-UP-DIRECTORY', 'Uttar Pradesh food portal directory entry', 'Department of Food and Public Distribution, NFSA', 'state', 'Uttar Pradesh',
    'https://nfsa.gov.in/State/UP', 'Lists Uttar Pradesh food and grievance portals.'),
  source('PDS-TN-DIRECTORY', 'Tamil Nadu food portal directory entry', 'Department of Food and Public Distribution, NFSA', 'state', 'Tamil Nadu',
    'https://www.nfsa.gov.in/State/TN', 'Lists Tamil Nadu food department information.'),
  source('PDS-KA-DIRECTORY', 'Karnataka food portal directory entry', 'Department of Food and Public Distribution, NFSA', 'state', 'Karnataka',
    'https://nfsa.gov.in/State/KA', 'Lists Karnataka food and grievance portals.'),
  source('PDS-KA-KALABURAGI', 'Aahara (Food and Civil Supplies)', 'Kalaburagi District Administration', 'district', 'Karnataka',
    'https://kalaburagi.nic.in/en/service/aahara-food-and-civil-supplies/', 'District service information for ration-card and distribution grievances.', 'Kalaburagi'),
  source('PDS-KA-HASSAN', 'Food, Civil Supplies and Consumer Affairs Department', 'Hassan District Administration', 'district', 'Karnataka',
    'https://hassan.nic.in/en/food-civil-supplies-and-consumer-affairs-department/', 'District food-supply office information.', 'Hassan'),
];
export const DISTRICTS = { Karnataka: ['Kalaburagi', 'Hassan'] };
