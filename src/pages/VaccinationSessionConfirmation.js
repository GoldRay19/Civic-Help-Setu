export function buildVaccinationConfirmationQuestions() {
  return [
    'Is the session scheduled for the date shown on the official notice?',
    'Has the venue changed since the notice was published?',
    'Which beneficiary group is eligible for this session?',
    'Is prior registration required?',
    'Which records should the beneficiary bring?',
    'Can the facility confirm accessibility and opening hours?',
  ];
}
export function summarizeSessionCheck({ facility, date, source, checkedAt }) {
  return {
    facility: String(facility || '').trim(),
    date: date || null,
    source: String(source || '').trim(),
    checkedAt: checkedAt || null,
    liveAvailability: 'Not verified by this planner',
  };
}
export function shouldReconfirmSession(lastCheckedAt, hours = 24, now = new Date()) {
  const checked = new Date(lastCheckedAt);
  if (Number.isNaN(checked.getTime())) return true;
  return now.getTime() - checked.getTime() >= hours * 60 * 60 * 1000;
}
export function vaccinationRecordChecklist() {
  return [
    'Official facility source',
    'Session date and location',
    'Eligibility category',
    'Required records',
    'Reconfirmation before travel',
  ];
}
