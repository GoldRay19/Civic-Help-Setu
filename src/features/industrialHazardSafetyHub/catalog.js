// Official pages are navigation references. Null publication dates mean the page does not publish one.
const checked = '2026-07-18';
export const SOURCES = {
  emergency: { title: 'Dial 112 Emergency Response Support System', authority: 'Ministry of Home Affairs', geography: 'India', url: 'https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss', published: null, verified: checked, version: 'Web page' },
  directory: { title: 'Government directory', authority: 'National Portal of India', geography: 'India', url: 'https://www.india.gov.in/directory', published: null, verified: checked, version: 'Web page' },
  mpcb: { title: 'Pollution complaints FAQ', authority: 'Maharashtra Pollution Control Board', geography: 'Maharashtra', url: 'https://mpcb.gov.in/en/faq', published: null, verified: checked, version: 'Web page' },
  tnpcb: { title: 'Pollution complaint help desk', authority: 'Tamil Nadu Pollution Control Board', geography: 'Tamil Nadu', url: 'https://www.tnpcb.gov.in/helpdesk.php', published: null, verified: checked, version: 'Web page' },
  delhi: { title: 'Directorate of Industrial Safety and Health', authority: 'Delhi Labour Department', geography: 'Delhi', url: 'https://labour.delhi.gov.in/labour/directorate-industrial-safety-and-health', published: null, verified: checked, version: 'Web page' },
  maDistrict: { title: 'Key disaster management institutions', authority: 'Maharashtra State Disaster Management Authority', geography: 'Maharashtra', url: 'https://sdma.maharashtra.gov.in/en/key-disaster-management-institutions-in-the-maharashtra/', published: null, verified: checked, version: 'Web page' },
  upDistrict: { title: 'About district disaster management authorities', authority: 'Uttar Pradesh State Disaster Management Authority', geography: 'Uttar Pradesh', url: 'https://www.sdma.up.gov.in/public/about-ddma', published: null, verified: checked, version: 'Web page' },
  maDish: { title: 'Directorate of Industrial Safety and Health', authority: 'Maharashtra Labour Department', geography: 'Maharashtra', url: 'https://labour.maharashtra.gov.in/en/allied-offices/directorate-of-industrial-safety-and-health', published: null, verified: checked, version: 'Web page' },
  mumbai: { title: 'Disaster Management Department', authority: 'Brihanmumbai Municipal Corporation', geography: 'Mumbai municipal area, Maharashtra', url: 'https://dm.mcgm.gov.in/home', published: null, verified: checked, version: 'Web page' },
};

export const REGIONS = ['Maharashtra', 'Tamil Nadu', 'Delhi', 'Uttar Pradesh', 'Other or unknown'];
export const CONCERNS = ['Air, water or odour concern', 'Workplace safety concern', 'Public area concern', 'Unclear concern'];
export const STAGES = ['Preparing a report', 'Reported, awaiting response', 'Following up'];
export const LOCAL_AREAS = ['Mumbai municipal area', 'Other or unknown'];
export const ROUTES = {
  Maharashtra: { pollution: 'mpcb', workplace: 'maDish', district: 'maDistrict' },
  'Tamil Nadu': { pollution: 'tnpcb' },
  Delhi: { workplace: 'delhi' },
  'Uttar Pradesh': { district: 'upDistrict' },
};

export const CHECKLIST = [
  'Stay away from the affected area and follow official safety instructions.',
  'Note the approximate time and general area only if it is safe to do so.',
  'Describe only what you directly observed and mark uncertainty clearly.',
  'Keep any existing official acknowledgement privately.',
  'Check the linked authority page for its current reporting channel.',
];
