import { seed, states } from './trace';

const scopes = new Map([
  ['dmrc-mundka', ['Delhi', 'Delhi Metro Rail Corporation (DMRC)', 'cag.gov.in']],
  ...seed.map(row => [row.id, [row.state, row.source.authority, new URL(row.source.url).host]])
]);

export const steps = [
  ['award', 'Award', 'Match the work, agency and contract reference in the award notice.'],
  ['security', 'Performance security', 'Check the contract guarantee and any release notice. This safeguard is separate from the bid deposit.'],
  ['completion', 'Completion certificate', 'Compare when the agency accepted the work with the date it issued the certificate.'],
  ['defects', 'Defect liability', 'Look for the period for fixing faults and any repair or maintenance certificate.']
];
export const choices = ['To check', 'Reference located', 'Request a copy', 'Ask about a difference'];
const text = value => typeof value === 'string' && !!value.trim();
function validDate(value) {
  return text(value) && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value);
}

export function validateIndex(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Invalid catalogue');
  const latest = new Map();
  const seen = new Set();
  for (const row of rows) {
    const previous = latest.get(row.id);
    const key = JSON.stringify([row.url, row.project, row.version]);
    if (!Number.isInteger(row.version) || seen.has(key) || row.version !== (previous?.version ?? 0) + 1) throw Error('Duplicate or missing revision');
    const scope = scopes.get(row.id);
    if (!scope || row.jurisdiction !== scope[0] || row.agency !== scope[1] || !states.includes(row.jurisdiction) || (previous && ['agency', 'jurisdiction', 'project'].some(k => previous[k] !== row[k])))
      throw Error('Check jurisdiction');
    const url = new URL(row.url);
    if (url.host !== scope[2] || url.protocol !== 'https:' || url.username || url.password ||
      ![row.id, row.agency, row.issuer, row.title, row.dateType, row.project, row.review].every(text) ||
      !validDate(row.date) || !validDate(row.checked?.slice(0, 10)) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(row.checked) ||
      !(Date.parse(row.checked) >= Date.parse(row.date) && Date.parse(row.checked) <= now) ||
      (previous && previous.checked >= row.checked) ||
      !['verified', 'unverified', 'incomplete', 'conflicting', 'unavailable', 'superseded'].includes(row.status))
      throw Error('Check source');
    const events = new Set();
    if (!Array.isArray(row.events) || !row.events.some(e => e.kind === 'award')) throw Error('Missing award');
    for (const event of row.events) {
      const ref = event.kind + '/' + event.date;
      if (events.has(ref) || !steps.some(([kind]) => kind === event.kind) || !text(event.text) ||
        !text(event.date) || !validDate(event.date.length === 7 ? event.date + '-01' : event.date) ||
        event.date > row.checked.slice(0, 10) || (event.conflict !== undefined && !text(event.conflict)))
        throw Error('Check chronology');
      events.add(ref);
    }
    latest.set(row.id, row);
    seen.add(key);
  }
  return [...latest.values()];
}

export function flags(row, now = Date.now()) {
  const warnings = new Set();
  if (row.status !== 'verified') warnings.add(row.status);
  if (steps.some(([kind]) => !row.events.some(e => e.kind === kind))) warnings.add('incomplete');
  if (row.events.some(e => e.conflict)) warnings.add('conflicting');
  if (now - Date.parse(row.checked) >= 90 * 86400000) warnings.add('stale');
  return [...warnings].join(' · ') || 'verified historical source';
}

// A local draft can only select checklist options, never change the catalogue.
export function readDraft(raw, row) {
  const draft = JSON.parse(raw);
  if (draft?.id !== row.id || draft.version !== row.version || Object.keys(draft).length !== 3 ||
      !Array.isArray(draft.answers) || draft.answers.length !== steps.length ||
      !draft.answers.every(n => Number.isInteger(n) && choices[n])) throw Error('Invalid draft');
  return draft.answers;
}
