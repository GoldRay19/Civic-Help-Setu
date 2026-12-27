import { GRIEVANCE_CATEGORIES as categories } from '../../services/publicHospitalGrievanceNavigatorService.js';
import { inspectPrivacyRisks } from '../publicHospitalMedicalRecordGuide/privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import { areas, citation, routesFor, validDay } from './routes.js';

// Preparation prompts only. The office confirms what evidence it requires.
export const topics = {
  [categories.REGISTRATION_WAIT_TIME]: ['Registration or waiting time', 'Service counter and visit date', 'Which counter can check the registration sequence?'],
  [categories.BILLING_DISPUTE]: ['Billing or receipt correction', 'Itemised statement and receipt, with identifiers covered', 'Please explain the disputed line and how to request a corrected statement.'],
  [categories.RECORDS_ACCESS]: ['Access to records', 'Copy request date and list of missing document types', 'What is the secure process for requesting a copy or correcting a missing page?'],
  [categories.SANITATION_HYGIENE]: ['Sanitation or facility access', 'Public area and observation date, without patient images', 'Which office handles the facility concern and can provide a work update?'],
  [categories.PHARMACY_STOCK_SHORTAGE]: ['Pharmacy service', 'Counter visit date and public availability notice, if any', 'Can the pharmacy confirm the service process and next point of contact?'],
  [categories.STAFF_ADMIN_BEHAVIOR]: ['Administrative conduct', 'Service desk and sequence of events, without names', 'Which office reviews administrative conduct and how can I follow up privately?'],
  [categories.EMERGENCY_ADMISSION_DENIAL]: ['Past emergency admission concern', 'Date and service desk involved, without clinical records', 'How can I request administrative review of the admission process?'],
};

export const offices = ['Hospital office', 'District health office', 'State health office', 'Public grievance portal', 'Other or unconfirmed office'];
export const noticeTypes = ['Clarification requested', 'Correction requested', 'Office or process change', 'Closure notice'];
export const kinds = ['Private note', 'Community observation'];
export const stages = {
  sent: 'Enquiry sent', receipt: 'Acknowledgement received', transfer: 'Transferred',
  notice: 'Notice received', correction: 'Correction sent', reminder: 'Follow-up sent',
  partial: 'Partial response', reply: 'Response received', review: 'Review requested',
  closed: 'Closed in my log', reopened: 'Enquiry reopened with office',
};

function requireInput(ok, message) {
  if (!ok) throw new Error(message);
}

export function startCase({ area, topic }) {
  requireInput(Object.hasOwn(areas, area) && Object.hasOwn(topics, topic), 'Select a listed hospital or Other, and a concern.');
  return { area, topic, history: [], notes: [], checks: [], blocked: [] };
}

export function addNote(item, { kind, text }, date) {
  const value = typeof text === 'string' ? text.normalize('NFKC').trim() : '';
  const risks = inspectPrivacyRisks(value);
  requireInput(kinds.includes(kind) && validDay(date), 'Choose a note type and check the device date.');
  requireInput(value && value.length <= 240 && sanitizePlainText(value) === value &&
    !risks.hasSensitiveIdentifiers && !risks.hasNamesOrFamilyDetails && !risks.hasCredentials &&
    !/[\p{Nd}@]|https?:|\b(?:passcode|password|otp|pin|token|aadhaar|aadhar|uhid|abha|diagnosis|prescription|login)\b/iu.test(value),
  'Use a short administrative note without numbers, names, contacts, links, medical details or credentials.');
  return { ...item, notes: [...item.notes, { kind, date, text: value }] };
}

// Each outgoing contact starts a thread. Receipts refer to that contact even when delayed.
const outgoing = ['sent', 'correction', 'reminder', 'review', 'reopened'];
export function pendingReceipts(item) {
  const acknowledged = new Set(item.history.filter(e => e.type === 'receipt').map(e => e.related));
  return item.history.filter(e => outgoing.includes(e.type) && !acknowledged.has(e.id));
}

function lastStep(item) {
  return item.history.findLast(e => e.type !== 'receipt');
}

// These transitions govern a resident's record, not official eligibility to escalate.
export function choices(item) {
  const last = lastStep(item);
  if (!last) return ['sent'];
  if (last.type === 'closed') return ['reopened'];
  const options = ['transfer', 'notice', 'partial', 'reply', 'reminder', 'correction'];
  if (pendingReceipts(item).length) options.unshift('receipt');
  if (['partial', 'reply'].includes(last.type) || last.notice === 'Closure notice') options.push('review', 'closed');
  return options;
}

export function record(item, fields, today) {
  const { date, type, office, to = '', notice = '', related = '' } = fields;
  requireInput(choices(item).includes(type) && offices.includes(office), 'Select an available step and office.');
  requireInput(validDay(date) && validDay(today) && date <= today && !(date < item.history.at(-1)?.date),
    'Log events oldest first, up to today.');
  requireInput(type === 'receipt' ? pendingReceipts(item).some(e => e.id === related) : !related,
    'Choose a request without an acknowledgement.');
  requireInput(type === 'notice' ? noticeTypes.includes(notice) : !notice, 'Select a notice type for this event.');
  requireInput(type === 'transfer' ? offices.includes(to) && to !== office : !to, 'Choose a different receiving office.');
  const parent = type === 'receipt' ? related : lastStep(item)?.id;
  const previous = item.history.at(-1);
  requireInput(!previous || previous.type !== type || previous.office !== office ||
    previous.date !== date || previous.to !== to || previous.notice !== notice || previous.related !== related,
  'This update is already recorded.');
  const event = { id: 'E' + (item.history.length + 1), type, date, office, to, notice, related, parent };
  return { ...item, history: [...item.history, event] };
}

export const eventLabel = e => [e.id, e.date, stages[e.type], e.office, e.to && 'To ' + e.to,
  e.notice, e.parent && (e.type === 'receipt' ? 'For ' : 'After ') + e.parent].filter(Boolean).join(' · ');

export function promptFor(item) {
  const last = lastStep(item);
  if (!last) return 'Please confirm the appropriate office and how to obtain an acknowledgement.';
  if (last.type === 'closed') return 'Please confirm where to obtain the final written response.';
  if (last.type === 'transfer') return 'Please confirm whether ' + last.to + ' received the transfer and who will respond.';
  if (last.type === 'notice') return 'Please clarify the notice dated ' + last.date + ' and any action or secure channel required.';
  if (last.type === 'partial') return 'Please address the outstanding points and confirm whether a further reply is planned.';
  if (last.type === 'reply') return 'Please explain the response and confirm any available correction or review process.';
  if (pendingReceipts(item).some(e => e.id === last.id)) return 'Please confirm receipt of the correspondence sent on ' + last.date + '.';
  return 'Please provide the current status and the next step in writing.';
}

export function checklist(item) {
  const rows = ['Confirm the facility and office handling the concern', topics[item.topic][1],
    'Keep a dated copy of your enquiry and any acknowledgement privately',
    'Remove personal and clinical details from material before sharing'];
  if (item.history.some(e => e.type === 'transfer')) rows.push('Transfer notice and receiving office confirmation');
  if (item.history.some(e => e.type === 'notice')) rows.push('Notice and any clarification or correction sent');
  if (item.history.some(e => ['partial', 'reply'].includes(e.type))) rows.push('Written reply and list of points still open');
  return rows;
}

export function buildExport(item, today) {
  const [label, , question] = topics[item.topic];
  const routes = routesFor(item.area, today, item.blocked);
  return [
    'Hospital grievance preparation · ' + today, areas[item.area].label, label,
    'Resident record only. No filing or official finding. The competent authority decides the response.',
    '', 'Draft enquiry for the responsible office', question, promptFor(item),
    '', 'Suggested documents and checks', ...checklist(item).map(row => (item.checks.includes(row) ? '[x] ' : '[ ] ') + row),
    '', 'User-entered chronology · unverified', ...(item.history.length ? item.history.map(eventLabel) : ['No events recorded']),
    '', 'Public sources', ...(routes.length ? routes.map(citation) : ['No verified local route. Confirm with the hospital.']),
  ].join('\n');
}
