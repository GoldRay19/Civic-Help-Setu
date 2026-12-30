/** Quality review prompts for the legal services clinic workflow. */
export const QUALITY_CHECKS = Object.freeze([
  { id: 'official-source', label: 'Official source identified', detail: 'Prefer the issuing authority website or published government order.' },
  { id: 'jurisdiction', label: 'Jurisdiction confirmed', detail: 'Confirm State/UT, district and the authority responsible for the service.' },
  { id: 'publication-date', label: 'Publication date recorded', detail: 'Record the date and version of the source used.' },
  { id: 'last-checked', label: 'Last checked date recorded', detail: 'A reachable page is not automatically current.' },
  { id: 'public-contact', label: 'Public contact verified', detail: 'Use a role-based public contact rather than private staff details.' },
  { id: 'accessible-format', label: 'Accessible format considered', detail: 'Offer screen-reader-friendly, large-print or other accessible information.' },
  { id: 'language', label: 'Language assistance considered', detail: 'Identify published translation or interpretation support.' },
  { id: 'privacy', label: 'Personal data minimised', detail: 'Avoid unnecessary identity, health, financial or family information.' },
  { id: 'redaction', label: 'Supporting documents redacted', detail: 'Remove unrelated identifiers before sharing evidence.' },
  { id: 'scope', label: 'Request scope is clear', detail: 'Ask for public process information and avoid overbroad requests.' },
  { id: 'acknowledgement', label: 'Acknowledgement process identified', detail: 'Retain the reference number privately.' },
  { id: 'follow-up', label: 'Follow-up plan recorded', detail: 'Use the published timeline and escalation route.' },
]);
export function scoreQualityChecks(answers = {}) {
  const completed = QUALITY_CHECKS.filter((item) => answers[item.id] === true);
  return {
    total: QUALITY_CHECKS.length,
    completed: completed.length,
    percentage: Math.round(completed.length / QUALITY_CHECKS.length * 100),
    outstanding: QUALITY_CHECKS.filter((item) => answers[item.id] !== true),
  };
}
export function buildQualitySummary(answers = {}) {
  const score = scoreQualityChecks(answers);
  return [
    'Quality review: ' + score.completed + ' of ' + score.total + ' checks completed.',
    '',
    'Outstanding items:',
    ...(score.outstanding.length ? score.outstanding.map((item) => '- ' + item.label + ': ' + item.detail) : ['- None recorded']),
    '',
    'This is a completeness checklist only; it does not confirm legal entitlement, clinic availability or an authority outcome.',
  ].join('\n');
}
export function sanitisePublicReference(value) {
  return String(value || '').replace(/[<>]/g, '').trim().slice(0, 160);
}
