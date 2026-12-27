import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions.js';

export const RTI_PLANNER_SOURCES = {
  act: { title: 'Right to Information Act, 2005 · sections 5–11 and 19',
    url: 'https://upload.indiacode.nic.in/showfile?actid=AC_CEN_26_36_00004_200522_1517807322955&filename=a2005-22.pdf&type=actfile',
    issuingAuthority: 'Government of India · India Code', jurisdiction: 'India · Central Act',
    enactmentDate: '2005-06-15', effectiveDate: '2005-10-12', lastVerifiedAt: '2026-12-26T04:21:08Z' },
  central: { title: 'Central RTI Online portal', url: 'https://rtionline.gov.in/',
    issuingAuthority: 'Department of Personnel and Training · Government of India',
    jurisdiction: 'Central public authorities listed on this portal', enactmentDate: null,
    effectiveDate: null, lastVerifiedAt: '2026-12-26T04:21:08Z' },
  rules: { title: 'DoPT RTI guidance and state portal links', url: 'https://rti.dopt.gov.in/',
    issuingAuthority: 'Department of Personnel and Training · Government of India',
    jurisdiction: 'Central guidance; state and UT rules may differ', enactmentDate: null,
    effectiveDate: null, lastVerifiedAt: '2026-12-26T04:21:08Z' },
  cic: { title: 'Central Information Commission second appeals', url: 'https://www.cic.gov.in/second-appeal',
    issuingAuthority: 'Central Information Commission · Government of India',
    jurisdiction: 'Central Information Commission matters', enactmentDate: null,
    effectiveDate: null, lastVerifiedAt: '2026-12-26T04:21:08Z' },
};

export const RTI_PLANNER_SUBJECTS = {
  roads: { label: 'Roads and public works', record: 'the approved work order and recorded progress report',
    central: 'central public works or highway authority', state: 'state public works department', local: 'municipal or district works office' },
  land: { label: 'Land and revenue', record: 'the recorded status of the specified land-record application',
    central: 'central land-holding public authority', state: 'state revenue department', local: 'district revenue office' },
  transport: { label: 'Transport', record: 'the relevant inspection report or recorded application status',
    central: 'central transport ministry or agency', state: 'state transport department', local: 'regional transport office' },
  food: { label: 'Food and civil supplies', record: 'the published allocation or stock statement',
    central: 'central food and public distribution authority', state: 'state food and civil supplies department', local: 'district supply office' },
  education: { label: 'Education', record: 'the published order or recorded service status',
    central: 'central education ministry or institution', state: 'state education department', local: 'district education office or public institution' },
};

export const RTI_DAY_RULES = Object.freeze({ transfer: 5, response: 30, assistant: 5,
  thirdParty: 40, firstAppeal: 30, disposal: 30, extendedDisposal: 45, secondAppeal: 90 });

export function validRtiDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function addRtiDays(date, days) {
  if (!validRtiDate(date) || !Number.isSafeInteger(days) || days < 0) return null;
  const result = new Date(Date.parse(date) + days * 86400000);
  return Number.isFinite(result.getTime()) && result.getUTCFullYear() <= 9999 ? result.toISOString().slice(0, 10) : null;
}

export function suggestRtiAuthority({ scope, state, subject }) {
  if (!Object.hasOwn(RTI_PLANNER_SUBJECTS, subject) || !['central', 'state', 'local'].includes(scope) ||
      (scope !== 'central' && !INDIAN_STATES_AND_UTS.includes(state))) return null;
  return {
    label: 'Possible ' + RTI_PLANNER_SUBJECTS[subject][scope] + ' · ' +
      (scope === 'central' ? 'CPIO' : 'SPIO / PIO in ' + state),
    source: scope === 'central' ? 'central' : 'rules',
    note: scope === 'central' ? 'Central portal covers listed Central public authorities only.' :
      'Confirm the record holder and state rules with the authority. The Central portal does not cover state or local authorities.',
  };
}

// Calendar-day estimates. Special cases remain explicit when dates or facts are missing.
export function planRtiTimeline(input = {}) {
  const { received, transfer, transferredReceived, feeSent, feePaid, reply, appeal, appealReceived, decision,
    viaAssistant = false, thirdParty = false, life = false, extended = false, outcome = 'pending',
    ruleVerified = false, triggerVerified = false } = input;
  const dates = [received, transfer, transferredReceived, feeSent, feePaid, reply, appeal, appealReceived, decision];
  if (!validRtiDate(received) || dates.some(d => d && !validRtiDate(d)) ||
      !['pending', 'partial', 'refused', 'full'].includes(outcome)) return { ok: false, error: 'Enter valid calendar dates and a response status.' };
  const anchor = transferredReceived || received;
  if ((transfer && transfer < received) || (transferredReceived && (!transfer || transferredReceived < transfer)) ||
      (feeSent && feeSent < anchor) || (feePaid && (!feeSent || feePaid < feeSent)) ||
      (reply && reply < anchor) || (outcome !== 'pending' && !reply) ||
      (outcome === 'pending' && reply) || (reply && ((feePaid && reply < feePaid) || (feeSent && reply < feeSent))) ||
      (appeal && (appeal < received || (reply && appeal < reply))) ||
      (appealReceived && (!appeal || appealReceived < appeal)) ||
      (decision && (!appeal || decision < (appealReceived || appeal))))
    return { ok: false, error: 'Check the order of the recorded dates and the response status.' };
  if (!ruleVerified || !triggerVerified) {
    return {
      ok: true,
      transferEstimate: null,
      responseDue: null,
      firstAppealBy: null,
      firstDecisionEstimate: null,
      extendedEstimate: null,
      secondAppealBy: null,
      awaitingVerification: true,
      notes: ['No date ranges calculated. Verify the applicable official rule and the triggering receipt or decision date first.'],
    };
  }
  const notes = [];
  let responseDue = null;
  if (life) notes.push('Section 7(1) provides 48 hours for life or liberty matters. Confirm the exact receipt time and applicability urgently with the authority.');
  else if (transfer && !transferredReceived) notes.push('Record when the receiving authority received the transfer before estimating its response.');
  else if (((thirdParty || transfer || feeSent) && viaAssistant) || (thirdParty && (feeSent || transfer))) {
    notes.push('Combined special circumstances need authority confirmation. No response date is estimated.');
  } else if (feeSent && !feePaid) notes.push('Section 7(3)(a) excludes the period between dispatch of the fee intimation and payment. Record payment before estimating the response date.');
  else {
    const pause = feeSent ? (Date.parse(feePaid) - Date.parse(feeSent)) / 86400000 : 0;
    responseDue = addRtiDays(anchor, (thirdParty ? RTI_DAY_RULES.thirdParty : RTI_DAY_RULES.response) +
      (viaAssistant ? RTI_DAY_RULES.assistant : 0) + pause);
  }
  if (transfer) notes.push('Section 6(3) requires transfer within five days of receipt. The receiving date is user-entered; confirm the applicable response clock.');
  if (thirdParty) notes.push('Section 11 applies only where its consultation conditions are met. The decision period can be 40 days.');
  if (feeSent && feePaid) notes.push('The estimate excludes the recorded interval between fee dispatch and payment under section 7(3)(a).');
  if (viaAssistant) notes.push('Section 5(2) adds five days to the section 7(1) response period for requests given to an Assistant PIO.');
  if (appeal && !appealReceived && !decision) notes.push('Record the first appeal receipt date to estimate the ordinary disposal period.');
  const appealAnchor = outcome === 'full' ? null : reply || responseDue;
  const firstAppealBy = appealAnchor ? addRtiDays(appealAnchor, RTI_DAY_RULES.firstAppeal) : null;
  const firstDecisionEstimate = appealReceived ? addRtiDays(appealReceived, RTI_DAY_RULES.disposal) : null;
  const extendedEstimate = appeal ? addRtiDays(appeal, RTI_DAY_RULES.extendedDisposal) : null;
  const secondAnchor = decision || (appeal ? (extended ? extendedEstimate : firstDecisionEstimate) : null);
  return {
    ok: true, transferEstimate: addRtiDays(received, RTI_DAY_RULES.transfer), responseDue, firstAppealBy,
    firstDecisionEstimate, extendedEstimate, secondAppealBy: secondAnchor ? addRtiDays(secondAnchor, RTI_DAY_RULES.secondAppeal) : null,
    notes,
  };
}

export function buildRecordRequest({ subject, recordRef, period }) {
  const category = Object.hasOwn(RTI_PLANNER_SUBJECTS, subject) ? RTI_PLANNER_SUBJECTS[subject] : null;
  if (!category || typeof recordRef !== 'string' || !recordRef.trim() || recordRef.length > 100 ||
      typeof period !== 'string' || !period.trim() || period.length > 80) return null;
  return 'Please provide copies of ' + category.record + ' for ' + recordRef.trim() +
    ', covering ' + period.trim() + '. If any part is held by another public authority, please consider section 6(3).';
}

export function validProofSuffix(value) {
  return typeof value === 'string' && /^[a-z0-9]{0,4}$/i.test(value);
}

export const RTI_SESSION_KEY = 'rti_deadline_planner_session_v1';
const dateKeys = ['received', 'transfer', 'transferredReceived', 'feeSent', 'feePaid', 'reply', 'appeal', 'appealReceived', 'decision'];
const flagKeys = ['viaAssistant', 'thirdParty', 'life', 'extended'];

// Store only structured planning fields. Free text and drafts are excluded.
export function serializeRtiSession(fields, checks = []) {
  const restored = {};
  for (const key of dateKeys) {
    if (fields[key] && !validRtiDate(fields[key])) return null;
    restored[key] = fields[key] || '';
  }
  for (const key of flagKeys) restored[key] = fields[key] === true;
  restored.scope = ['central', 'state', 'local'].includes(fields.scope) ? fields.scope : '';
  restored.state = INDIAN_STATES_AND_UTS.includes(fields.state) ? fields.state : '';
  restored.subject = Object.hasOwn(RTI_PLANNER_SUBJECTS, fields.subject) ? fields.subject : '';
  restored.outcome = ['pending', 'partial', 'refused', 'full'].includes(fields.outcome) ? fields.outcome : 'pending';
  if (!validProofSuffix(fields.proof || '')) return null;
  restored.proof = fields.proof || '';
  return { version: 1, fields: restored, checks: checks.filter(i => Number.isInteger(i) && i >= 0 && i < RTI_APPEAL_CHECKS.length) };
}

export function restoreRtiSession(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.version !== 1 || !parsed.fields || !Array.isArray(parsed.checks)) return null;
    return serializeRtiSession(parsed.fields, parsed.checks);
  } catch { return null; }
}

export const RTI_APPEAL_CHECKS = [
  'Copy of the original request and receipt',
  'Reply or transfer notice, if received',
  'Dates and any fee intimation or payment proof',
  'Specific unanswered items or reasons for disagreement',
  'Correct First Appellate Authority and applicable filing instructions',
];

export function formatRtiSummary({ plan, route, draft = '', proof = '', recorded = {}, checks = [] }) {
  return [
    'Private RTI preparation summary — estimates for review, not legal advice or a filing',
    route ? 'Likely authority: ' + route.label : 'Authority: not selected',
    'User-entered dates',
    ...Object.entries({ received: 'Receipt', transfer: 'Transfer', transferredReceived: 'Receiving office receipt',
      feeSent: 'Fee notice dispatch', feePaid: 'Fee paid', reply: 'Reply received',
      appeal: 'First appeal filed', appealReceived: 'First appeal received', decision: 'First appeal decision' })
      .filter(([key]) => validRtiDate(recorded[key])).map(([key, label]) => label + ': ' + recorded[key]),
    ...(plan?.ok ? [
      'Response estimate: ' + (plan.responseDue || 'Confirm with authority'),
      'First appeal estimate: ' + (plan.firstAppealBy || 'Not calculated'),
      'First appeal decision estimate: ' + (plan.firstDecisionEstimate || 'Not calculated'),
      'Extended decision estimate: ' + (plan.extendedEstimate || 'Not calculated'),
      'Second appeal estimate: ' + (plan.secondAppealBy || 'Not calculated'), ...plan.notes,
    ] : ['No date estimate prepared.']),
    'Draft for review: ' + (draft || 'None'), 'First appeal preparation checklist',
    ...RTI_APPEAL_CHECKS.map((item, index) => (checks.includes(index) ? '[x] ' : '[ ] ') + item),
    'Masked payment reference suffix: ' + (proof || 'None'),
    'Official sources', ...Object.values(RTI_PLANNER_SOURCES).map(s => [
      s.title, s.issuingAuthority, s.jurisdiction, s.enactmentDate ? 'enacted ' + s.enactmentDate : '',
      s.effectiveDate ? 'effective ' + s.effectiveDate : '', s.url, 'last verified (UTC) ' + s.lastVerifiedAt,
    ].filter(Boolean).join(' · ')),
    'Confirm applicable rules, dates and filing channels with the authority.',
  ].join('\n');
}
