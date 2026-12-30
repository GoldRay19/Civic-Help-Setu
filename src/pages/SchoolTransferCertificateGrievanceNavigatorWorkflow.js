export const transferStages = ['Preparation', 'Request submitted', 'Acknowledgement received', 'Pending clarification', 'Certificate issued', 'Escalation required', 'Closed'];
export function filterTransferChecklist(items, query) {
  const term = String(query || '').trim().toLowerCase();
  return term ? items.filter((item) => (item.title + ' ' + item.detail).toLowerCase().includes(term)) : items;
}
export function transferProgress(completed, total) {
  return total > 0 ? Math.min(100, Math.max(0, Math.round(completed / total * 100))) : 0;
}
export function validateTransferRequest({ studentName, admissionReference, requestedOn }) {
  const errors = [];
  if (!String(studentName || '').trim()) errors.push('Enter the student name.');
  if (!String(admissionReference || '').trim()) errors.push('Add the admission reference privately.');
  if (!requestedOn || Number.isNaN(Date.parse(requestedOn))) errors.push('Enter a valid request date.');
  return { valid: errors.length === 0, errors };
}
export function explainTransferStage(stage) {
  const advice = {
    Preparation: 'Confirm the school office requirements before filing.',
    'Request submitted': 'Retain a dated copy of the request.',
    'Acknowledgement received': 'Use the receipt number when asking for an update.',
    'Pending clarification': 'Ask the school to identify the exact missing item in writing.',
    'Certificate issued': 'Check names and dates before leaving the office.',
    'Escalation required': 'Send the earlier acknowledgement to the competent authority.',
    Closed: 'Keep the final certificate and correspondence safely.',
  };
  return advice[stage] || advice.Preparation;
}
export function buildTransferFollowUp({ stage, reference, notes }) {
  return { stage: transferStages.includes(stage) ? stage : 'Preparation', reference: String(reference || '').trim(), notes: String(notes || '').trim(), updatedAt: new Date().toISOString() };
}
export function redactTransferIdentifiers(value) {
  return String(value || '').replace(/\b\d{10,}\b/g, '[private identifier removed]');
}
export function canEscalateTransfer({ daysWaiting, acknowledgement }) {
  return Boolean(acknowledgement && Number(daysWaiting) >= 7);
}
export function makeTransferTimeline() {
  return transferStages.map((stage, index) => ({ sequence: index + 1, stage, completed: false }));
}
export function transferDocumentChecklist() {
  return ['Written request copy', 'School identity or admission record', 'Acknowledgement receipt', 'Written clarification of any pending requirement'];
}
