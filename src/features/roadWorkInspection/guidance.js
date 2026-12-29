import { daysBetween, isIsoDay } from '../../services/recordWorkspaceService.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

export const roadOwners = {
  nhai: { level: 'Central', name: 'NHAI national highway', scope: 'India · section entrusted to NHAI', sources: ['nhai', 'margmitra'] },
  kerala: { level: 'State', name: 'Kerala Public Works Department', scope: 'Kerala · state PWD road', sources: ['kerala', 'dlp'] },
  dhule: { level: 'District', name: 'Dhule Zilla Parishad', scope: 'Maharashtra · district council road', sources: ['dhule', 'maharashtra'] },
  chennai: { level: 'Local body', name: 'Greater Chennai Corporation', scope: 'Tamil Nadu · GCC street', sources: ['chennai'] },
  unknown: { level: 'Other or unknown', name: 'Another road or no clear owner', scope: 'Confirm the maintaining office first', sources: ['directory'] },
  conflict: { level: 'Conflicting records', name: 'The records name different offices', scope: 'Check the latest handover order', sources: ['directory'] },
};

const sourceHosts = {
  nhai: 'nhai.gov.in', margmitra: 'www.pib.gov.in',
  kerala: 'www.pwd.kerala.gov.in', dlp: 'pwdrmms.kerala.gov.in',
  dhule: 'zpdhule.maharashtra.gov.in', maharashtra: 'grievances.maharashtra.gov.in',
  chennai: 'portal.chennaicorporation.gov.in', directory: 'igod.gov.in',
};

export const reviewDays = 90;
export const sourceLabels = {
  current: 'Source checked',
  incomplete: 'Incomplete source',
  unavailable: 'Source unavailable',
  conflicting: 'Conflicting information',
  outdated: 'Outdated · recheck required',
};

const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const hasChoice = (options, value) => typeof value === 'string' && Object.hasOwn(options, value);

// Keep incomplete citations visible, but never recommend a channel on their authority.
function citation(rows, id, today) {
  const matches = rows.filter((row) => row?.id === id);
  const row = matches[0] || {};
  const href = safeHttpUrl(row.url);
  const url = href && new URL(href).origin === 'https://' + sourceHosts[id] ? href : '';
  const age = daysBetween(row.checked, today);
  const complete = [row.title, row.issuer, row.geography, row.version, row.guidance].every(hasText);
  let state = 'current';
  if (matches.length > 1 || row.status === 'conflicting' || age < 0) state = 'conflicting';
  else if (row.status === 'unavailable' || (row.url && !url)) state = 'unavailable';
  else if (!complete || !url || age === null || row.status !== 'available') state = 'incomplete';
  else if (age > reviewDays) state = 'outdated';

  return {
    id, state, url,
    title: hasText(row.title) ? row.title : 'Missing source for ' + id,
    issuer: hasText(row.issuer) ? row.issuer : 'Issuer unknown',
    geography: hasText(row.geography) ? row.geography : 'Area unknown',
    version: hasText(row.version) ? row.version : 'Version unknown',
    checked: isIsoDay(row.checked) ? row.checked : 'Unknown',
    guidance: state === 'current' ? row.guidance : '',
  };
}

export function guidanceFor(owner, rows, today) {
  if (!hasChoice(roadOwners, owner)) return null;
  const records = roadOwners[owner].sources.map((id) => citation(rows, id, today));
  const uncertain = owner === 'unknown' || owner === 'conflict';
  const blocked = records.some((source) => source.state !== 'current');
  let warning = '';
  if (owner === 'conflict') warning = 'Ownership conflicts. Ask both offices for the current transfer or maintenance order before choosing a complaint channel.';
  if (owner === 'unknown') warning = 'No confirmed route for this road. Check the public work board, contract or handover record and ask the issuing office to identify the maintainer.';
  if (blocked) warning += ' Source check needed. Confirm the responsible office and current procedure independently before acting.';
  return { records, warning: warning.trim(), verifyFirst: uncertain || blocked, blocked };
}

export const observations = {
  surface: 'Potholes, cracking or loose surface',
  edge: 'Broken shoulder or uneven road edge',
  drainage: 'Standing water or blocked drainage',
  repeat: 'Damage returning after a repair',
  other: 'Another visible condition or a quality query',
};

export const records = {
  building: 'Work is still in progress',
  dates: 'The record gives both start and end dates',
  missing: 'No clause or dates available',
  mismatch: 'The dates, stretch or records disagree',
  transferred: 'A handover or maintenance transfer is recorded',
};

export const stages = {
  new: {
    label: 'Preparing a first request',
    action: 'Ask for a site inspection, the applicable quality checks and a written response. Keep the acknowledgement from the official channel.',
  },
  pending: {
    label: 'Acknowledged or awaiting a response',
    action: 'An acknowledgement records receipt only. Check the reference with the same office. If its published response window has passed, ask about a reminder or review.',
  },
  inspected: {
    label: 'Inspection reported',
    action: 'Ask for the dated inspection note, test results if available, the affected stretch and any corrective work order. An inspection alone does not confirm repair.',
  },
  repair: {
    label: 'Repair promised or underway',
    action: 'Request the recorded scope, target date and follow-up inspection. Keep the response and compare it with the eventual work record.',
  },
  closed: {
    label: 'Closed but the problem remains',
    action: 'Keep the closure notice. Describe what is still visible with a fresh date and ask for reinspection. Use the review option published for the original channel.',
  },
  resolved: {
    label: 'Repair observed after closure',
    action: 'Keep the final response and your dated observation separately. If damage returns, reference the earlier repair and ask for another inspection.',
  },
};

export const checklist = [
  'Road name, direction and two public landmarks or kilometre markers',
  'Work board or tender reference and the maintaining office',
  'Dated description and any safely obtained, redacted photos',
  'Completion or handover record, contract clause and amendments if available',
  'Earlier acknowledgement, inspection report or closure response if applicable',
];

export function validateStep(step, answers, today) {
  const { owner, observation, observed, record, start, end, stage } = answers;
  if (step === 0 && !hasChoice(roadOwners, owner)) return 'Choose a road authority or select the unknown option.';
  if (step === 1) {
    if (!hasChoice(observations, observation)) return 'Choose what you observed.';
    if (observed && (!isIsoDay(observed) || daysBetween(observed, today) < 0)) return 'Use a real observation date on or before today.';
    if (!hasChoice(records, record)) return 'Choose what the work record shows, including if it is missing.';
    if (record === 'dates') {
      if (![start, end].every(isIsoDay)) return 'Enter both published dates or select the missing record option.';
      if (daysBetween(start, end) < 0) return 'The end precedes the start. Check the dates or select the conflicting records option.';
    }
  }
  if (step === 2 && !hasChoice(stages, stage)) return 'Choose the latest stage of your request.';
  return '';
}

export function periodAdvice({ record, observed, start, end }) {
  switch (record) {
    case 'building': return 'Ask the supervising engineer for a quality check during construction and the work specification. Do not assume the defect period has started.';
    case 'missing': return 'Ask for the work order, completion record, applicable defect clause and any extensions. A resurfacing date alone cannot establish a deadline.';
    case 'mismatch': return 'Keep both versions and request written confirmation of the applicable segment, dates and amendments. The period is unresolved.';
    case 'transferred': return 'Check the handover date, receiving agency and any retained obligations. Confirm who handles maintenance now.';
    case 'dates': {
      if (![start, end].every(isIsoDay) || daysBetween(start, end) < 0) return 'Check the published period before comparing dates.';
      if (!isIsoDay(observed)) return 'No observation date to compare. Check the applicable dates and scope with the issuing office.';
      if (observed === start || observed === end) return 'The observation falls on a boundary date. Ask how the contract treats that date.';
      if (observed < start) return 'The observation predates the stated period. Ask for the work and inspection records that applied then.';
      if (observed > end) return 'The observation follows the stated period. Confirm any extension and the current maintenance office. You can still report the condition.';
      return 'The observation falls between the dates you entered. Ask whether the defect clause covers this work and what inspection is needed.';
    }
    default: return '';
  }
}
