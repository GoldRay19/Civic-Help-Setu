import { validateNoCredentialsOrSensitivePII } from '../../services/bocwBenefitReconciliationService.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import { dateOK, jurisdictions, provenance, references } from './sources.js';

export const topics = {
  registration: {
    label: 'Registration and record correction',
    situations: ['First registration', 'Existing record needs correction', 'Registration status unknown'],
    questions: [
      'Does the establishment already have a record, and who starts the worker registration?',
      'Which office can correct the existing entry and what evidence of the change is needed?',
      'How can I check whether a record already exists before starting another registration?',
    ],
    evidence: ['Employment or establishment confirmation', 'Existing registration acknowledgement, if any', 'Record of the detail to correct, if relevant'],
  },
  contribution: {
    label: 'Contribution check',
    situations: ['Payslip deduction only', 'Employer receipt only', 'Records disagree', 'Neither record available'],
    questions: [
      'Please trace the remittance for the deduction period and confirm whether it appears in the board record.',
      'Can you confirm which worker record and period the employer receipt covers?',
      'Please reconcile the period on the payslip with the remittance and board entry and explain any difference.',
      'Which office can provide the employer remittance history and confirm the board entry?',
    ],
    evidence: ['Pay period and deduction line on a redacted payslip', 'Employer remittance receipt for the same period', 'Board contribution statement or confirmation'],
  },
  benefit: {
    label: 'Benefit application and decision',
    situations: ['Preparing an application', 'Awaiting a decision', 'More evidence requested', 'Decision needs clarification'],
    questions: [
      'Which current scheme form, contribution proof and supporting documents should I use?',
      'Please confirm the stage of my application and whether any evidence is outstanding.',
      'Which item in the notice is missing, and how can I provide it through an official channel?',
      'Please explain the written decision and identify any applicable correction or review procedure.',
    ],
    evidence: ['Current scheme notice and application form', 'Membership or contribution confirmation, if requested', 'Scheme-specific evidence listed on the form', 'Application receipt and any decision or deficiency notice'],
  },
};

export const states = [...Object.keys(jurisdictions), 'Other state or UT', 'Jurisdiction unclear'];
export const actors = ['Employer or payroll', 'Board office', 'District office', 'Grievance office'];
export const noticeItems = ['Registration record', 'Contribution period', 'Supporting document', 'Reason unclear'];
export const stages = {
  sent: 'Request sent', receipt: 'Acknowledgement received', notice: 'Further information requested',
  supplied: 'Information supplied', reply: 'Response received', decision: 'Written decision received',
  correction: 'Correction requested', follow: 'Follow-up sent', escalation: 'Grievance raised', closed: 'Closed in my register',
};

// These are local history dependencies only. An office may reply without issuing a receipt.
const pending = ['receipt', 'notice', 'reply', 'decision', 'follow'];
const answered = ['correction', 'follow', 'escalation', 'closed'];
const transitions = {
  start: ['sent', 'receipt', 'notice', 'reply', 'decision'],
  sent: pending, receipt: ['notice', 'reply', 'decision', 'follow', 'escalation'],
  notice: ['supplied', 'correction', 'follow', 'decision'], supplied: pending,
  reply: answered, decision: answered, correction: pending, follow: [...pending, 'escalation'],
  escalation: pending, closed: ['follow'],
};

export function allowedEvents(history) {
  return transitions[history.at(-1)?.stage || 'start'];
}

export function createPlan({ state, topic, situation }) {
  if (!states.includes(state) || !Object.hasOwn(topics, topic) || !topics[topic].situations.includes(situation)) {
    throw new Error('Select a jurisdiction, topic and matching situation.');
  }
  return { state, topic, situation, history: [], notes: [], checked: [] };
}

export function addEvent(plan, { stage, actor, date, related, subject }, today) {
  if (!allowedEvents(plan.history).includes(stage) || !actors.includes(actor)) {
    throw new Error('Choose a next step and the office involved.');
  }
  if (!dateOK(date) || date > today || date < plan.history.at(-1)?.date) {
    throw new Error('Use a real date on or after the last update and no later than today.');
  }
  if (related && !plan.history.some(event => event.id === related)) {
    throw new Error('Choose an earlier entry in this enquiry.');
  }
  if (subject && (!['notice', 'decision'].includes(stage) || !noticeItems.includes(subject))) {
    throw new Error('Choose the subject stated in the notice or decision.');
  }
  const entry = { id: 'E' + (plan.history.length + 1), date, stage, actor, related: related || '', subject: subject || '' };
  if (plan.history.some(event => event.date === date && event.actor === actor && event.stage === stage &&
    event.related === entry.related && event.subject === entry.subject)) {
    throw new Error('This update is already recorded.');
  }
  return { ...plan, history: [...plan.history, entry] };
}

export function addNote(plan, { kind, text }) {
  const value = typeof text === 'string' ? text.normalize('NFKC').trim() : '';
  if (!['Private note', 'Community observation'].includes(kind) || !value || value.length > 300 ||
      sanitizePlainText(value) !== value || !validateNoCredentialsOrSensitivePII(value).safe ||
      /(?:\p{Nd}[\s./-]*){7}|\b(?:otp|password|pin|passcode|aadhaar|token|bearer|login|secret)\b|@|https?:|[a-z]{5}\d{4}[a-z]/iu.test(value)) {
    throw new Error('Use a short plain note without credentials, contact details, links or identity numbers.');
  }
  return { ...plan, notes: [...plan.notes, { kind, text: value }] };
}

export function preparation(plan) {
  const topic = topics[plan.topic];
  const last = plan.history.at(-1)?.stage;
  const items = ['Confirm the board named on the establishment record', ...topic.evidence];
  if (last === 'notice') {
    items.push('Match each requested item to the latest notice');
    const subject = plan.history.at(-1).subject;
    if (subject) items.push('Ask the issuing office to confirm the notice details — ' + subject);
  }
  if (last === 'decision' || last === 'reply') items.push('Check the written reasons and any stated review channel');
  items.push('Keep a dated acknowledgement or a copy of your enquiry');
  return items;
}

export function enquiry(plan) {
  const topic = topics[plan.topic];
  const latest = plan.history.at(-1);
  return [
    'To the ' + (jurisdictions[plan.state]?.board || 'office responsible for labour welfare') + ',',
    'I am seeking guidance on ' + topic.label.toLowerCase() + '.',
    'My situation — ' + plan.situation + '.',
    latest && 'My latest recorded update — ' + eventText(latest) + '.',
    topic.questions[topic.situations.indexOf(plan.situation)],
    latest?.stage === 'notice' && 'Please confirm how to respond to the latest notice.',
    'Please confirm the responsible office and the current instructions in writing.',
  ].filter(Boolean).join('\n');
}

export function eventText(event) {
  return [event.id, event.date, event.actor, stages[event.stage], event.subject,
    event.related && 'Linked to ' + event.related].filter(Boolean).join(' · ');
}

export function exportText(plan, today) {
  const board = jurisdictions[plan.state];
  return [
    'Labour welfare preparation · ' + plan.state + ' · ' + today,
    'User-prepared information. The authority decides the outcome. Nothing was filed here.',
    !board && 'Board unconfirmed. Confirm jurisdiction before using this enquiry.',
    plan.topic === 'contribution' && board?.conflict,
    'Enquiry draft', enquiry(plan), 'Preparation checklist',
    ...preparation(plan).map(item => (plan.checked.includes(item) ? '[x] ' : '[ ] ') + item),
    'User-recorded history', ...plan.history.map(eventText),
    'Official sources for confirmation',
    ...references(plan, today).map(ref => [ref.title, ref.url, provenance(ref)].filter(Boolean).join(' · ')),
  ].filter(Boolean).join('\n');
}
