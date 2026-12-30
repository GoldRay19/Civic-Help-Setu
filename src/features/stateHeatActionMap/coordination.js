import { SEED_HEATWAVE_FACILITIES } from '../../data/upHeatwaveReliefSeed.js';

export const checked = '2026-12-30T17:14:00Z';
export const directory = [
  ...[
    ['balrampur', 'Balrampur Hospital, Qaiserbagh', 'Lucknow', 'Qaisar Bagh Ward', 'health_heat_helpdesk', 'https://lucknow.nic.in/public-utility/balram-pur-hospital/'],
    ['lucknow-eoc', 'District emergency control room · 1077', 'Lucknow', '', 'public_relief_building', 'https://lucknow.nic.in/help-line/'],
    ['varanasi-eoc', 'District disaster helpline · 9140037137', 'Varanasi', '', 'public_relief_building', 'https://varanasi.nic.in/helpline/'],
  ].map(([id, name, district, wardOrVillage, facilityType, sourceUrl]) => ({
    id, name, district, wardOrVillage, facilityType, sourceUrl, verifiedAt: checked,
    responsibleAuthority: district + ' District Administration', listed: true,
  })),
  // Existing seasonal records are leads only, never evidence of current availability.
  ...SEED_HEATWAVE_FACILITIES,
];

export const issues = {
  full: ['At capacity', 'क्षमता पूरी'],
  limited: ['Limited capacity', 'सीमित क्षमता'],
  closed: ['Temporary closure', 'अस्थायी बंदी'],
  shortage: ['Supply shortage', 'सामग्री की कमी'],
  hours: ['Changed hours', 'समय बदला'],
};
export const stages = {
  submitted: ['Submitted', 'दर्ज'],
  'under-review': ['Under review', 'समीक्षा जारी'],
  verified: ['Verified', 'सत्यापित'],
  referred: ['Referred', 'विभाग को भेजा'],
  resolved: ['Resolved', 'समाधान हुआ'],
  rejected: ['Rejected', 'अस्वीकृत'],
};
export const nextStage = { submitted: 'under-review', 'under-review': 'verified', verified: 'referred', referred: 'resolved' };
export const hoursPattern = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;

export function stale(value, now, hours = 6) {
  const age = now - Date.parse(value);
  return !Number.isFinite(age) || age < 0 || age >= hours * 3600000;
}

export function confirmed(report, now) {
  return ['verified', 'referred'].includes(report.stage) && report.evidence && !stale(report.confirmedAt, now);
}

export function findRelief(filters, reports, now, records = directory) {
  return records.map(site => {
    const updates = reports.filter(r => r.site === site.id && confirmed(r, now));
    const hours = updates.find(r => r.issue === 'hours')?.hours || site.operatingHours;
    const status = ['closed', 'full', 'limited', 'shortage', 'hours'].find(key => updates.some(r => r.issue === key)) || 'unknown';
    return { ...site, status, hours, updates, outdated: stale(site.verifiedAt, now, 14 * 24) };
  }).filter(site =>
    (!filters.district || site.district === filters.district) &&
    (!filters.ward || site.wardOrVillage === filters.ward) &&
    (!filters.type || site.facilityType === filters.type) &&
    (!filters.status || site.status === filters.status) &&
    (!filters.access || site.accessibility?.[filters.access] === true) &&
    (!filters.hours || (site.hours ? /24x7/i.test(site.hours) ? 'day' : 'scheduled' : 'unknown') === filters.hours));
}
