import { DIMENSION_META, INSPECTION_DIMENSIONS } from '../government-school-building-safety/schemas/governmentSchoolBuildingSafetySchema.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import { citation, freshness, jurisdictions, publicLink, sourcesFor, validDate } from './sources.js';

export const facilities = INSPECTION_DIMENSIONS.filter(id => id !== 'repairFollowUp');
export const facilityName = id => DIMENSION_META[id].plainLabel;
export const documents = ['Facility disclosure', 'Inspection report', 'Repair notice or work order', 'Completion report', 'Correction or amendment'];
export const conditions = ['Available when checked', 'Unavailable', 'Conflicting information'];
export const actors = ['School office', 'School management committee', 'Education office', 'Works or maintenance office', 'Grievance office'];
export const events = {
  request: 'Enquiry sent', receipt: 'Acknowledgement received', inspection: 'Inspection update received',
  planned: 'Repair announced', progress: 'Work reported in progress', completion: 'Completion reported',
  follow: 'Follow-up sent', correction: 'Correction requested', reply: 'Response received',
  closed: 'Closed in my notes', reopened: 'Concern raised again',
};

// Dependencies describe entries in this register, never statutory prerequisites.
export function nextEvents(item) {
  const last = item.history.at(-1)?.type;
  if (last === 'closed') return ['reopened'];
  const choices = ['request', 'inspection', 'planned', 'progress', 'completion', 'correction'];
  if (last) choices.push('reply', 'follow');
  if (item.history.some(e => canAcknowledge(item, e))) choices.push('receipt');
  if (['reply', 'completion'].includes(last)) choices.push('closed');
  return choices;
}

export function canAcknowledge(item, entry) {
  return ['request', 'follow', 'correction', 'reopened'].includes(entry.type) &&
    !item.history.some(e => e.type === 'receipt' && e.related === entry.id);
}

function requireValue(ok, reason) {
  if (!ok) throw new Error(reason);
}

function plain(input, length = 100) {
  const value = typeof input === 'string' ? input.normalize('NFKC').trim() : '';
  requireValue(value && value.length <= length && sanitizePlainText(value) === value &&
    !/(?:\p{Nd}[\s./-]*){6}|[a-z]{5}\d{4}[a-z]|@|https?:|\b(?:otp|password|passcode|aadhaar|aadhar|pin|login|bearer|token|bank account)\b/iu.test(value),
  'Use a short public label or description. Remove personal details, long numbers, credentials and links.');
  return value.replace(/\s+/g, ' ');
}

export function newCase({ area, school, facility }) {
  requireValue(Object.hasOwn(jurisdictions, area) && facilities.includes(facility), 'Choose an authority and facility.');
  return { area, school: plain(school, 70), facility, notices: [], notes: [], history: [], checks: [] };
}

export function addNotice(item, input, today) {
  const { category, condition, published = '', effective = '', reviewedAt = '', replaces = '' } = input;
  requireValue(documents.includes(category) && conditions.includes(condition), 'Choose the document and availability.');
  const url = publicLink(input.url);
  requireValue(url || (!input.url && condition === 'Unavailable'), 'Use a public gov.in or nic.in HTTPS address without a query or fragment. For a missing link, choose Unavailable.');
  // Published circulars often include dates in the public filename.
  if (url && !sourcesFor(item.area, today).some(source => source.url === url)) plain(url.slice(8), 500);
  requireValue([published, effective, reviewedAt].every(d => d === '' || validDate(d)) &&
    published <= (reviewedAt || today) && reviewedAt <= today, 'Check publication and review dates. Do not enter a future check or a publication after the check.');
  const prior = item.notices.find(n => n.id === replaces);
  if (replaces) {
    requireValue(prior && !item.notices.some(n => n.replaces === replaces) &&
      (!published || !prior.published || published >= prior.published), 'Select the latest related notice and check the amendment date.');
  }
  const title = plain(input.title);
  requireValue(!item.notices.some(n => n.title === title && n.url === url && n.published === published && n.condition === condition && n.reviewedAt === reviewedAt),
    'This notice is already recorded.');
  const notice = { id: 'N' + (item.notices.length + 1), title, url, category, condition, published, effective,
    reviewedAt, replaces, authority: plain(input.authority), jurisdiction: jurisdictions[item.area].label };
  return { ...item, notices: [...item.notices, notice] };
}

export function noticeText(item, notice, today) {
  const replacement = item.notices.find(n => n.replaces === notice.id);
  const warning = [notice.condition, freshness(notice, today), notice.effective > today && 'Future effective date',
    notice.replaces && 'Amends ' + notice.replaces, replacement && 'Superseded in this register by ' + replacement.id].filter(Boolean).join(' · ');
  return [notice.id, notice.category, citation({ ...notice, warning })].join(' · ');
}

export function addNote(item, { kind, text, date }, today) {
  requireValue(['Personal note', 'Community observation'].includes(kind) && validDate(date) && date <= today,
    'Choose the note type and a valid date up to today.');
  return { ...item, notes: [...item.notes, { kind, date, text: plain(text, 300) }] };
}

export function addEvent(item, input, today) {
  const { date, type, actor, notice = '', related = '' } = input;
  requireValue(nextEvents(item).includes(type) && actors.includes(actor), 'Choose an available event and office.');
  requireValue(validDate(date) && date <= today && !(date < item.history.at(-1)?.date),
    'Use a valid date from the previous update through today.');
  requireValue(!notice || item.notices.some(n => n.id === notice), 'Choose a notice in this register.');
  const prior = item.history.find(e => e.id === related);
  requireValue(type === 'receipt' ? prior && canAcknowledge(item, prior) : !related || prior,
    'Link this update to a valid earlier request.');
  requireValue(!item.history.some(e => e.type === type && e.actor === actor && e.date === date && e.notice === notice && e.related === related),
    'This update is already recorded.');
  const event = { id: 'E' + (item.history.length + 1), type, actor, date, notice, related };
  return { ...item, history: [...item.history, event] };
}

export const eventText = e => [e.id, e.date, events[e.type], e.actor, e.notice, e.related && 'For ' + e.related].filter(Boolean).join(' · ');

export function followUp(item) {
  const last = item.history.at(-1);
  if (!last) return 'Please identify the current inspection report and the office responsible for any repairs.';
  if (last.type === 'closed') return 'Please confirm where a final public update can be checked.';
  const pending = item.history.filter(e => canAcknowledge(item, e));
  if (pending.length) {
    return 'Please confirm receipt of my correspondence dated ' + [...new Set(pending.map(e => e.date))].join(', ') + ' and identify the office handling it.';
  }
  if (last.type === 'completion') return 'Please identify any public completion report and the latest reinspection record.';
  if (['planned', 'progress'].includes(last.type)) return 'Is there a published work order or an update on the planned repairs?';
  return 'Please confirm the current position and the next step in writing.';
}

const questions = {
  classrooms: 'Which rooms were reviewed, and what arrangements apply during repairs?',
  sanitation: 'Which toilets are usable and what cleaning or repair work is planned?',
  drinkingWater: 'When was the water point last checked and where can the latest report be consulted?',
  electricalSafety: 'Has the issue been referred to a qualified inspector, and is a work update available?',
  fireExits: 'Is there a current inspection record covering the exit routes?',
  ramps: 'What accessible route is available while the access issue is being reviewed?',
};

export function checklist(item) {
  const rows = ['Confirm the school management and responsible maintenance office',
    'Locate the latest disclosure or note its absence', 'Ask about the facility — ' + questions[item.facility],
    'Remove pupil names, images and personal references'];
  if (item.notices.some(n => n.condition !== conditions[0])) rows.push('Request the current public version and clarify discrepancies');
  if (item.history.length) rows.push('Keep the enquiry and any acknowledgement separately');
  if (item.history.some(e => e.type === 'completion')) rows.push('Ask for any published completion and reinspection records');
  return rows;
}

export function summary(item, today) {
  const last = item.history.at(-1);
  return [
    'School repair enquiry · ' + today, item.school, jurisdictions[item.area].label, facilityName(item.facility),
    'Resident preparation only. The authority decides what action is needed. This record cannot establish safety or confirm a filing.',
    '', 'Draft for the responsible office',
    'Regarding ' + item.school + ', please confirm which office handles ' + facilityName(item.facility).toLowerCase() + '.',
    questions[item.facility],
    last && 'My latest recorded update was ' + events[last.type].toLowerCase() + ' on ' + last.date + '.',
    followUp(item),
    item.notices.some(n => n.condition !== conditions[0]) && 'Please clarify any missing or inconsistent notices and identify the current version.',
    '', 'Preparation checklist', ...checklist(item).map(row => (item.checks.includes(row) ? '[x] ' : '[ ] ') + row),
    '', 'User-entered notice references · unverified', ...item.notices.map(n => noticeText(item, n, today)),
    '', 'User-reported history', ...item.history.map(eventText),
    '', 'Official reference pages', ...sourcesFor(item.area, today).map(citation),
  ].filter(line => line !== false && line != null).join('\n');
}
