export const complaintStages = ['Preparation', 'Facility contacted', 'Complaint submitted', 'Acknowledgement received', 'Under review', 'Response received', 'Escalation required', 'Closed'];
export function filterChecklist(items, query) {
 const term = String(query || '').trim().toLowerCase();
 if (!term) return items;
 return items.filter(({ title, detail }) => (title + ' ' + detail).toLowerCase().includes(term));
}
export function getCompletionPercent(completed, total) {
 if (!Number.isFinite(total) || total <= 0) return 0;
 return Math.max(0, Math.min(100, Math.round((completed / total) * 100)));
}
export function createComplaintTimeline() {
 return complaintStages.map((stage, index) => ({ id: index + 1, stage, completed: false, note: '' }));
}
export function validateMedicineEntry({ medicine, strength, visitDate }) {
 const errors = [];
 if (!String(medicine || '').trim()) errors.push('Enter the medicine name as written on the prescription.');
 if (!String(strength || '').trim()) errors.push('Check the prescribed strength before recording the complaint.');
 if (!visitDate) errors.push('Add the date of the facility visit.');
 return { valid: errors.length === 0, errors };
}
export function redactSensitiveText(value) {
 return String(value || '').replace(/\b\d{10,}\b/g, '[redacted]');
}
export function buildFollowUpEntry({ stage, reference, notes, date }) {
 return { stage: stage || complaintStages[0], reference: String(reference || '').trim(), notes: redactSensitiveText(notes), date: date || new Date().toISOString().slice(0, 10) };
}
export function canEscalate(stage, acknowledgement) {
 return Boolean(acknowledgement && ['Under review', 'Response received', 'Escalation required'].includes(stage));
}
export function summarizeChecklist(items, selected) {
 const done = new Set(selected || []);
 return { total: items.length, completed: items.filter((item) => done.has(item.id)).length, remaining: items.filter((item) => !done.has(item.id)).length };
}
