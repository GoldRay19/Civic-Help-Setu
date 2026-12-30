import { safeHttpUrl, safeTelHref } from '../../utils/safeContent.js';

// Public source checks are independent of a facility's live availability.
const checked = '2026-12-24';
const kerala = 'Kerala Animal Husbandry Department';
const ahd = 'https://ahd.kerala.gov.in/en/';
const districtDirectory = 'https://ahd.kerala.gov.in/images/pdf/DIRECTORY__OF_OFFICERS.pdf';
const mobile = ahd + 'mobile-veterinary-unit/';
const delhi = 'Delhi Development Department';
const unknown = 'Confirm directly with the provider.';

export const places = {
  surguja: 'Chhattisgarh · Surguja',
  tis: 'Delhi · Tis Hazari',
  ghitorni: 'Delhi · Ghitorni',
  kollam: 'Kerala · Kollam',
  kottayam: 'Kerala · Kottayam',
  alappuzha: 'Kerala · Alappuzha',
};
export const observations = {
  welfare: 'Animal welfare concern',
  illness: 'Unusual illness observed',
  access: 'Service or access issue',
  listing: 'Listing needs verification',
};

export function validObservation(body) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).length === 2 &&
    typeof body.place === 'string' && Object.hasOwn(places, body.place) &&
    typeof body.kind === 'string' && Object.hasOwn(observations, body.kind);
}

function source(authority, url, reviewDays = 90) {
  return { authority, url, checked, reviewDays };
}

function reviewed(authority, url) {
  return { ...source(authority, url), checked: '2026-12-30' };
}

export function needsReview(record, now = Date.now()) {
  const checkedAt = Date.parse(record.checked + 'T00:00:00Z');
  if (!Number.isFinite(checkedAt) || new Date(checkedAt).toISOString().slice(0, 10) !== record.checked) return true;
  const age = Math.floor((now - checkedAt) / 86400000);
  return !Number.isInteger(record.reviewDays) || age < 0 || age >= record.reviewDays;
}

// Scope is independent of translated labels. Delhi entries are localities.
const regions = {
  surguja: 'chhattisgarh', tis: 'delhi', ghitorni: 'delhi',
  kollam: 'kerala', kottayam: 'kerala', alappuzha: 'kerala',
};

export const reportingSource = reviewed('India Code · Animal disease reporting, section 4',
  'https://www.indiacode.nic.in/bitstream/123456789/4228/1/THE_PREVENTION_AND_CONTROL_OF_INFECTIOUS_AND_CONTAGIOUS_DISEASES_IN_ANIMALS_ACT_2009.pdf#page=4');
export const programmeSource = reviewed('Government of India · livestock health and vaccination',
  'https://www.pib.gov.in/FactsheetDetails.aspx?ModuleId=16&NoteId=151221&id=151221&lang=1&reg=5');

export const terms = [
  ['Veterinary hospital', 'पशु चिकित्सालय', 'മൃഗാശുപത്രി'],
  ['Mobile veterinary service', 'चल पशु चिकित्सा सेवा', 'സഞ്ചരിക്കുന്ന മൃഗചികിത്സാ സേവനം'],
  ['Report animal disease', 'पशु रोग की सूचना दें', 'മൃഗരോഗം അറിയിക്കുക'],
  ['Emergency', 'आपात स्थिति', 'അടിയന്തരാവസ്ഥ'],
  ['Vaccination', 'टीकाकरण', 'പ്രതിരോധ കുത്തിവയ്പ്പ്'],
];

const services = [
  {
    name: 'Government Veterinary Hospital, Zorawar Singh Marg',
    type: 'Hospital', place: 'tis', scope: 'Emergency veterinary care for animals and birds.',
    hours: '24 hours, every day', referral: unknown,
    purpose: 'Emergency care', phone: '011-23967555', region: 'delhi',
    source: reviewed(delhi, 'https://development.delhi.gov.in/development/24-x-7-emergency-services-veterinary-hospital-tis-hazari'),
  },
  {
    name: 'Veterinary Dispensary, Ghitorni', place: 'ghitorni', type: 'Dispensary',
    scope: 'Directory listing only. Confirm treatments and species accepted.',
    hours: unknown, referral: unknown,
    source: reviewed(delhi, 'https://development.delhi.gov.in/sites/default/files/inline-files/directory_of_officers_and_employees.pdf#page=4'),
  },
  ...[
    ['Hospital', 'Veterinary Hospital, Anchalummoodu'],
    ['Dispensary', 'Veterinary Dispensary, Kannettil'],
  ].map(([type, name]) => ({
    type, name, place: 'kollam', scope: 'District directory listing. Confirm current operation and treatments.',
    hours: unknown, referral: unknown, source: reviewed(kerala, ahd + 'kollam/'),
  })),
  ...[
    ['kollam', 'Kollam', '0474-2795076'],
    ['kottayam', 'Kottayam', '0481-2564623'],
    ['alappuzha', 'Alappuzha', '0477-2252285'],
  ].map(([place, district, phone]) => ({
    name: 'District Veterinary Centre, ' + district, type: 'District centre', place, phone,
    purpose: 'Local veterinary enquiries', scope: 'Ask for the local veterinarian or a referral.',
    hours: unknown, referral: unknown, source: reviewed(kerala, districtDirectory),
  })),
  {
    name: 'Delhi Animal Husbandry Unit', type: 'Department', place: 'delhi',
    phone: '011-23890318', purpose: 'Department enquiries',
    scope: 'Ask which Veterinary Officer covers the location of the animals.',
    hours: unknown, referral: unknown,
    source: reviewed(delhi, 'https://development.delhi.gov.in/development/animal-husbandry-unit'),
  },
  {
    name: 'Kerala mobile veterinary units', type: 'Mobile unit', place: 'kerala',
    scope: 'Field care for livestock farmers. Confirm charges and whether your animal is covered.',
    hours: 'Dispatch times unverified', referral: 'Request a unit through the Kerala livestock call centre.',
    source: reviewed(kerala, mobile),
  },
  {
    name: 'Kerala livestock call centre', type: 'Helpline', place: 'kerala',
    purpose: 'Mobile veterinary requests', phone: '1962',
    scope: 'Toll-free coordination for mobile veterinary services. Confirm coverage and dispatch directly.',
    hours: '24 hours, every day', referral: unknown, source: reviewed(kerala, mobile),
  },
];

export const types = [...new Set(services.map(item => item.type))];
export function findServices(place, type, records = services) {
  if (place && !Object.hasOwn(places, place)) return [];
  return records.filter(item =>
    (!type || item.type === type) &&
    (!place || item.place === place || item.place === regions[place]));
}

export function serviceArea(item) {
  return places[item.place] || { kerala: 'Kerala · statewide', delhi: 'Delhi' }[item.place];
}

// A dated directory entry is never proof that a facility is open right now.
export function serviceDetails(item, now = Date.now()) {
  if (item.closed) return { warning: 'Closed. Choose another provider.' };
  const url = safeHttpUrl(item.source?.url);
  if (!/^https:\/\/(ahd\.kerala\.gov\.in|development\.delhi\.gov\.in)\//.test(url) ||
      item.source.accessUnconfirmed || needsReview(item.source, now)) {
    return { warning: 'Availability unverified. Check with the local animal husbandry office.' };
  }
  return { hours: item.hours || unknown, referral: item.referral || unknown,
    phone: safeTelHref(item.phone) ? item.phone : null };
}

export function contactList(area, records = services, now = Date.now()) {
  if (area && !Object.hasOwn(places, area)) return [];
  return records.filter(item => (!area || item.place === area || item.place === regions[area] ||
    item.region === regions[area]) && serviceDetails(item, now).phone);
}

export const reportingAdvice = 'Contact a government veterinarian promptly about suspected livestock disease. If you are responsible for an animal and suspect a disease listed under India’s 2009 animal disease control law, report it to the Village Officer or village panchayat in charge. Ask the local animal husbandry office for the responsible officer if the jurisdiction is unclear.';

export function offlineText(area, contacts) {
  return [
    'Public veterinary contacts · ' + (places[area] || 'All covered areas'),
    'For immediate danger, contact the nearest emergency veterinary hospital.',
    reportingAdvice, reportingSource.authority + ' · Checked ' + reportingSource.checked, reportingSource.url,
    'Numbers are published contacts. Confirm service directly. Recheck after 90 days from each source check.',
    ...contacts.map(item => [
      serviceArea(item) + ' · ' + item.name,
      item.purpose + ' · ' + item.phone,
      item.source.authority + ' · Checked ' + item.source.checked,
      item.source.url,
    ].join('\n')),
  ].join('\n\n');
}

export const notices = [
  {
    places: ['surguja'], date: '2026-12-03', title: 'Surguja · Sakalo, Ambikapur',
    kind: 'district', status: 'Official district notice',
    summary: 'The district published an avian influenza zone declaration following a positive finding. Confirm any changes with the district before acting.',
    source: source('Surguja District Administration', 'https://surguja.gov.in/en/document/following-an-investigation-into-avian-influenza-a-positive-report-has-been-received-consequently-the-area-within-a-1-kilometer-radius-of-the-government-poultry-farm-in-sakalo-ambikapur-is-declare/', 7),
  },
  {
    places: ['kollam'], date: '2026-12-22', title: 'Kollam · Chadayamangalam',
    kind: 'broadcast', status: 'Public broadcaster report',
    summary: 'Akashvani reported laboratory confirmation of avian influenza. A district order has not been verified here.',
    source: source('Akashvani News', 'https://newsonair.gov.in/bird-flu-confirmed-in-kollam-district-of-keralam/', 7),
  },
  {
    places: ['alappuzha', 'kottayam'], date: '2021-01-06', title: 'Alappuzha and Kottayam',
    kind: 'archive', status: 'Archived government confirmation',
    summary: 'The ministry reported avian influenza in ducks in January 2021. This archive cannot establish current conditions.',
    source: source('Ministry of Health and Family Welfare via PIB', 'https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=1686569&lang=2&reg=48', 7),
  },
];

export const welfareSource = source('Animal Welfare Board of India · police handbook',
  'https://awbi.gov.in/uploads/regulations/174073569382IO_HandBook_compressed.pdf#page=9');
export const vaccineSource = source('Chandigarh Animal Husbandry Department · Form A',
  'https://chandigarh.gov.in/sites/default/files/documents/citizen_charter_ahus.pdf#page=27');
export const checklist = [
  'Compare the animal description with your certificate.',
  'Check the vaccination date, disease and validity period.',
  'Check the vaccine type, batch details and expiry date.',
  'Check the veterinarian’s certification and registration details.',
  'Ask your vet which records and follow-up dates apply to your animal.',
];
