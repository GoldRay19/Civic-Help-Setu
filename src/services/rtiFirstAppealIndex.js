import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions.js';
import { addRtiDays, validRtiDate, RTI_DAY_RULES } from './rtiDeadlinePlanner.js';

export const law = {
  title: 'India Code · Right to Information Act, 2005 · §§6, 7, 11 and 19(1)–(2)',
  url: 'https://www.indiacode.nic.in/bitstream/123456789/19794/1/rti_act_2005.pdf#page=15',
  version: 'India · first appeal rules snapshot 2026-12-25.1',
  checked: '2026-12-25T10:03:52Z',
};

export const offices = {
  dea: {
    name: 'Department of Economic Affairs · Administration I, II and III',
    jurisdiction: 'Central',
    url: 'https://www.dea.gov.in/cpios-faas',
    route:
      'For Administration I, II or III, the DEA directory lists the Director as First Appellate Authority (FAA). Confirm the exact row and current officer before filing.',
  },
  household: {
    name: 'Lok Bhavan · Governor’s Household (Office Administration)',
    jurisdiction: 'Maharashtra',
    url: 'https://lokbhavan.maharashtra.gov.in/en/rti-contacts-pios-apios-aas/',
    route:
      'The Governor’s Household directory lists S. Ramamoorthy as First Appellate Authority. Verify the current officer and branch before filing.',
  },
};
export const scenarios = {
  pending: 'No reply',
  partial: 'Partial reply',
  refused: 'Refusal',
  consultation: 'Applicant · section 11 consultation',
  third: 'Third party · challenge to disclosure order',
};
const advice = {
  pending: 'List unanswered request items and check for any later communication.',
  partial: 'Match each point of the request to the reply and identify omissions.',
  refused: 'Quote the reasons actually given and identify what you want reviewed.',
  consultation:
    'Record the consultation and decision. The section 11 process alone does not establish an exemption.',
  third:
    'Identify the disclosure order and record your representations. The order date is the section 19(2) trigger.',
};
export const eventLabels = {
  application: 'Application date',
  received: 'Public authority receipt date',
  transfer: 'Transfer notice date',
  accepted: 'Receiving authority receipt date',
  reply: 'Date decision received',
  order: 'Disclosure order date',
};
export function events(d) {
  return [
    ...(d.kind === 'third' ? [] : ['application', 'received']),
    ...(d.transferred ? ['transfer', 'accepted'] : []),
    ...(d.kind === 'third'
      ? ['order']
      : d.kind === 'pending' || (d.kind === 'consultation' && !d.decision)
        ? []
        : ['reply']),
  ];
}

export function evidence(d) {
  return [
    ...(d.kind === 'third'
      ? ['Disclosure order', 'Third-party representation']
      : ['RTI request copy', 'Acknowledgement or delivery proof']),
    ...(d.transferred ? ['Transfer notice', 'Receiving office acknowledgement'] : []),
    ...(d.kind === 'consultation' ? ['Consultation record'] : []),
    ...(events(d).includes('reply') ? ['Decision and receipt proof'] : []),
    ...(d.kind === 'partial' ? ['Item-by-item comparison'] : []),
    ...(d.kind === 'refused' ? ['Reasons quoted from refusal'] : []),
    ...(events(d).includes('received') && !events(d).includes('reply')
      ? ['No-response status check']
      : []),
    'Current appellate authority directory entry',
  ];
}

export function routing(d) {
  const office = Object.hasOwn(offices, d.office) ? offices[d.office] : null;
  const jurisdiction = d.jurisdiction;
  if (d.conflict || (office && office.jurisdiction !== jurisdiction))
    return {
      reason:
        'Conflicting authority records. Reconcile the notice and official directory before choosing an FAA.',
    };
  if (
    !['Central', ...INDIAN_STATES_AND_UTS].includes(jurisdiction) ||
    !d.office ||
    (!office && !d.authority?.trim())
  )
    return { reason: 'Identify the responsible public authority and jurisdiction.' };
  if (d.transferred && !d.sender?.trim())
    return { reason: 'Identify the transferring authority and confirm the receiving office.' };
  if (!office)
    return {
      instruction:
        'Directory mapping unavailable. Check the decision and published RTI directory for the designated senior appellate officer in the same public authority.',
    };
  return { instruction: office.route, url: office.url };
}

export function estimate(d, today) {
  const route = routing(d);
  if (route.reason) return { reason: route.reason };
  if (!Object.hasOwn(scenarios, d.kind) || !validRtiDate(today))
    return { reason: 'Check the case type and current date.' };
  const keys = events(d);
  if (keys.some((k) => !validRtiDate(d[k]) || d[k] > today || d[k] < '2005-10-12'))
    return { reason: 'Complete the event dates using valid past or current dates under the Act.' };
  if (keys.some((k, i) => i > 0 && d[k] < d[keys[i - 1]]))
    return { reason: 'Check event order against the recorded dates.' };
  if (d.special)
    return {
      reason: 'Special timing or a disputed transfer needs individual review. No estimate.',
    };
  if (!d.ruleVerified || !d.eventVerified)
    return { reason: 'Confirm the applicable rule, authority and trigger from your records.' };
  let anchor = d.kind === 'third' ? d.order : d.reply;
  let basis = d.kind === 'third' ? 'Disclosure order · §19(2)' : 'Receipt of decision · §19(1)';
  if (!keys.includes('reply') && d.kind !== 'third') {
    if (d.kind === 'consultation')
      return {
        reason:
          'Section 11 can allow 40 days for the decision. Confirm the no-decision appeal trigger with the authority.',
      };
    const receipt = d.transferred ? d.accepted : d.received;
    anchor = addRtiDays(receipt, RTI_DAY_RULES.response);
    basis = 'Expiry of ordinary 30-day response period · §§7(1), 19(1)';
    if (!anchor || today <= anchor)
      return {
        reason: 'The ordinary response period has not yet ended. Recheck for a reply after expiry.',
      };
  }
  const start = addRtiDays(anchor, 1);
  const end = addRtiDays(anchor, RTI_DAY_RULES.firstAppeal);
  if (!start || !end) return { reason: 'Date outside supported range.' };
  return { start, end, basis, anchor, late: today > end };
}

export const caution =
  'Informational calendar days only. Check current law, local rules, holidays and filing arrangements. No exemption is inferred and disclosure is never guaranteed. Nothing is filed here.';
export function outline(d, today) {
  const route = routing(d);
  const period = estimate(d, today);
  const docs = evidence(d);
  const missing = docs.filter((name) => !d.held.includes(name));
  const timing =
    period.reason ||
    [
      period.basis + ' · ' + period.anchor,
      'Indicative days 1–30 · ' + period.start + ' to ' + period.end,
      period.late ? 'Indicative period passed. Ask about available options promptly.' : '',
    ]
      .filter(Boolean)
      .join('\n');
  const text = [
    'First appeal facts · prepared ' + today,
    'Jurisdiction · ' + (d.jurisdiction || 'Unconfirmed'),
    'Responsible authority · ' + (offices[d.office]?.name || d.authority || 'Unconfirmed'),
    d.transferred ? 'Transferred from · ' + (d.sender || 'Unconfirmed') : '',
    route.reason || route.instruction,
    route.url,
    scenarios[d.kind],
    ...events(d).map((k) => eventLabels[k] + ' · ' + (d[k] || 'Missing')),
    d.kind !== 'third' ? 'Acknowledgement · ' + (d.ack ? '••••' + d.ack : 'Suffix omitted') : '',
    'Applicant’s stated concern · ' + (d.grounds || 'To complete'),
    advice[d.kind],
    'Requested action · Please review these facts and communicate a reasoned decision.',
    timing,
    caution,
    'Document index',
    ...docs.map(
      (doc, i) => 'A' + (i + 1) + ' · ' + doc + ' · ' + (d.held.includes(doc) ? 'Held' : 'Missing'),
    ),
    'Missing evidence · ' + (missing.join(', ') || 'None marked missing'),
    law.title,
    law.url,
    law.version,
    'Source check (UTC) · ' + law.checked,
  ]
    .filter(Boolean)
    .join('\n');
  return { timing, text, missing, route };
}
