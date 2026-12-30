export function filterServiceChecklist(items, query) {
  const term = String(query || '').trim().toLowerCase();
  if (!term) return items;
  return items.filter((item) => [item.title, item.detail].some((value) => String(value).toLowerCase().includes(term)));
}
export function calculateChecklistProgress(done, total) {
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
}
export function getServiceStageGuidance(stage) {
  const stages = {
    Preparation: 'Collect details and verify the responsible authority before filing.',
    'Request submitted': 'Retain a dated copy of the request and submission channel.',
    'Acknowledgement received': 'Use the acknowledgement reference for future contact.',
    'Under review': 'Record additional information requested and the response date.',
    'Response received': 'Check whether the response resolves the reported issue.',
    'Escalation required': 'Refer to the next designated authority with prior references.',
    Closed: 'Retain the final response and close-out date for your records.',
  };
  return stages[stage] || stages.Preparation;
}
export function sanitizePublicNotes(value) {
  return String(value || '').replace(/\b\d{10,}\b/g, '[private number removed]').trim();
}
export function makeFollowUpSnapshot({ stage, reference, notes, date }) {
  return { stage: stage || 'Preparation', reference: String(reference || '').trim(), notes: sanitizePublicNotes(notes), date: date || new Date().toISOString().slice(0, 10) };
}
export function getPendingChecklistItems(items, completedIds) {
  const completed = new Set(completedIds || []);
  return items.filter((item) => !completed.has(item.id));
}
export function isValidFollowUpDate(value) {
  return Boolean(value && !Number.isNaN(Date.parse(value)));
}
export function canResolveServiceRequest(stage, completed, total) {
  return stage === 'Closed' && total > 0 && completed === total;
}
export function createServiceActionPlan(items) {
  return items.map((item, index) => ({ order: index + 1, task: item.title, guidance: item.detail, completed: false }));
}
export function summarizeServiceProgress(items, completedIds) {
  const completed = new Set(completedIds || []);
  return { total: items.length, completed: items.filter((item) => completed.has(item.id)).length, pending: items.filter((item) => !completed.has(item.id)).length };
}
