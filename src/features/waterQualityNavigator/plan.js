import { inspectStringForPII } from '../../services/piiLeakageGuardService';
import { WATER_POINT_TYPES, IS_10500_STANDARDS } from '../../data/waterQualityContract';
import { areas, today, validDate } from './catalog';

const explanations = {
  ph: 'pH describes acidity or alkalinity. It is not a concentration.',
  turbidity: 'Turbidity describes cloudiness. Appearance alone cannot establish water safety.',
  tds: 'Total dissolved solids measures the combined amount of dissolved substances, without identifying each one.',
  nitrate:
    'Nitrate is a chemical parameter. Check whether the report states nitrate or nitrate as nitrogen before comparing values.',
  fluoride: 'Fluoride is a dissolved mineral. Compare only records using the same units.',
  total_coliform:
    'Total coliform is a microbial indicator. Check the sample volume and method with the laboratory.',
  e_coli: 'E. coli is a microbial indicator. A water test cannot diagnose illness in a person.',
};
const parameters = Object.keys(explanations).map((key) => IS_10500_STANDARDS.parameters[key]);
export const fields = {
  owner: ['Unknown', 'Municipality', 'Institution', 'Private supply'],
  issue: [
    'Understand a report',
    'Change in colour, taste or smell',
    'Suspected contamination',
    'Conflicting results',
    'Clarify an advisory',
    'Request another test',
  ],
  point: [
    'Unknown',
    ...Object.values(WATER_POINT_TYPES).map((p) => p.label),
    'Distribution network',
    'Treatment plant',
  ],
  scope: ['Unknown', 'Same sampling point', 'Different location', 'Area summary only'],
  parameter: ['Not listed', ...parameters.map((p) => p.name), 'Other'],
  unit: ['Unknown', ...new Set(parameters.map((p) => p.unit)), 'Other'],
  result: [
    'Not reported',
    'Pending',
    'Detected',
    'Not detected',
    'Below reporting limit',
    'Numeric result',
    'Conflicting records',
  ],
  notice: [
    'Not checked',
    'Boil water',
    'Do not drink',
    'Do not use',
    'Conflicting notices',
    'Lifting notice',
  ],
  coverage: ['Unconfirmed', 'Current notice for this supply', 'Other area or earlier period'],
};
export const dates = { collected: true, published: true, issued: true };
export const labels = {
  owner: 'Supply operator',
  issue: 'Issue category',
  point: 'Sampling point type',
  scope: 'Location match',
  collected: 'Collection date',
  published: 'Report date',
  parameter: 'Test parameter',
  unit: 'Reported unit',
  result: 'Result as printed',
  notice: 'Official notice type',
  coverage: 'Notice coverage',
  issued: 'Notice date',
};
export const evidence = [
  'Public test report',
  'Sampling point description',
  'Laboratory reference',
  'Area advisory',
  'Redacted observation photo',
  'Supplier acknowledgement',
];
export const blank = {
  version: 1,
  reference: '',
  reading: '',
  ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v[0]])),
  collected: '',
  published: '',
  issued: '',
  items: [],
  note: 'Please confirm the sample location, latest test result, applicable advisory and next update for this supply.',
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
    return 'Invalid checklist or unsupported version.';
  if (
    Object.entries(dates).some(
      ([k, past]) => d[k] !== '' && (!validDate(d[k]) || (past && d[k] > today())),
    )
  )
    return 'Use valid dates. Collection, report and advisory dates cannot be in the future.';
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
  if (
    typeof d.reading !== 'string' ||
    d.reading.length > 18 ||
    (d.reading && !/^(?:(?:[<>]=?|[≤≥]) ?)?(?:0|[1-9]\d{0,5})(?:\.\d{1,8})?$/.test(d.reading))
  )
    return 'Enter a decimal reading with an optional comparison sign or leave it blank.';
  return '';
}
export function explain(d) {
  const p = parameters.find((item) => item.name === d.parameter);
  if (!p)
    return 'Choose a parameter to see what it measures. Ask the laboratory about unfamiliar units.';
  return (
    explanations[p.code] +
    ' Register unit · ' +
    p.unit +
    '. ' +
    (d.unit !== 'Unknown' && d.unit !== p.unit
      ? 'Unit differs. Ask the laboratory before comparing readings.'
      : 'Keep the unit and any reporting limit exactly as printed.')
  );
}
export function advice(d, advisoryReviewed = false) {
  const lines = [];
  if (!d.collected || !d.published)
    lines.push('Dates incomplete. Check the collection and publication dates separately.');
  if (d.collected && d.published && d.published < d.collected)
    lines.push('Report predates collection. Confirm the record with the laboratory.');
  if (d.scope !== 'Same sampling point')
    lines.push(
      'Location not matched. An area summary or another point cannot establish conditions at your tap.',
    );
  if (d.unit === 'Unknown' || d.parameter === 'Not listed')
    lines.push('Confirm the parameter and unit with the laboratory.');
  if (d.result === 'Not detected' || d.result === 'Below reporting limit')
    lines.push('A detection limit is not zero. Ask which reporting limit applies.');
  if (d.result === 'Numeric result' && !d.reading)
    lines.push('Reading missing. Refer to the original report.');
  if (
    d.result === 'Conflicting records' ||
    (d.reading && ['Pending', 'Not reported', 'Not detected'].includes(d.result))
  )
    lines.push('Check conflicting result details before comparing reports.');
  if (d.notice === 'Conflicting notices')
    lines.push('Confirm the latest instructions directly with the issuing authority.');
  else if (
    d.notice === 'Not checked' ||
    !d.issued ||
    d.coverage !== 'Current notice for this supply'
  )
    lines.push(
      'Advisory scope or date unconfirmed. Check the latest local notice. No instruction can be inferred from a reading.',
    );
  else if (!advisoryReviewed)
    lines.push(
      'Advisory guidance is unverified. Confirm current instructions with the issuing authority before acting.',
    );
  else
    lines.push(
      {
        'Boil water':
          'Follow the local boil-water notice for specified uses. Boiling does not remove harmful chemicals.',
        'Do not drink':
          'Follow the do-not-drink notice. Use commercially bottled water for drinking and cooking. Do not substitute boiling.',
        'Do not use':
          'Follow the do-not-use notice. Avoid all tap water use and contact until the authority lifts it.',
        'Lifting notice':
          'Verify the issuing authority, affected supply and any post-notice instructions. A newer sample alone cannot lift an advisory.',
      }[d.notice],
    );
  lines.push(
    d.owner === 'Institution'
      ? 'Contact the facilities operator and local health office.'
      : d.owner === 'Municipality'
        ? 'Report to the listed supplier, retain the receipt privately and request the latest result.'
        : 'Confirm the responsible supplier or local health office. Municipal channels may not apply.',
  );
  return lines;
}
export function summary(d, refs, advisoryReviewed = false) {
  return [
    'Private water report review · user-entered, unverified · ' + today(),
    areas[d.area],
    'Public reference · ' + (d.reference || 'Unknown'),
    ...Object.entries(labels).map(([k, v]) => v + ' · ' + (d[k] || 'Unknown')),
    'Reading · ' + (d.reading || 'Not entered'),
    'Evidence inventory',
    ...evidence.map((v) => (d.items.includes(v) ? '[x] ' : '[ ] ') + v),
    'My request',
    d.note,
    'Explanatory notes',
    explain(d),
    ...advice(d, advisoryReviewed),
    'No diagnosis or safety determination. Follow current local instructions.',
    'References',
    ...refs,
    'Nothing submitted by Civic Help Setu.',
  ].join('\n');
}
