export const OFFICE_VISIT_STORAGE_KEY = 'civic-help-setu.office-visit-checklists.v1';

export const DEMO_OFFICES = Object.freeze([
  {
    id: 'demo-district-office',
    name: 'Sample District Citizen Service Office',
    locality: 'Illustrative district centre',
    services: [
      { id: 'certificate-counter', name: 'Certificate application counter', tokenRequired: 'unknown', appointmentRequired: 'unknown', instructions: 'Confirm the service window and current token process with the office before travelling.', documents: ['Identity proof, if required by the authority', 'Relevant application form', 'Supporting records listed on the official service page'] },
      { id: 'records-counter', name: 'Public records counter', tokenRequired: 'unknown', appointmentRequired: 'unknown', instructions: 'Ask whether the record request needs a separate appointment or fee receipt.', documents: ['Record description', 'Applicant contact details required by the authority'] },
    ],
    hours: 'Not verified',
    lunchClosure: 'Not verified',
    holidayNotice: 'No current official notice linked',
    address: 'Not published in this demonstration',
    appointmentUrl: '',
    accessibility: { stepFree: 'unknown', accessibleToilet: 'unknown', seating: 'unknown', helpDesk: 'unknown' },
    queueFeed: { kind: 'none', status: 'not-connected', updatedAt: null, sourceUrl: '' },
    source: { label: 'Demonstration placeholder — not an authority source', url: '', verifiedAt: null, type: 'demo' },
    disclaimer: 'Fictional example only. Not a real government office or verified service listing.',
  },
]);

export function normalizeOfficeSearch(value) {
  return String(value || '').trim().toLocaleLowerCase();
}

export function filterOffices(offices, query = '') {
  const normalized = normalizeOfficeSearch(query);
  if (!normalized) return offices;
  return offices.filter((office) => [
    office.name,
    office.locality,
    ...(office.services || []).map((service) => service.name),
  ].some((value) => normalizeOfficeSearch(value).includes(normalized)));
}

export function getQueueDisplay(queueFeed, now = Date.now()) {
  if (!queueFeed || queueFeed.kind !== 'authority-live' || queueFeed.status !== 'connected') {
    return { kind: 'unavailable', label: 'No live queue feed', detail: 'Waiting time and current token position are not available. No estimate is shown.' };
  }
  const updatedAt = Date.parse(queueFeed.updatedAt || '');
  if (!Number.isFinite(updatedAt) || now - updatedAt > 5 * 60 * 1000 || updatedAt > now + 60 * 1000) {
    return { kind: 'stale', label: 'Queue feed is stale', detail: 'The last update is not recent enough to display a current waiting time.' };
  }
  return { kind: 'live', label: 'Authority feed connected', detail: 'Use the authority display as the source of truth. This board does not reserve a token.' };
}

export function getSourceFreshness(source, now = Date.now()) {
  if (!source?.url || !source?.verifiedAt) return { kind: 'unverified', label: 'Not verified', detail: 'No attributable official source and verification date are available.' };
  const verifiedAt = Date.parse(source.verifiedAt);
  if (!Number.isFinite(verifiedAt) || verifiedAt > now + 60 * 1000) return { kind: 'invalid', label: 'Verification date unavailable', detail: 'Check the source record before relying on this information.' };
  const ageDays = Math.floor((now - verifiedAt) / 86400000);
  return ageDays > 90
    ? { kind: 'stale', label: 'Verification is older than 90 days', detail: 'Reconfirm the details with the issuing office.' }
    : { kind: 'verified', label: 'Source verification date available', detail: `Last checked ${new Date(verifiedAt).toLocaleDateString()}.` };
}

export function createVisitChecklist(officeId, serviceId, tasks = [], id = `visit-${Date.now()}`) {
  if (!officeId || !serviceId) return { ok: false, error: 'Choose an office and service before creating a checklist.' };
  const normalizedTasks = tasks
    .filter((task) => task && typeof task.label === 'string' && task.label.trim())
    .slice(0, 30)
    .map((task, index) => ({ id: task.id || `task-${index + 1}`, label: task.label.trim().slice(0, 160), done: Boolean(task.done) }));
  return { ok: true, checklist: { id, officeId, serviceId, tasks: normalizedTasks, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } };
}

export function toggleVisitTask(checklist, taskId, done) {
  if (!checklist || !Array.isArray(checklist.tasks)) return checklist;
  return { ...checklist, tasks: checklist.tasks.map((task) => task.id === taskId ? { ...task, done: Boolean(done) } : task), updatedAt: new Date().toISOString() };
}

export function readVisitChecklists(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(OFFICE_VISIT_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item && typeof item.id === 'string' && Array.isArray(item.tasks)) : [];
  } catch {
    return [];
  }
}

export function saveVisitChecklists(checklists, storage = globalThis.localStorage) {
  try {
    storage?.setItem(OFFICE_VISIT_STORAGE_KEY, JSON.stringify(checklists));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Print or copy the checklist before leaving this page.' };
  }
}

export function buildPrintableChecklist(office, service, tasks) {
  const heading = [office?.name, service?.name].filter(Boolean).join(' — ');
  return [heading, '', ...tasks.map((task) => `${task.done ? '[x]' : '[ ]'} ${task.label}`), '', 'Confirm office hours, token and appointment requirements with the authority before travelling.', 'This checklist does not reserve a token or appointment.'].join('\n');
}
