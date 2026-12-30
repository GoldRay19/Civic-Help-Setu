export const sessionVerificationStages = ['Not checked', 'Official source located', 'Facility contacted', 'Eligibility confirmed', 'Session reconfirmed', 'Visit completed'];
export function filterSessionChecklist(items, query) {
  const term = String(query || '').trim().toLowerCase();
  return term ? items.filter((item) => (item.title + ' ' + item.detail).toLowerCase().includes(term)) : items;
}
export function sessionProgress(completed, total) {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round(completed / total * 100)));
}
export function validateSessionDetails({ facility, sessionDate, source }) {
  const errors = [];
  if (!String(facility || '').trim()) errors.push('Confirm the facility name.');
  if (!sessionDate || Number.isNaN(Date.parse(sessionDate))) errors.push('Confirm a valid session date.');
  if (!String(source || '').trim()) errors.push('Record the official source used.');
  return { valid: errors.length === 0, errors };
}
export function explainSessionStage(stage) {
  const guidance = {
    'Not checked': 'Do not rely on forwarded messages or old posters.',
    'Official source located': 'Check the health department or facility notice.',
    'Facility contacted': 'Ask staff to confirm the venue and session date.',
    'Eligibility confirmed': 'Check the applicable age group and requirements.',
    'Session reconfirmed': 'Reconfirm before travelling in case of schedule changes.',
    'Visit completed': 'Follow the facility advice for records and next steps.',
  };
  return guidance[stage] || guidance['Not checked'];
}
export function createSessionVerification({ facility, date, source, checkedAt }) {
  return { facility: String(facility || '').trim(), date: date || '', source: String(source || '').trim(), checkedAt: checkedAt || new Date().toISOString(), liveAvailabilityConfirmed: false };
}
export function canMarkSessionVerified(record) {
  return Boolean(record && record.facility && record.date && record.source);
}
export function sessionChecklistSummary(items, selected) {
  const done = new Set(selected || []);
  return { total: items.length, complete: items.filter((item) => done.has(item.id)).length, pending: items.filter((item) => !done.has(item.id)).length };
}
export function isCurrentSessionDate(date, today = new Date()) {
  const parsed = new Date(date);
  return !Number.isNaN(parsed.getTime()) && parsed >= new Date(today.toDateString());
}
export function safeSessionSource(value) {
  return String(value || '').trim().replace(/[<>]/g, '');
}
