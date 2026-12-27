import { isVerifiedProcedureUrl } from '../publicHospitalMedicalRecordGuide/privacy.js';

export const areas = {
  satara: { label: 'Satara · District Civil Hospital, Maharashtra', sources: ['satara', 'nhm', 'aaple'] },
  kannur: { label: 'Kannur · District Hospital, Kerala', sources: ['kannur', 'district', 'kerala'] },
  other: { label: 'Other hospital or unsure', sources: [] },
};

// Website updates are distinct from the publication or commencement of a rule.
const reviewed = { published: null, effective: null, checked: '2026-12-26' };
export const directory = {
  satara: {
    ...reviewed, title: 'District Civil Hospital', authority: 'District Administration, Satara',
    scope: 'Satara, Maharashtra', updated: '2025-07-25',
    url: 'https://www.satara.gov.in/en/public-utility/civil-hospital-satara/',
    role: 'Hospital enquiry',
    guidance: 'Use the listed hospital contact to ask which office receives administrative complaints and corrections. Confirm the facility before sharing anything.',
  },
  nhm: {
    ...reviewed, title: 'Grievance Redressal', authority: 'National Health Mission Maharashtra',
    scope: 'Maharashtra · NHM matters', updated: '2025-12-31',
    url: 'https://nhm.maharashtra.gov.in/en/grievance-redressal/',
    role: 'District and health mission review',
    guidance: 'For a National Health Mission matter, check the Satara District Health Officer entry. NHM lists written, telephone and email intake and describes district, circle and state handling. Confirm that NHM covers your concern.',
  },
  aaple: {
    ...reviewed, title: 'Aaple Sarkar · Grievance Redressal', authority: 'Government of Maharashtra',
    scope: 'Maharashtra · state grievance portal', updated: '2026-12-26',
    url: 'https://grievances.maharashtra.gov.in/en/',
    role: 'Public reporting and follow-up',
    guidance: 'For a local office issue, check District Level and the available departments. The portal offers tracking and reminders. For a portal resolution you disagree with, check its dissatisfied feedback and escalation options.',
  },
  kannur: {
    ...reviewed, title: 'District Hospital Kannur', authority: 'District Administration, Kannur',
    scope: 'Kannur, Kerala', updated: '2026-08-07',
    url: 'https://kannur.nic.in/en/public-utility/district-hospital-kannur/',
    role: 'Hospital enquiry',
    guidance: 'Use the hospital listing to confirm the contact for the service counter involved. Ask how to submit an enquiry or request a correction.',
  },
  district: {
    ...reviewed, title: 'Who’s Whos · District Medical Officer (Health)', authority: 'District Administration, Kannur',
    scope: 'Kannur, Kerala', updated: '2026-08-07',
    url: 'https://kannur.nic.in/en/about-district/whos-who/',
    role: 'District contact directory',
    guidance: 'Look for District Medical Officer (Health) to ask which office handles your concern. The directory alone does not establish an appeal procedure.',
  },
  kerala: {
    ...reviewed, title: 'Help · Chief Minister’s Public Grievance Redressal System',
    authority: 'Chief Minister’s Office, Kerala', scope: 'Kerala · state grievance portal',
    url: 'https://www.cmo.kerala.gov.in/help-en.php',
    role: 'Public reporting and follow-up',
    guidance: 'The help page explains online complaints, status checks and how to report improper handling of a complaint to the grievance system. Keep docket and contact details on the official portal.',
  },
};

export function validDay(day) {
  return typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
}

// Use the exact reviewed office and destination. A government hostname alone is insufficient.
export function routesFor(area, today, blocked = [], records = directory) {
  if (!Object.hasOwn(areas, area)) return [];
  return areas[area].sources.map(id => {
    const ref = directory[id];
    const source = records?.[id];
    if (!source || source.available === false || !isVerifiedProcedureUrl(source.url) ||
        ['authority', 'scope', 'url', 'title'].some(field => source[field] !== ref[field]) ||
        !validDay(today) || !validDay(source.checked) || source.checked > today ||
        ['updated', 'published', 'effective'].some(field => source[field] != null &&
          (!validDay(source[field]) || source[field] > source.checked))) {
      return { id, title: ref.title, scope: ref.scope, authority: ref.authority, role: ref.role,
        warning: 'Source unavailable or inconsistent. Confirm the office directly.' };
    }
    const stale = Date.parse(today) - Date.parse(source.checked) > 90 * 86400000;
    const warning = [
      blocked.includes(id) && 'You marked this page unavailable or disputed.',
      stale && 'Stale source. More than 90 days since review.',
    ].filter(Boolean).join(' ');
    return { ...source, id, warning, guidance: warning ? '' : source.guidance };
  });
}

export function citation(source) {
  return [source.title, source.authority, source.scope, source.url || 'Link unavailable',
    'Published ' + (source.published || 'unknown'), 'Effective ' + (source.effective || 'unknown'),
    source.updated && 'Page updated ' + source.updated,
    'Last verified ' + (source.checked || 'unknown'), source.warning].filter(Boolean).join(' · ');
}
