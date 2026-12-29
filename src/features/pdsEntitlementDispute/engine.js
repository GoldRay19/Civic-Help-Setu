import { evaluateSourceRecord } from '../rationPortabilityException/engine.js';
import { CATALOG_VERSION, DISTRICTS, ISSUES, SOURCES, STATES } from './catalog.js';

export const emptyChoices = { issue: '', home: '', visited: '', scope: '', district: '' };
const issueIds = new Set(ISSUES.map(item => item.id));

export function usesVisited(values) {
  return values.issue === 'portability' || values.issue === 'denial' ||
    (values.issue === 'grievance' && values.scope === 'visited');
}

export function relevantState(values) {
  return usesVisited(values) ? values.visited : values.home;
}

export function validateChoices(values = {}) {
  const errors = {};
  if (!issueIds.has(values.issue)) errors.issue = 'Choose the type of ration issue.';
  if (!STATES.includes(values.home)) errors.home = 'Choose the issuing state or UT.';
  if (values.issue === 'grievance' && !['home', 'visited'].includes(values.scope)) {
    errors.scope = 'Choose which state handled the grievance.';
  }
  if (usesVisited(values) && !STATES.includes(values.visited)) {
    errors.visited = 'Choose the state or UT where the transaction occurred.';
  }
  if (values.district && !(DISTRICTS[relevantState(values)] || []).includes(values.district) &&
      values.district !== 'Other or unknown') {
    errors.district = 'Choose a district listed for the selected state.';
  }
  return errors;
}

const PREPARATION = {
  correction: [
    'Identify the record field that needs correction and check the issuing state’s published process.',
    'Keep the existing acknowledgement or relevant supporting documents privately.',
    'Ask the issuing office which documents and submission channel it currently accepts.',
  ],
  household: [
    'Identify whether the request concerns adding, removing or splitting household members.',
    'Check the issuing state’s published requirements for this type of change.',
    'Keep supporting documents and any acknowledgement private.',
  ],
  portability: [
    'Check the issuing card’s status through the official state channel.',
    'Ask the fair price shop about the transaction result and whether a receipt was generated.',
    'Avoid repeating a transaction until the operator checks whether the earlier one succeeded.',
    'Keep the home and destination states distinct when contacting the food authorities.',
  ],
  denial: [
    'Note the transaction date, shop identifier and the quantity or reason communicated to you.',
    'Ask the authorised shop or food office for the transaction result or receipt.',
    'Keep the receipt privately and ask the responsible food office how to raise a grievance.',
  ],
  grievance: [
    'Keep the earlier acknowledgement and the response, if any, privately.',
    'Check the responsible district grievance officer and the state’s published escalation channel.',
    'If you received a District Grievance Redressal Officer order, check the State Food Commission appeal process.',
  ],
};

export function prepareGuide(values, referenceDate, records = SOURCES) {
  const errors = validateChoices(values);
  if (Object.keys(errors).length) return { status: 'incomplete', errors, sources: [], steps: [] };
  const date = typeof referenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
    ? new Date(referenceDate + 'T00:00:00Z') : null;
  if (!Array.isArray(records) || !date || Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== referenceDate) return { status: 'error', errors: {}, sources: [], steps: [] };
  const state = relevantState(values);
  const district = values.district || '';
  const matching = records.filter(record => record && (
    (record.jurisdiction === 'national' && record.state === 'India') ||
    (record.jurisdiction === 'state' && (record.state === state ||
      (usesVisited(values) && record.state === values.home))) ||
    (record.jurisdiction === 'district' && record.state === state && district && record.district === district)
  ));
  const priority = { district: 0, state: 1, national: 2 };
  const sources = matching.map(record => ({
    ...evaluateSourceRecord(record, referenceDate),
    issuingReference: record.jurisdiction === 'state' && record.state !== state,
  })).sort((a, b) => priority[a.jurisdiction] - priority[b.jurisdiction] ||
    Number(a.issuingReference) - Number(b.issuingReference) || String(a.id || '').localeCompare(String(b.id || '')));
  const hasState = sources.some(record => record.jurisdiction === 'state' && !record.issuingReference && record.canPresentAsCurrentVerified);
  const hasDistrict = sources.some(record => record.jurisdiction === 'district' && record.canPresentAsCurrentVerified);
  return {
    status: sources.length ? 'ready' : 'empty', errors: {}, sources, state, district,
    stateAvailable: hasState, districtAvailable: hasDistrict,
    steps: PREPARATION[values.issue], version: CATALOG_VERSION,
  };
}

export function buildSummary(values, checked, referenceDate, records = SOURCES) {
  const guide = prepareGuide(values, referenceDate, records);
  if (guide.status !== 'ready') return '';
  return [
    'Ration entitlement and portability preparation — ' + referenceDate,
    'Issue: ' + ISSUES.find(item => item.id === values.issue).label,
    'Issuing state: ' + values.home,
    ...(usesVisited(values) ? ['Transaction state: ' + values.visited] : []),
    'Routing state: ' + guide.state + (guide.district ? ' / ' + guide.district : ''),
    'Personal preparation only. No grievance has been submitted.',
    ...guide.steps.map((step, index) => (checked[index] ? '[x] ' : '[ ] ') + step),
    'Official reference links',
    ...guide.sources.filter(source => source.canPresentAsCurrentVerified).map(source =>
      source.title + ' | ' + source.issuingAuthority + ' | ' + source.sourceUrl + ' | checked ' + source.lastVerifiedAt),
    ...(!guide.stateAvailable ? ['State source unavailable or needs review.'] : []),
    'Confirm current procedures with the authority. Do not include identity numbers, OTPs or passwords.',
  ].join('\n');
}
