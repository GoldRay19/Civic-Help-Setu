import { sites, plan, contacts } from '../../components/shelterAccess/model.js';

export const districts = {
  chennai: {
    label: ['Chennai, Tamil Nadu', 'चेन्नई, तमिलनाडु'],
    authority: ['Greater Chennai Corporation', 'ग्रेटर चेन्नई निगम'],
    contact: 'https://chennai.nic.in/helpline/',
    source:
      'https://www.chennaicorporation.gov.in/gcc/pdf/Relief_Center_details.pdf#page=8',
    effective: '2025',
    verified: '2026-12-30',
  },
  balasore: {
    label: ['Balasore, Odisha', 'बालासोर, ओडिशा'],
    authority: [
      'Balasore district emergency control room',
      'बालासोर जिला आपात नियंत्रण कक्ष',
    ],
    contact: contacts,
    source: plan.split('#')[0],
    published: null,
    effective: '2025–26',
    verified: '2026-12-27',
  },
};
// The municipal roster describes design capacity, never current vacancies.
export const camps = Object.fromEntries([
  ...['bishnupur', 'baripada'].map((id) => [
    id,
    {
      name: sites[id].name,
      lat: sites[id].lat,
      lon: sites[id].lon,
      district: 'balasore',
      source: plan + sites[id].page,
    },
  ]),
  ...[
    ['70', '6', 'CGHSS School, Market Street, Chennai 600011', 500],
    ['77', '6', 'Division 77 Office Night Shelter, Old Slaughter House', 50],
    ['79', '7', 'Chennai Middle School, Gandhi Road, Oragadam', 300],
    ['83', '7', 'CPS & CHS School, NRS Road, Agraharam, Korattur', 300],
  ].map(([ward, zone, name, capacity]) => [
    'chennai' + ward,
    {
      name,
      ward,
      zone,
      capacity,
      district: 'chennai',
      source: districts.chennai.source,
    },
  ]),
]);
export const supplies = {
  water: ['Drinking water', 'पेयजल'],
  food: ['Food', 'भोजन'],
  sanitation: ['Sanitation', 'स्वच्छता'],
  charging: ['Charging', 'चार्जिंग'],
  aid: ['First aid', 'प्राथमिक उपचार'],
  toilet: ['Accessible toilets', 'सुगम शौचालय'],
  ramp: ['Ramps', 'रैंप'],
  sign: ['Sign language', 'सांकेतिक भाषा'],
  older: ['Older person support', 'बुज़ुर्ग सहायता'],
  disability: ['Disability support', 'दिव्यांग सहायता'],
  evacuation: ['Evacuation assistance', 'निकासी सहायता'],
};
export const bands = {
  unknown: ['Unknown', 'अज्ञात'],
  none: ['No places', 'जगह नहीं'],
  limited: ['Limited places', 'सीमित जगह'],
  available: ['Places available', 'जगह उपलब्ध'],
};
export const levels = {
  unknown: bands.unknown,
  yes: ['Available', 'उपलब्ध'],
  low: ['Limited', 'सीमित'],
  no: ['Unavailable', 'अनुपलब्ध'],
};
export const services = {
  roads: ['Roads', 'सड़कें'],
  transit: ['Public transport', 'सार्वजनिक परिवहन'],
  water: ['Water supply', 'जल आपूर्ति'],
  sanitation: ['Sanitation', 'स्वच्छता'],
  power: ['Electricity', 'बिजली'],
  health: ['Health services', 'स्वास्थ्य सेवाएँ'],
};
export const owners = {
  roads: ['Roads department', 'सड़क विभाग'],
  transit: ['Transport authority', 'परिवहन प्राधिकरण'],
  water: ['Water utility', 'जल विभाग'],
  sanitation: ['Municipal sanitation', 'नगर सफाई विभाग'],
  power: ['Electricity utility', 'विद्युत विभाग'],
  health: ['Public health department', 'स्वास्थ्य विभाग'],
  control: ['District control room', 'जिला नियंत्रण कक्ष'],
};
export const stages = {
  submitted: ['Community report · unverified', 'सामुदायिक सूचना · अपुष्ट'],
  verified: ['Disruption verified', 'बाधा सत्यापित'],
  referred: ['Referred to department', 'विभाग को भेजा गया'],
  acknowledged: ['Department acknowledged', 'विभाग ने पुष्टि की'],
  escalated: ['Escalated to district control room', 'जिला नियंत्रण कक्ष को भेजा'],
  resolved: ['Service restoration confirmed', 'सेवा बहाली की पुष्टि'],
};
export const transitions = {
  submitted: ['verified'],
  verified: ['referred', 'resolved'],
  referred: ['acknowledged', 'escalated', 'resolved'],
  acknowledged: ['escalated', 'resolved'],
  escalated: ['acknowledged', 'resolved'],
  resolved: [],
};

export const categories = {
  missing: ['Missing supplies', 'सामग्री की कमी'],
  urgent: ['Urgent service gap', 'ज़रूरी सेवा बाधित'],
  blocked: ['Blocked access', 'बंद प्रवेश'],
  unsafe: ['Unsafe conditions', 'असुरक्षित स्थिति'],
};
export const zones = {
  entry: ['Entrance', 'प्रवेश'],
  inside: ['Inside camp', 'शिविर के अंदर'],
  desk: ['Help desk', 'सहायता कक्ष'],
  vicinity: ['Surrounding area', 'आसपास का क्षेत्र'],
};
export const actions = {
  update: ['Verified update', 'सत्यापित अपडेट'],
  correct: ['Correction', 'सुधार'],
  withdraw: ['Withdrawal', 'वापस लिया'],
};
export const ttl = 30 * 60000;
export const known = (list, key) =>
  typeof key === 'string' && Object.hasOwn(list, key);
export function validReport(r) {
  return (
    !!r &&
    known(camps, r.site) &&
    known(categories, r.category) &&
    known(zones, r.zone) &&
    (Object.keys(r).length === 3 ||
      (Object.keys(r).length === 4 && known(services, r.service)))
  );
}
export function validUpdate(r) {
  return (
    !!r &&
    known(camps, r.site) &&
    known(actions, r.action) &&
    known(bands, r.band) &&
    Number.isSafeInteger(r.version) &&
    r.version > 0 &&
    Number.isSafeInteger(r.checked) &&
    r.checked > 0 &&
    Number.isFinite(new Date(r.checked).getTime()) &&
    !!r.stock &&
    Object.keys(r.stock).length === Object.keys(supplies).length &&
    Object.keys(supplies).every((k) => known(levels, r.stock[k])) &&
    (r.action !== 'withdraw' ||
      (r.band === 'unknown' &&
        Object.values(r.stock).every((v) => v === 'unknown')))
  );
}
export function publicUpdate(r) {
  if (!validUpdate(r)) throw Error('Invalid update');
  const { site, version, action, band, checked, stock } = r;
  return { site, version, action, band, checked, stock };
}
export function parse(rows) {
  if (!Array.isArray(rows)) throw Error('Bad response');
  const result = {};
  for (const row of rows) {
    const entry = publicUpdate(row);
    if (result[entry.site]) throw Error('Conflicting updates');
    result[entry.site] = entry;
  }
  return result;
}
export function current(row, now) {
  return (
    validUpdate(row) &&
    row.action !== 'withdraw' &&
    row.checked <= now &&
    now - row.checked < ttl
  );
}
export function select(index, district, need, now, ward = '', access = '') {
  return Object.keys(camps).filter(
    (id) =>
      (!district || camps[id].district === district) &&
      (!ward || camps[id].ward === ward) &&
      [need, access].every(
        (key) =>
          !key || (current(index[id], now) && index[id].stock[key] === 'yes'),
      ),
  );
}
export function totals(index, ids, now) {
  const live = ids.map((id) => index[id]).filter((row) => current(row, now));
  return {
    checked: live.length,
    places: live.filter((r) => ['limited', 'available'].includes(r.band))
      .length,
    stock: Object.fromEntries(
      Object.keys(supplies).map((k) => [
        k,
        live.filter((r) => r.stock[k] === 'yes').length,
      ]),
    ),
  };
}
export const endpoint = '/api/shelter-access?view=relief';

// Publish a bounded sequence of structured events. Reviewer identities remain private.
export function incidentStep(record, stage, at) {
  const history = record.history || [
    { stage: 'submitted', at: record.created },
  ];
  const last = history.at(-1);
  if (
    !known(services, record.service) ||
    !transitions[last.stage]?.includes(stage) ||
    at < last.at ||
    history.some((event) => event.stage === stage && event.owner === 'control')
  )
    return null;
  const owner =
    stage === 'escalated' ? 'control' : last.owner || record.service;
  if (stage === 'escalated' && last.owner === 'control') return null;
  return [...history, { stage, at, owner }];
}

export function staleIncident(report, now) {
  const at = report.history.at(-1)?.at;
  return !Number.isFinite(at) || at > now || now - at >= ttl;
}

// Replay the allowed transitions so partially written or unmoderated records fail closed.
export function publicIncident(record) {
  const { site, category, zone, service, history } = record;
  if (
    !validReport({ site, category, zone, service }) ||
    !Array.isArray(history) ||
    history.length < 2 ||
    history.length > 7 ||
    history[0].stage !== 'submitted' ||
    !history.every(
      (event) =>
        Number.isSafeInteger(event.at) &&
        event.at > 0 &&
        Number.isFinite(new Date(event.at).getTime()),
    )
  )
    throw Error('Invalid incident');
  let events = [{ stage: 'submitted', at: history[0].at }];
  for (const { stage, at, owner } of history.slice(1)) {
    events = incidentStep({ service, history: events }, stage, at);
    if (!events || events.at(-1).owner !== owner)
      throw Error('Invalid transition');
  }
  return { site, category, zone, service, history: events };
}
