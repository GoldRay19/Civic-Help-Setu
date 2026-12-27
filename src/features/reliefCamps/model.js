import { sites, plan, contacts } from '../../components/shelterAccess/model.js';

export const districts = {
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
export const camps = Object.fromEntries(
  ['bishnupur', 'baripada'].map((id) => [
    id,
    {
      name: sites[id].name,
      district: 'balasore',
      source: plan + sites[id].page,
    },
  ]),
);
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
export const categories = {
  missing: ['Missing supplies', 'सामग्री की कमी'],
  blocked: ['Blocked access', 'बंद प्रवेश'],
  unsafe: ['Unsafe conditions', 'असुरक्षित स्थिति'],
};
export const zones = {
  entry: ['Entrance', 'प्रवेश'],
  inside: ['Inside camp', 'शिविर के अंदर'],
  desk: ['Help desk', 'सहायता कक्ष'],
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
    Object.keys(r).length === 3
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
export function select(index, district, need, now) {
  return Object.keys(camps).filter(
    (id) =>
      (!district || camps[id].district === district) &&
      (!need || (current(index[id], now) && index[id].stock[need] === 'yes')),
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
