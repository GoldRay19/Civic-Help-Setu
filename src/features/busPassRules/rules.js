export const categories = ['Student', 'Senior citizen', 'Disability', 'General'];
export const agencies = [
  { id: 'dtc', label: 'Delhi Transport Corporation (DTC)', area: 'Delhi · DTC services' },
  { id: 'mtc', label: 'Metropolitan Transport Corporation (MTC)', area: 'Chennai · MTC services' },
];
const dtc = {
  agencyId: 'dtc',
  agency: 'Delhi Transport Corporation (DTC)',
  area: 'Delhi · DTC services',
  url: 'https://dtc.delhi.gov.in/dtc/get-dtc-pass',
  channel: 'DTC pass section',
  renewal:
    'Ask the pass section about the final three days of validity and whether your pass type qualifies.',
  sourceAuthority: 'Delhi Transport Corporation, Government of NCT of Delhi',
  published: '2026-12-23',
  checked: '2026-12-26',
  effective: null,
  changes: [],
};
const mtc = {
  agencyId: 'mtc',
  agency: 'Metropolitan Transport Corporation (MTC)',
  area: 'Chennai · MTC services',
  url: 'https://mtcbus.tn.gov.in/',
  channel: null,
  renewal: null,
  sourceAuthority: 'Metropolitan Transport Corporation (Chennai) Limited, Government of Tamil Nadu',
  published: null,
  checked: '2026-12-26',
  effective: null,
  changes: [],
};

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

// Keep fee references with the exact product. Never infer renewal from a sales channel.
export const rules = [
  {
    ...dtc,
    category: 'Student',
    name: 'Student destination pass',
    group: 'School students seeking a destination-specific non-AC pass',
    fee: '₹100 non-AC',
    validity: 'Monthly',
    documents: ['School-attested form with photo'],
    caution: 'DTC also mentions on-site photography. Confirm which photo instruction applies.',
  },
  {
    ...dtc,
    category: 'Senior citizen',
    name: 'Senior all-route GLS',
    group: 'Delhi residents described as above 60 by DTC',
    fee: 'Listed monthly rider share ₹50 non-AC or ₹150 AC after government contribution',
    validity: 'Up to 12 months',
    documents: [
      'Age proof',
      'Delhi residence proof',
      'Pass form attested by a gazetted officer, MLA or MP',
    ],
    changes: [
      {
        date: '2011-10-01',
        note: 'DTC lists removal of the senior income limit. This date applies only to that condition.',
      },
    ],
  },
  {
    ...dtc,
    category: 'Disability',
    name: 'Disability pass',
    group: 'Applicants in the DTC-published Divyangjan pass categories',
    fee: 'Listed as free',
    validity: 'Annual',
    documents: [
      'DTC lists proof of Delhi residence and disability proof; its Citizen Charter also names a Government Hospital/SDM certificate or UDID card as proof options.',
    ],
    additionalSources: [
      {
        label: 'DTC Citizen Charter · Divyangjan document and pass details',
        url: 'https://dtc.delhi.gov.in/dtc/citizen-charter',
      },
    ],
  },
  {
    ...dtc,
    category: 'General',
    name: 'General all-route GLS',
    group: 'Regular travellers on DTC general services',
    fee: 'Monthly ₹800 non-AC or ₹1,000 AC',
    validity: 'One to six months',
    documents: ['Prescribed DTC application form'],
  },
  {
    ...mtc,
    category: 'Student',
    name: 'College point-to-point concession',
    url: 'https://mtcbus.tn.gov.in/Home/students/14',
    group: 'College students using the institution-administered concession',
    fee: '50% concession · exact fare depends on journey',
    validity: 'Monthly card',
    channel: 'Educational institution for the first month of the academic year',
    renewal: 'For later months use MTC sales counters on the dates printed on the student ID.',
    documents: ['Institution concession application form'],
    renewalDocuments: ['Student ID showing renewal dates'],
    caution: 'The separate free student scheme has different coverage.',
  },
  {
    ...mtc,
    category: 'Senior citizen',
    name: 'Senior citizen tokens',
    area: 'Chennai city limits · depot linked to address',
    url: 'https://mtcbus.tn.gov.in/Home/senior_citizen/18',
    group: 'Chennai city residents · agency lists age 60',
    fee: 'Free tokens',
    channel: 'Nearby depot or terminus matching address proof',
    documents: ['Ration card for address', 'Aadhaar card for age', 'Two passport-size photographs'],
  },
  {
    ...mtc,
    category: 'Disability',
    name: 'Visual impairment concession',
    url: 'https://mtcbus.tn.gov.in/Home/concblind/16',
    group:
      'People recommended by the District Rehabilitation Officer; MTC lists 40%–69% for point-to-point and 70%–100% for all-route travel except AC buses',
    channel: 'Tamil Nadu e-Sevai',
    documents: ['District rehabilitation officer recommendation'],
    caution:
      'The listed bands are from MTC’s page. Confirm the current route, supporting records and travel conditions with MTC or e-Sevai before applying.',
  },
  {
    ...mtc,
    category: 'General',
    name: 'Diamond monthly travel ticket',
    url: 'https://mtcbus.tn.gov.in/Home/travelasyou/11e',
    group: 'Regular passengers including AC riders, excluding lift services and charter trips',
    fee: '₹2,000',
    validity: 'One month from purchase via app',
    channel: 'Chennai One app',
    documents: [],
    caution:
      'MTC lists an MTC identity card for travel. Application proof requirements are unverified.',
    effective: '2025-11-27',
    changes: [
      {
        date: '2025-11-27',
        note: 'Chennai One digital Diamond pass launched. Date refers to app availability only.',
      },
    ],
  },
];

export function sourceStatus(rule, today = new Date().toISOString().slice(0, 10)) {
  const valid = (date) =>
    typeof date === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date;
  if (
    !valid(today) ||
    !valid(rule.checked) ||
    rule.checked > today ||
    (rule.effective !== null && !valid(rule.effective)) ||
    (rule.published !== null && (!valid(rule.published) || rule.published > today))
  )
    return 'Unverified dates';
  if (!rule.agency || !rule.sourceAuthority || !rule.area || !isHttpsUrl(rule.url))
    return 'Incomplete source record';
  if (rule.effective > today) return 'Future notice';
  if (rule.expires && (!valid(rule.expires) || rule.expires < today))
    return 'Expired or invalid notice';
  if (Date.parse(today) - Date.parse(rule.checked) >= 90 * 86400000) return 'Outdated source';
  return rule.effective ? 'Dated listing' : 'Effective date unverified';
}

export function checklist(rule, renewal, boundaryChanged, today) {
  const items = [];
  if (sourceStatus(rule, today) !== 'Dated listing')
    items.push('Confirm the current notice and fee with the agency.');
  if (boundaryChanged)
    items.push(
      'Confirm both stops, residence and responsible agency again before relying on earlier coverage.',
    );
  if (renewal)
    items.push('Check current pass expiry and whether renewal or a fresh application is needed.');
  const channel = renewal ? rule.renewal : rule.channel;
  items.push(
    channel ||
      (renewal
        ? 'Renewal channel unavailable in the official source. Ask the issuer where and when to renew.'
        : 'Application channel unavailable in the official source. Ask the issuer where to apply.'),
  );
  const docs = renewal ? rule.renewalDocuments : rule.documents;
  if (!docs?.length) items.push('Request the current document list from the issuing agency.');
  for (const doc of docs || []) items.push('Prepare for agency review · ' + doc);
  if (renewal && !docs)
    for (const doc of rule.documents) items.push('Ask if still required · ' + doc);
  items.push('Verify validity, any fee and route or service-class restrictions before paying.');
  return items;
}
