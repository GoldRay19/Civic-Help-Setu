import { inspectStringForPII } from '../../services/piiLeakageGuardService';
import { areas, today, validDate } from './catalog';

const utilities = [
  'Unknown',
  'Water',
  'Sewerage',
  'Electricity',
  'Gas',
  'Telecom',
  'Multiple or other',
];
export const fields = {
  owner: ['Unknown', 'Municipality', 'State road agency', 'National road agency', 'Institution'],
  issue: [
    'Permit clarification',
    'Agency mismatch',
    'Safety barriers',
    'Restoration delay',
    'Surface damage',
    'Completion evidence',
  ],
  record: ['Not checked', 'Published permit', 'Amended permit', 'Not found', 'Conflicting records'],
  utility: utilities,
  seenUtility: utilities,
  scope: ['Unchecked', 'Same stretch', 'Different stretch', 'Extent unclear'],
  phase: [
    'Unknown',
    'Excavation underway',
    'Utility work finished',
    'Restoration underway',
    'Restoration reported complete',
  ],
  barrier: ['Unknown', 'Present', 'Partial', 'Not seen'],
  surface: [
    'Unknown',
    'Open trench',
    'Temporary patch',
    'Uneven or damaged',
    'Restored appearance',
  ],
  document: [
    'Not checked',
    'No record found',
    'Utility completion only',
    'Restoration certificate',
    'Conflicting records',
  ],
};
export const dates = { start: false, end: false, due: false, observed: true, completed: true };
export const labels = {
  owner: 'Road owner',
  issue: 'Issue category',
  record: 'Permit source',
  utility: 'Utility on permit',
  scope: 'Permit location comparison',
  start: 'Permit start',
  end: 'Excavation end on permit',
  due: 'Restoration due on record',
  observed: 'Observation date',
  phase: 'Work stage',
  seenUtility: 'Utility shown at site',
  barrier: 'Safety barriers',
  surface: 'Road surface',
  document: 'Completion record',
  completed: 'Completion date on record',
};
export const evidence = [
  'Public permit copy',
  'Amendment or extension',
  'Dated site note',
  'Redacted barrier photo',
  'Surface comparison',
  'Completion record',
  'Complaint receipt',
];
export const blank = {
  version: 1,
  reference: '',
  ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v[0]])),
  ...Object.fromEntries(Object.keys(dates).map((k) => [k, ''])),
  items: [],
  note: 'Please confirm the permit scope, responsible utility, safety arrangements and restoration record.',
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
    return 'Invalid tracker or unsupported version.';
  if (
    Object.entries(dates).some(
      ([k, past]) => d[k] !== '' && (!validDate(d[k]) || (past && d[k] > today())),
    )
  )
    return 'Use valid dates. Observations and completed work cannot be in the future.';
  if (
    typeof d.reference !== 'string' ||
    !/^[-A-Za-z0-9. /_]{0,48}$/.test(d.reference) ||
    /\d{10}/.test(d.reference) ||
    typeof d.note !== 'string' ||
    d.note.length > 600 ||
    /@|\d{5}|\b(?:otp|password|aadhaar)\b/i.test(d.note) ||
    !inspectStringForPII(d.note + ' ' + d.reference).clean
  )
    return 'Use a short public reference and remove sensitive details.';
  return '';
}
export function advice(d) {
  const out = [];
  const permit = ['Published permit', 'Amended permit'].includes(d.record);
  const relevant = permit && d.scope === 'Same stretch';
  if (!permit)
    out.push(
      d.record === 'Conflicting records'
        ? 'Permit records conflict. Request the latest revision.'
        : 'Permit unconfirmed. A missing record does not prove unauthorised work.',
    );
  else if (!relevant) out.push('Confirm the road stretch before comparing permit dates.');
  if (!d.observed) out.push('Observation date missing.');
  const inverted = d.start && d.end && d.start > d.end;
  if (inverted) out.push('Permit dates conflict. Check the original or amendment.');
  else if (relevant) {
    if (!d.start || !d.end) out.push('Permit window incomplete.');
    else if (d.observed && d.phase === 'Excavation underway')
      out.push(
        d.observed < d.start || d.observed > d.end
          ? 'Excavation observed outside the entered window. Check extensions or emergency permission.'
          : 'Observation falls inside the entered excavation window. This does not establish compliance.',
      );
  }
  if (
    relevant &&
    d.utility !== 'Unknown' &&
    d.seenUtility !== 'Unknown' &&
    d.utility !== d.seenUtility
  )
    out.push('Utility labels differ. Ask the issuer to confirm the agency and contractor.');
  if (['Partial', 'Not seen'].includes(d.barrier))
    out.push('Report the barrier observation to the road owner. Do not approach the excavation.');
  if (d.document === 'Conflicting records')
    out.push('Completion records conflict. Request the signed restoration record.');
  if (d.document === 'Utility completion only')
    out.push('Utility completion does not establish road restoration.');
  const certificate = d.document === 'Restoration certificate';
  if (d.completed && !certificate && d.document !== 'Utility completion only')
    out.push('Completion date has no matching document. Check the source.');
  if (certificate && !d.completed) out.push('Restoration certificate date missing.');
  if (!d.due) out.push('Restoration deadline unknown. Do not use the excavation end date instead.');
  const impossibleCompletion = relevant && d.start && d.completed && d.completed < d.start;
  if (impossibleCompletion)
    out.push('Completion precedes permit start. Confirm that the records describe the same work.');
  if (relevant && !inverted && !impossibleCompletion && d.due) {
    if (d.start && d.due < d.start)
      out.push('Restoration deadline precedes permit start. Check the dates.');
    else if (certificate && d.completed)
      out.push(
        d.completed > d.due
          ? 'Recorded restoration follows the stated deadline. Check amendments.'
          : 'Recorded restoration is on or before the stated deadline.',
      );
    else if (d.observed > d.due)
      out.push(
        'Observation after the stated deadline. Confirm documented restoration with the road owner.',
      );
  }
  if (
    relevant &&
    !impossibleCompletion &&
    certificate &&
    d.completed &&
    d.observed >= d.completed &&
    ['Open trench', 'Temporary patch', 'Uneven or damaged'].includes(d.surface)
  )
    out.push('Surface observation differs from the completion record. Request a reinspection.');
  if (!certificate && d.surface === 'Restored appearance')
    out.push('Surface appearance alone cannot confirm documented restoration.');
  out.push(
    d.owner === 'Municipality'
      ? 'Use the municipal complaint channel and retain the receipt for status checks.'
      : d.owner === 'Institution'
        ? 'Ask the facilities office to confirm the works.'
        : 'Confirm the owning road agency and its reporting channel. Municipal contacts may not apply.',
  );
  return out;
}
export function summary(d, refs) {
  return [
    'Private roadwork comparison · unverified observations · ' + today(),
    areas[d.area],
    'Public permit reference · ' + (d.reference || 'Unknown'),
    ...Object.entries(labels).map(([k, v]) => v + ' · ' + (d[k] || 'Unknown')),
    'Evidence inventory',
    ...evidence.map((v) => (d.items.includes(v) ? '[x] ' : '[ ] ') + v),
    'My request',
    d.note,
    'Comparison notes',
    ...advice(d),
    'Municipal references · confirm jurisdiction',
    ...refs,
    'No complaint filed by Civic Help Setu.',
  ].join('\n');
}
