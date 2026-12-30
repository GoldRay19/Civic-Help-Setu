export const licenceVerificationStages = ['Facility identified', 'Licence source located', 'Validity checked', 'Contact details checked', 'Service scope confirmed', 'Review complete'];
export function filterBloodBankChecklist(items, query) {
  const term = String(query || '').trim().toLowerCase();
  return term ? items.filter((item) => (item.title + ' ' + item.detail).toLowerCase().includes(term)) : items;
}
export function licenceProgress(completed, total) {
  return total > 0 ? Math.max(0, Math.min(100, Math.round(completed / total * 100))) : 0;
}
export function validateLicenceRecord({ facility, address, authority, validityDate, source }) {
  const errors = [];
  if (!String(facility || '').trim()) errors.push('Add the facility name.');
  if (!String(address || '').trim()) errors.push('Add the facility address.');
  if (!String(authority || '').trim()) errors.push('Identify the issuing authority.');
  if (!validityDate || Number.isNaN(Date.parse(validityDate))) errors.push('Check the validity date.');
  if (!String(source || '').trim()) errors.push('Record the official source.');
  return { valid: errors.length === 0, errors };
}
export function explainLicenceStage(stage) {
  const advice = {
    'Facility identified': 'Confirm the exact facility and address before searching.',
    'Licence source located': 'Use the regulator or competent authority record.',
    'Validity checked': 'Compare the status and dates shown by the authority.',
    'Contact details checked': 'Verify contact information independently.',
    'Service scope confirmed': 'Ask the facility which services it currently provides.',
    'Review complete': 'Record the date and source of the verification.',
  };
  return advice[stage] || advice['Facility identified'];
}
export function createLicenceVerification({ facility, authority, source, checkedOn }) {
  return { facility: String(facility || '').trim(), authority: String(authority || '').trim(), source: String(source || '').trim(), checkedOn: checkedOn || new Date().toISOString().slice(0, 10), stockAvailabilityConfirmed: false };
}
export function canPublishLicenceSummary(record, reviewed) {
  return Boolean(reviewed && record && record.facility && record.source && record.checkedOn);
}
export function summarizeLicenceProgress(items, selected) {
  const done = new Set(selected || []);
  return { total: items.length, complete: items.filter((item) => done.has(item.id)).length, pending: items.filter((item) => !done.has(item.id)).length };
}
export function sanitizeFacilityText(value) {
  return String(value || '').trim().replace(/[<>]/g, '');
}
export function licenceStatusLabel(isValid, isExpired) {
  if (isExpired) return 'Validity date has passed; reconfirm with regulator';
  return isValid ? 'Authority record indicates valid status' : 'Status not verified';
}
