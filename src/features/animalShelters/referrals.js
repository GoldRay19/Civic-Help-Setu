import { needsReview } from '../../components/veterinary/directory.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

export const areas = {
  unsure: 'Delhi · boundary unclear',
  mcd: 'Municipal Corporation of Delhi (MCD)',
  ndmc: 'New Delhi Municipal Council (NDMC)',
  other: 'Outside these areas',
};

function source(authority, url) {
  return { authority, url, checked: '2026-12-30', reviewDays: 90 };
}

const department = 'https://development.delhi.gov.in/development/';
const shelters = source('Delhi Development Department · Gosadans',
  department + 'additional-activity');
export const scheme = source('Delhi Planning Department · Gaushala scheme 2026–27 (PDF)',
  'https://delhiplanning.delhi.gov.in/sites/default/files/Planning/2026-27/2026-27/vol_i_2026-27_updated.pdf#page=17');
const spca = source('Delhi Development Department · SPCA',
  department + 'delhi-society-prevention-cruelity-animal-spcaboard');
export const rescueGuide = source('Delhi Development Department · SPCA rescue procedure (PDF)',
  'https://development.delhi.gov.in/sites/default/files/inline-files/1_particulars_of_organization_1.pdf#page=55');
export const wildlife = source('Delhi Forest Department · wildlife rescue',
  'https://wildliferescue.eforest.delhi.gov.in/index.aspx');

export const entries = [
  {
    id: 'spca', area: 'delhi', type: 'Rescue', name: 'Delhi SPCA control room',
    phone: '011-23972805', source: spca,
    detail: 'Report a sick or injured animal on the road. Ask whether a trained team can attend and how to follow up.',
  },
  {
    id: 'mcd-control', area: 'mcd', type: 'Rescue', name: 'MCD veterinary control rooms',
    phone: '155305', source: source('MCD · zone numbers (PDF)',
      'https://mcdonline.nic.in/portal/downloadFile/contact_details_of_control_rooms_2412060201551255.pdf#page=1'),
    detail: 'For dogs, monkeys or stray cattle, ask the central control room for the responsible zone and a rescue referral. The notice lists alternate zone numbers.',
  },
  {
    id: 'ndmc-control', area: 'ndmc', type: 'Rescue', name: 'NDMC public health desk',
    phone: '011-23348300', source: source('NDMC · public health services',
      'https://ndmc.gov.in/departments/public_health_other_serv.aspx'),
    detail: 'Report stray dog, cattle or monkey concerns and ask for a rescue referral. The council also lists a second line on its services page.',
  },
  {
    id: 'tis-vet', area: 'delhi', type: 'Veterinary care', name: 'Government Veterinary Hospital, Tis Hazari',
    phone: '011-23967555', source: source('Delhi Development Department · emergency veterinary care',
      department + '24-x-7-emergency-services-veterinary-hospital-tis-hazari'),
    detail: 'Near Pul Mithai. Call the animal care helpline for emergency treatment advice for animals or birds. Confirm transport with a responder.',
  },
  {
    id: 'moti-bagh', area: 'ndmc', type: 'Veterinary care', name: 'NDMC Veterinary Hospital, Moti Bagh',
    phone: '011-24672161', source: source('NDMC · veterinary hospital',
      'https://ndmc.gov.in/services/vetenary_clinic.aspx'),
    detail: 'Shantipath Road, near the National Railway Museum. Call to confirm outpatient care for a sick or injured animal.',
  },
  {
    id: 'mcd-complaint', area: 'mcd', type: 'Complaint', name: 'MCD citizen complaints',
    phone: '155305', source: source('MCD · complaint portal', 'https://mcdonline.nic.in/portal/feedback'),
    detail: 'Use the complaint link on the feedback page or MCD311 to report an unresolved municipal issue. Keep your reference for follow-up.',
  },
  {
    id: 'ndmc-complaint', area: 'ndmc', type: 'Complaint', name: 'NDMC complaints',
    phone: '1533', source: source('NDMC · complaints', 'https://www.ndmc.gov.in/complaints.aspx'),
    detail: 'Call or use the NDMC 311 app to lodge a complaint. Quote any earlier reference and request a status update.',
  },
  {
    id: 'spca-darya', area: 'delhi', type: 'Shelter', name: 'Delhi SPCA infirmary',
    site: 'Darya Ganj', phone: null, source: spca,
    detail: 'Care and shelter for sick or injured animals. Check referral requirements with the Delhi SPCA control room under Rescue.',
  },
  ...[
    ['manav', 'Manav Gosadan', 'Rewla Khanpur', 3488],
    ['gopal', 'Gopal Gosadan', 'Harevali', 3270],
    ['dabar', 'Dabar Hare Krishna Gaushala', 'Surhera', 5232],
    ['shree-krishna', 'Shree Krishna Goshala', 'Sultanpur Dabas', 7848],
  ].map(([id, name, site, maximum]) => ({
    id, name, site, area: 'delhi', type: 'Shelter', phone: null, source: shelters,
    detail: 'Agricultural cattle only. Ask the local authority about referral before arranging any transfer.',
    capacity: { status: 'verified', maximum },
  })),
];

export function officialUrl(record) {
  const url = safeHttpUrl(record?.url);
  return /^https:\/\/(?:development\.delhi\.gov\.in|delhiplanning\.delhi\.gov\.in|wildliferescue\.eforest\.delhi\.gov\.in|(?:www\.)?ndmc\.gov\.in|mcdonline\.nic\.in)\//.test(url) ? url : '';
}

export function isCurrent(record, now) {
  return Boolean(officialUrl(record)) && record.reviewDays === 90 && !needsReview(record, now);
}

export function contact(entry, now) {
  const digits = typeof entry.phone === 'string' && entry.phone.replace(/[ -]/g, '');
  if (!isCurrent(entry.source, now) || !/^(?:011\d{8}|155305|1533)$/.test(digits)) return null;
  return 'tel:' + digits;
}

export function verifiedMaximum(entry, now) {
  const { status, maximum } = entry.capacity ?? {};
  return entry.type === 'Shelter' && status === 'verified' && isCurrent(entry.source, now)
    && Number.isSafeInteger(maximum) && maximum >= 0 ? maximum : null;
}

// The planning scheme uses alternate spellings for the same cattle shelters.
const normalise = text => text.toLowerCase().replace(/[^a-z0-9]/g, '')
  .replace('gausadan', 'gosadan').replace('dabur', 'dabar')
  .replace('shreekrishangaushala', 'shreekrishnagoshala');

// Review before filtering so a conflicting record cannot reappear in another area.
// A shared switchboard alone does not identify a duplicate organisation.
export function reviewDirectory(records) {
  const seen = new Map();
  const review = new Set();
  for (const entry of records) {
    const keys = ['id:' + entry.id, [normalise(entry.name), normalise(entry.site ?? ''), entry.type].join('|')];
    for (const key of keys) {
      if (seen.has(key)) {
        review.add(seen.get(key));
        review.add(entry);
      }
      seen.set(key, entry);
    }
  }
  return { published: records.filter(entry => !review.has(entry)), review: [...review] };
}

export function referrals(records, area, type) {
  if (!Object.hasOwn(areas, area) || area === 'other') return [];
  return records.filter(entry =>
    (area === 'unsure' || entry.area === 'delhi' || entry.area === area) &&
    (!type || entry.type === type));
}
