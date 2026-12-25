import { inspectStringForPII } from '../../services/piiLeakageGuardService';
import { areas, today, validDate } from './catalog';

export const links = [
  ['ab', 'A → B'],
  ['bc', 'B → C'],
  ['cd', 'C → D'],
  ['ae', 'A → E'],
  ['ed', 'E → D'],
];
export const conditions = [
  'Unchecked',
  'Passage observed',
  'Obstruction',
  'Broken surface',
  'Missing footpath',
  'Blocked ramp',
  'Crossing gap',
  'Steps',
];
export const checks = [
  'Step-free with usable ramps',
  'Clear width and firm surface',
  'Crossings usable',
  'Wayfinding and tactile cues checked',
];
export const evidence = [
  'Dated observation',
  'Redacted photograph',
  'Detour sketch',
  'Complaint acknowledgement',
  'Authority response',
];
export const stages = [
  'Preparing',
  'Reported',
  'Acknowledged',
  'Work reported',
  'Closure reported',
  'Still blocked on revisit',
  'Passage observed on revisit',
];
export const owners = [
  'Unknown',
  'Municipality',
  'Campus or institution',
  'State or national road agency',
];
export const blank = {
  version: 1,
  ...Object.fromEntries(links.map(([key]) => [key, conditions[0]])),
  owner: owners[0],
  progress: stages[0],
  observed: '',
  reported: '',
  rechecked: '',
  checks: [],
  items: [],
  note: 'Please inspect the affected links and preserve step-free access during repairs.',
};
function selection(values, options) {
  return (
    Array.isArray(values) &&
    new Set(values).size === values.length &&
    values.every((v) => options.includes(v))
  );
}
export function validate(d) {
  if (
    d?.version !== 1 ||
    typeof d.area !== 'string' ||
    !Object.hasOwn(areas, d.area) ||
    Object.keys(d).some((k) => k !== 'area' && !Object.hasOwn(blank, k)) ||
    !owners.includes(d.owner) ||
    !stages.includes(d.progress) ||
    !links.every(([k]) => conditions.includes(d[k])) ||
    !selection(d.checks, checks) ||
    !selection(d.items, evidence)
  )
    return 'Invalid route or unsupported version.';
  if (
    [d.observed, d.reported, d.rechecked].some(
      (date) => date !== '' && (!validDate(date) || date > today()),
    )
  )
    return 'Use valid dates up to today.';
  if (
    typeof d.note !== 'string' ||
    d.note.length > 600 ||
    /@|\d{5}|\b(?:otp|password|aadhaar)\b/i.test(d.note) ||
    !inspectStringForPII(d.note).clean
  )
    return 'Remove personal details or shorten your request.';
  return '';
}
export function advice(d) {
  const out = [];
  const blocked = links.filter(([k]) => conditions.indexOf(d[k]) > 1).map(([, label]) => label);
  if (blocked.length) out.push('Reported barriers · ' + blocked.join(', ') + '.');
  if ([d.ab, d.bc, d.cd].includes('Unchecked')) out.push('Main route has unchecked links.');
  if ([d.ae, d.ed].some((x) => conditions.indexOf(x) > 1))
    out.push('Alternative interrupted. Ask for a protected temporary passage.');
  else if (
    d.ae === 'Passage observed' &&
    d.ed === 'Passage observed' &&
    d.checks.length === checks.length
  )
    out.push(
      'Candidate detour A → E → D based on your observations. Recheck conditions before travel.',
    );
  else
    out.push('Alternative incomplete. Check both links and access features before relying on it.');
  if (!d.observed) out.push('Observation date missing.');
  const dates = [d.observed, d.reported, d.rechecked].filter(Boolean);
  if (dates.some((date, i) => i > 0 && date < dates[i - 1]))
    out.push('Conflicting dates. Check the sequence against your records.');
  if (d.owner !== owners[1])
    out.push(
      d.owner === owners[2]
        ? 'Ask the facilities office to inspect campus links.'
        : 'Confirm the road owner and its complaint channel. City contacts may not apply.',
    );
  else if (d.progress === stages[0])
    out.push('Use the city reporting channel and keep the receipt privately.');
  else if (d.progress === stages[5])
    out.push('Ask the ward for reinspection and privately reference the earlier complaint.');
  else if (d.progress === stages[6]) out.push('Keep your revisit record. Conditions may change.');
  else
    out.push(
      'Check municipal status and compare any reported work or closure with a fresh observation.',
    );
  if (d.progress !== stages[0] && !d.reported) out.push('Complaint date missing.');
  if (d.progress.includes('revisit') && !d.rechecked) out.push('Revisit date missing.');
  return out;
}
export function summary(d, refs) {
  return [
    'Private walking plan · unverified observations · ' + today(),
    areas[d.area] + ' · ' + d.owner,
    'Main route A → B → C → D · alternative A → E → D',
    ...links.map(([k, label]) => label + ' · ' + d[k]),
    'Alternative checks',
    ...checks.map((v) => (d.checks.includes(v) ? '[x] ' : '[ ] ') + v),
    'Observed · ' + (d.observed || 'Unknown'),
    'Complaint · ' + (d.reported || 'Unknown'),
    'Revisit · ' + (d.rechecked || 'Unknown'),
    d.progress,
    'Evidence',
    ...evidence.map((v) => (d.items.includes(v) ? '[x] ' : '[ ] ') + v),
    'My request',
    d.note,
    'Planning tips',
    ...advice(d),
    'Municipal references · confirm road ownership',
    ...refs,
    'No complaint filed by Civic Help Setu.',
  ].join('\n');
}
