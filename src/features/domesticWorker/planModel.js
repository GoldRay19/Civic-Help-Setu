import { areas, citation, today, validDate } from './catalog';

export const EVIDENCE_ITEMS = Object.freeze([
  'Dates or days worked',
  'Pay agreed or discussed',
  'Payments received',
  'Messages, receipts, or other records',
]);

export const CASE_EVENT_TYPES = Object.freeze([
  'Work or payment event',
  'Communication',
  'Application or complaint step',
  'Acknowledgement',
  'Notice received',
  'Response received',
  'Review or appeal step',
]);

export const CHECKLIST_ITEMS = Object.freeze([
  'List work dates or periods and the pay discussed, if known.',
  'Note payments received and any difference you want to ask about.',
  'Keep copies of messages, receipts, or acknowledgements you already have; uploads are not needed here.',
  'Ask the relevant official office which process and jurisdiction apply to domestic work.',
  'Record any response or next step only after you receive it from the authority.',
]);

export const blankDraft = (area = 'IN') => ({
  version: 2,
  date: today(),
  area: Object.hasOwn(areas, area) ? area : 'IN',
  district: '',
  evidence: [],
  checklist: [],
  note: '',
  events: [],
});

const shortText = (value, max = 240) => typeof value === 'string' && value.length <= max;

export function restorePlanDraft(data, sourceId, initialArea = 'IN') {
  if (!data || typeof data !== 'object' || data.source !== sourceId) throw Error('Invalid source');
  if (!validDate(data.date) || data.date > today() || !shortText(data.note, 1200)) throw Error('Invalid plan');
  if (!Array.isArray(data.evidence) || data.evidence.length > EVIDENCE_ITEMS.length ||
      !data.evidence.every((item) => EVIDENCE_ITEMS.includes(item))) throw Error('Invalid evidence');

  if (data.version === 1) {
    return { ...blankDraft(initialArea), date: data.date, evidence: [...new Set(data.evidence)], note: data.note };
  }
  if (data.version !== 2 || !Object.hasOwn(areas, data.area) || !shortText(data.district, 80) ||
      !Array.isArray(data.checklist) || data.checklist.length > CHECKLIST_ITEMS.length ||
      !data.checklist.every((item) => CHECKLIST_ITEMS.includes(item)) ||
      !Array.isArray(data.events) || data.events.length > 100 ||
      !data.events.every((event) => event && CASE_EVENT_TYPES.includes(event.type) &&
        validDate(event.date) && event.date <= today() && shortText(event.authority, 100) &&
        shortText(event.reference, 80) && shortText(event.note, 500))) throw Error('Invalid plan');

  return {
    ...blankDraft(data.area),
    date: data.date,
    area: data.area,
    district: data.district.trim(),
    evidence: [...new Set(data.evidence)],
    checklist: [...new Set(data.checklist)],
    note: data.note,
    events: data.events.map((event) => ({
      type: event.type,
      date: event.date,
      authority: event.authority.trim(),
      reference: event.reference.trim(),
      note: event.note.trim(),
    })),
  };
}

export function isValidPlanDraft(draft) {
  try {
    restorePlanDraft({ ...draft, source: 'local-check' }, 'local-check');
    return true;
  } catch {
    return false;
  }
}

export function buildPlanSummary(draft, row, sources) {
  const events = [...draft.events].sort((a, b) => a.date.localeCompare(b.date));
  return [
    'PRIVATE PREPARATION SUMMARY · user-entered information, not verified findings',
    row.title,
    `Work location entered: ${areas[draft.area]}${draft.district ? ` · ${draft.district} district (user-entered)` : ''}`,
    `Plan date: ${draft.date}`,
    'Selected resource reference: ' + citation(row, draft.area),
    '',
    'Wage and board source notes (official records; applicability may be unknown):',
    ...sources.map((source) => `${source.scope} · ${source.jurisdiction.state || 'India'} · ${source.authority} · ${source.title} · published ${source.publicationDate || 'not stated'} · effective from ${source.effectiveFrom || 'not stated'} · effective until ${source.effectiveUntil || 'not stated'} · last checked ${source.lastVerified} · ${source.url} · ${source.note}`),
    sources.length ? '' : 'No state-specific source is indexed for this selection. Confirm the route with an official authority.',
    'Evidence inventory: ' + (draft.evidence.join('; ') || 'None selected'),
    'Preparation checklist:',
    ...CHECKLIST_ITEMS.map((item) => `${draft.checklist.includes(item) ? '[x]' : '[ ]'} ${item}`),
    'User notes: ' + (draft.note || 'None'),
    'User-entered case events:',
    ...(events.length ? events.map((event) => `${event.date} · ${event.type}${event.authority ? ` · ${event.authority}` : ''}${event.reference ? ` · reference entered by user: ${event.reference}` : ''}${event.note ? ` · ${event.note}` : ''}`) : ['None']),
    '',
    'This is not legal advice, an eligibility decision, a wage calculation, or proof of filing. No application was submitted by this tool.',
    'Review every detail and remove sensitive information before sharing. Anyone with this exported file can read it.',
  ].join('\n');
}
