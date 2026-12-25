import {
  EMPLOYMENT_PATHWAY_SUMMARIES,
  MATERNITY_CHECKLISTS,
  MATERNITY_JOURNEY_VERIFIED_AT,
  MATERNITY_SOURCES
} from '../data/maternityBenefitJourneyData';

const sourceById = new Map(MATERNITY_SOURCES.map((source) => [source.id, source]));

export function getSourceFreshness(source, today = new Date().toISOString().slice(0, 10)) {
  if (!source || source.status === 'historical-unconfirmed') return 'needs-review';
  if (!source.lastVerifiedAt || !/^\d{4}-\d{2}-\d{2}$/.test(source.lastVerifiedAt)) return 'unknown';
  const checked = Date.parse(`${source.lastVerifiedAt}T00:00:00Z`);
  const current = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(checked) || !Number.isFinite(current) || checked > current) return 'unknown';
  const ageDays = Math.floor((current - checked) / 86400000);
  return ageDays > source.reviewIntervalDays ? 'stale' : 'reviewed';
}

export function getMaternityJourney({ employmentCategory, stateOrUt }) {
  const pathway = EMPLOYMENT_PATHWAY_SUMMARIES[employmentCategory] || EMPLOYMENT_PATHWAY_SUMMARIES.unsure;
  const stateName = String(stateOrUt || '').trim();
  const stateSpecific = stateName === 'Telangana' || stateName === 'Odisha';
  const stateContext = !stateName
    ? {
        status: 'not-selected',
        message: 'Choose a State or Union Territory to see a scoped reminder. No State-specific eligibility or benefit is inferred.'
      }
    : stateSpecific
      ? {
          status: 'confirmation-required',
          message: `The WCD PMMVY page describes separate State scheme arrangements for ${stateName}. Its page does not provide a clear current effective date here, so confirm the active route with the State department before acting.`
        }
      : {
          status: 'check-local-implementation',
          message: `State or Union Territory instructions for ${stateName} may add or vary the process. Confirm the current implementing office and requirements; this guide has no verified State-specific benefit record for this selection.`
        };

  const sourceIds = [...new Set([...pathway.sourceIds, 'pmmvy', 'jsy'])];
  if (stateName === 'Telangana') sourceIds.push('telangana-kcr-kit-legacy');

  return {
    employment: {
      ...pathway,
      checklist: MATERNITY_CHECKLISTS[pathway.checklist]
    },
    stateContext,
    sources: sourceIds.map((id) => sourceById.get(id)).filter(Boolean),
    verifiedAt: MATERNITY_JOURNEY_VERIFIED_AT
  };
}

export function validateJourneyDates(dates) {
  const errors = {};
  Object.entries(dates || {}).forEach(([field, value]) => {
    if (!value) return;
    const date = new Date(`${value}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      errors[field] = 'Enter a valid calendar date.';
    }
  });
  return errors;
}

export function buildEmployerCommunicationTemplate({ topic = '', preferredContact = '' } = {}) {
  const topicLine = topic.trim() ? `Topic: ${topic.trim()}` : 'Topic: maternity-related workplace process';
  const contactLine = preferredContact.trim()
    ? `Please reply using this channel: ${preferredContact.trim()}.`
    : 'Please let me know the appropriate contact or process for follow-up.';
  return [
    'Subject: Request for information about workplace process',
    '',
    'Hello,',
    '',
    'I am writing to ask which current workplace policy, service rule, or official process applies to the following matter.',
    topicLine,
    '',
    'Please share the current procedure, the office responsible, the documents required by that process, and any review or grievance route. I would appreciate an acknowledgement of this request.',
    contactLine,
    '',
    'Thank you.'
  ].join('\n');
}

export function buildMaternityJourneyExport({ employmentCategory, stateOrUt, dates, notes, timeline, checklist }) {
  const journey = getMaternityJourney({ employmentCategory, stateOrUt });
  const category = EMPLOYMENT_PATHWAY_SUMMARIES[employmentCategory]?.heading || 'Employment category not selected';
  const lines = [
    'Maternity benefits and workplace return-to-work preparation summary',
    `Prepared: ${new Date().toISOString().slice(0, 10)}`,
    `Employment pathway selected: ${category}`,
    `State or Union Territory selected: ${stateOrUt || 'Not selected'}`,
    '',
    'Guidance status: informational only. No eligibility, entitlement, application status, or outcome is determined.',
    `State context: ${journey.stateContext.message}`,
    '',
    'USER-ENTERED DATES',
    ...Object.entries(dates || {}).map(([label, value]) => `${label}: ${value || 'Not entered'}`),
    '',
    'CHECKLIST',
    ...journey.employment.checklist.map((item, index) => `${checklist?.[index] ? '[x]' : '[ ]'} ${item}`),
    '',
    'USER-ENTERED FOLLOW-UP LOG',
    ...(timeline || []).map((entry) => `${entry.date} — ${entry.text}`),
    '',
    'PRIVATE NOTES',
    notes?.trim() || 'None',
    '',
    `OFFICIAL SOURCES (reviewed ${MATERNITY_JOURNEY_VERIFIED_AT}; check the linked source for changes)`,
    ...journey.sources.map((source) => `- ${source.title} | ${source.authority} | jurisdiction: ${source.jurisdiction} | published/effective: ${source.publishedDate || 'not stated'} / ${source.effectiveDate || 'not stated'} | source page updated: ${source.sourceUpdatedAt || 'not stated'} | last verified: ${source.lastVerifiedAt} | ${source.url}`),
    '',
    'This document is a private preparation aid, not an application, legal opinion, eligibility decision, or confirmation that an authority has received anything.',
    'Do not add pregnancy or medical details, Aadhaar/PAN numbers, bank information, account credentials, OTPs, identity-document copies, or sensitive reference numbers.'
  ];
  return lines.join('\n');
}

export function getMaternitySourceById(id) {
  return sourceById.get(id) || null;
}
