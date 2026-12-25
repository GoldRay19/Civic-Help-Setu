import { areas, today, validDate } from './catalog';
const options = ['Unknown', 'Available', 'Partial', 'Unavailable', 'Centre closed', 'Rescheduled'];
export const fields = {
  observed: options,
  service: [
    'Unknown',
    'Take-home ration',
    'Hot cooked meal',
    'Preschool education',
    'Nutrition counselling',
    'Health check-up',
    'Immunisation',
    'Referral',
  ],
  issue: ['Availability', 'Delayed delivery', 'Supply quantity', 'Package condition', 'Follow-up'],
  source: ['Not checked', 'Centre notice', 'Community report', 'Conflicting notices'],
  account: options,
  supply: [
    'Not checked',
    'As listed',
    'Less than listed',
    'Damaged packaging',
    'No stock observed',
  ],
  contact: [
    'Not contacted',
    'Anganwadi worker',
    'Supervisor',
    'Project officer',
    'Health team',
    'State channel',
  ],
  response: [
    'No update',
    'Acknowledged',
    'Action reported',
    'Closure reported',
    'Concern observed again',
  ],
  request: [
    'Please confirm service on the recorded date.',
    'Please check the supply and confirm the next distribution.',
    'Please clarify the revised schedule.',
    'Please review the previous response.',
  ],
};
export const dates = { date: true, scheduled: true, raised: true, reply: true };
export const labels = {
  service: 'Service',
  issue: 'Concern category',
  date: 'Observation date',
  observed: 'What you observed',
  source: 'Schedule source',
  scheduled: 'Expected date up to today',
  account: 'Centre account',
  supply: 'Supply observation',
  contact: 'Last contact',
  raised: 'Date contacted',
  response: 'Latest update',
  reply: 'Update date',
  request: 'Request to include',
};
export const evidence = [
  'Dated notice',
  'Observation note',
  'Redacted package photo',
  'Acknowledgement',
  'Written response',
];
export const blank = {
  version: 1,
  ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v[0]])),
  ...Object.fromEntries(Object.keys(dates).map((k) => [k, ''])),
  items: [],
};
export function validate(d) {
  if (
    d?.version !== 1 ||
    typeof d.area !== 'string' ||
    !Object.hasOwn(areas, d.area) ||
    Object.keys(d).some((k) => k !== 'area' && !Object.hasOwn(blank, k)) ||
    Object.entries(fields).some(([k, v]) => !v.includes(d[k])) ||
    !Array.isArray(d.items) ||
    new Set(d.items).size !== d.items.length ||
    d.items.some((v) => !evidence.includes(v))
  )
    return 'Invalid report or unsupported version.';
  if (Object.keys(dates).some((k) => d[k] !== '' && (!validDate(d[k]) || d[k] > today())))
    return 'Use valid dates up to today.';
  return '';
}

export function advice(d) {
  const lines = [];
  if (
    d.source !== 'Centre notice' ||
    !d.date ||
    d.date !== d.scheduled ||
    d.observed === 'Unknown' ||
    d.service === 'Unknown'
  )
    lines.push('Confirm the service, dated notice and observation before describing a gap.');
  else if (d.observed !== 'Available')
    lines.push('Ask about the scheduled service and any replacement date.');
  if (d.account !== 'Unknown' && d.observed !== 'Unknown' && d.account !== d.observed)
    lines.push('Accounts differ. Ask for clarification without assigning blame.');
  if (d.source === 'Conflicting notices') lines.push('Ask which notice applies.');
  if (d.supply !== 'Not checked')
    lines.push(
      ['Take-home ration', 'Hot cooked meal'].includes(d.service)
        ? 'Compare the supply with the local distribution list privately. Ask the supervisor to check differences.'
        : 'Check whether supply details belong to another service.',
    );
  lines.push(
    ['Immunisation', 'Referral', 'Health check-up'].includes(d.service)
      ? 'Confirm the session with the local public health team.'
      : 'Ask the Anganwadi worker about service delivery, then check with the supervisor or project office.',
  );
  if (
    (d.reply && (!d.raised || d.reply < d.raised)) ||
    (d.contact === 'Not contacted' && (d.raised || d.response !== 'No update'))
  )
    lines.push('Check contact and response details for inconsistencies.');
  if (d.response === 'Concern observed again')
    lines.push('Keep separate dates and request a review of the earlier response.');
  lines.push(
    d.area === 'HP'
      ? 'Check the Himachal Pradesh grievance source below.'
      : 'Check the Uttar Pradesh grievance source below.',
  );
  return lines;
}
export function summary(d, refs) {
  return [
    'Private Anganwadi report · unverified observations · ' + today(),
    areas[d.area],
    ...Object.entries(labels).map(([k, label]) => label + ' · ' + (d[k] || 'Unknown')),
    'Evidence held privately',
    ...evidence.map((v) => (d.items.includes(v) ? '[x] ' : '[ ] ') + v),
    'Preparation tips',
    ...advice(d),
    'Official references',
    ...refs,
    'No complaint has been submitted by Civic Help Setu.',
  ].join('\n');
}
