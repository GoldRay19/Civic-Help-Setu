export const EMPTY_CASE = { label: '', authority: '', jurisdiction: '', portal: '', referenceHint: '', filedOn: '', status: 'Not checked', lastChecked: '', nextReminder: '', notes: '' };
export const STATUSES = ['Not checked', 'Submitted', 'Under review', 'Clarification requested', 'Hearing / visit scheduled', 'Disposed', 'Closed', 'Unable to access portal'];

export function validateCase(item) {
  const errors = [];
  if (!item.label.trim()) errors.push('Add a short label so you can recognise this grievance.');
  if (!item.authority.trim()) errors.push('Enter the authority or department handling the grievance.');
  if (!item.jurisdiction.trim()) errors.push('Enter the state, district or local jurisdiction.');
  if (item.portal) {
    try { if (new URL(item.portal).protocol !== 'https:') errors.push('Use an HTTPS official portal URL.'); }
    catch { errors.push('Enter a valid portal URL or leave it blank.'); }
  }
  for (const field of ['filedOn', 'lastChecked', 'nextReminder']) {
    if (item[field] && Number.isNaN(Date.parse(item[field]))) errors.push(`Enter a valid ${field} date.`);
  }
  return { valid: errors.length === 0, errors };
}

export function reminderState(item, today = new Date().toISOString().slice(0, 10)) {
  if (!item.nextReminder) return 'No reminder set';
  if (item.status === 'Disposed' || item.status === 'Closed') return 'No follow-up expected';
  if (item.nextReminder < today) return 'Follow-up date passed';
  if (item.nextReminder === today) return 'Follow-up today';
  return 'Upcoming follow-up';
}

export function buildDashboardExport(cases) {
  return [
    'PUBLIC GRIEVANCE STATUS — PRIVATE TRACKING EXPORT',
    'Statuses are manually recorded by the user; this file is not a live government status result.',
    '',
    ...cases.flatMap((item, index) => [
      `${index + 1}. ${item.label}`,
      `Authority: ${item.authority} | Jurisdiction: ${item.jurisdiction}`,
      `Reference hint: ${item.referenceHint || 'Not recorded'}`,
      `Filed: ${item.filedOn || 'Not recorded'} | Status: ${item.status}`,
      `Last checked: ${item.lastChecked || 'Not recorded'} | Next reminder: ${item.nextReminder || 'Not set'}`,
      `Official portal: ${item.portal || 'Not recorded'}`,
      `Notes: ${item.notes || 'None'}`,
      '',
    ]),
    'Do not store passwords, OTPs, Aadhaar numbers, payment credentials or full sensitive case identifiers here.',
  ].join('\n');
}
