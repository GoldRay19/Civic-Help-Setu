/**
 * Office information and visit checklist rules.
 * Static guidance and live authority queue feeds are deliberately separate.
 */

export const OFFICE_VISIT_STORAGE_KEY = 'civic-help-setu.office-visit-checklists.v1';
export const OFFICE_SOURCE_MAX_AGE_DAYS = 90;
export const LIVE_QUEUE_MAX_AGE_MS = 5 * 60 * 1000;
export const OFFICE_ACCESSIBILITY_FIELDS = Object.freeze([
  'stepFree',
  'accessibleToilet',
  'seating',
  'helpDesk',
  'accessibleParking',
  'hearingSupport',
]);

export const DEMO_OFFICES = Object.freeze([
  {
    id: 'demo-district-office',
    name: 'Sample District Citizen Service Office',
    locality: 'Illustrative district centre',
    district: 'Demonstration district',
    address: 'Not published in this demonstration',
    services: [
      {
        id: 'certificate-counter',
        name: 'Certificate application counter',
        tokenRequired: 'unknown',
        appointmentRequired: 'unknown',
        instructions: 'Confirm the service window and current token process with the office before travelling.',
        documents: [
          'Identity proof, if required by the authority',
          'Relevant application form',
          'Supporting records listed on the official service page',
        ],
        appointmentUrl: '',
      },
      {
        id: 'records-counter',
        name: 'Public records counter',
        tokenRequired: 'unknown',
        appointmentRequired: 'unknown',
        instructions: 'Ask whether the record request needs a separate appointment or fee receipt.',
        documents: [
          'Record description',
          'Any supporting record specified by the responsible authority',
        ],
        appointmentUrl: '',
      },
    ],
    hours: 'Not verified',
    lunchClosure: 'Not verified',
    holidayNotice: 'No current official notice linked',
    accessibility: {
      stepFree: 'unknown',
      accessibleToilet: 'unknown',
      seating: 'unknown',
      helpDesk: 'unknown',
      accessibleParking: 'unknown',
      hearingSupport: 'unknown',
    },
    queueFeed: {
      kind: 'none',
      status: 'not-connected',
      updatedAt: null,
      sourceUrl: '',
    },
    source: {
      label: 'Demonstration placeholder — not an authority source',
      url: '',
      verifiedAt: null,
      type: 'demo',
    },
    disclaimer: 'Fictional example only. Not a real government office or verified service listing.',
  },
]);

export function normalizeOfficeSearch(value) {
  return String(value || '').trim().toLocaleLowerCase();
}

export function validateOfficeRecord(office = {}) {
  const errors = [];
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(String(office.id || ''))) errors.push('Office ID must be a non-identifying code.');
  if (String(office.name || '').trim().length < 2) errors.push('Office name is required.');
  if (!String(office.locality || '').trim()) errors.push('Office locality is required.');
  if (office.source?.type === 'official') {
    if (!/^https:\/\//i.test(String(office.source.url || ''))) errors.push('Official office records require an HTTPS source URL.');
    if (!office.source.verifiedAt || !Number.isFinite(Date.parse(office.source.verifiedAt))) errors.push('Official office records require a valid verification date.');
  }
  if (office.queueFeed?.kind === 'authority-live') {
    if (!/^https:\/\//i.test(String(office.queueFeed.sourceUrl || ''))) errors.push('Live queue feeds require an official HTTPS source URL.');
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: office };
}

export function filterOffices(offices = [], query = '', filters = {}) {
  const normalized = normalizeOfficeSearch(query);
  const district = normalizeOfficeSearch(filters.district);
  const serviceId = String(filters.serviceId || '');
  return offices.filter((office) => {
    const serviceNames = (office.services || []).map((service) => service.name);
    const searchable = [
      office.name,
      office.locality,
      office.district,
      ...(office.services || []).map((service) => service.name),
    ].map(normalizeOfficeSearch);
    if (normalized && !searchable.some((value) => value.includes(normalized))) return false;
    if (district && !normalizeOfficeSearch(office.district).includes(district)) return false;
    if (serviceId && !(office.services || []).some((service) => service.id === serviceId)) return false;
    return serviceNames.length > 0 || !serviceId;
  });
}

export function getQueueDisplay(queueFeed, now = Date.now()) {
  if (!queueFeed || queueFeed.kind !== 'authority-live' || queueFeed.status !== 'connected') {
    return {
      kind: 'unavailable',
      label: 'No live queue feed',
      detail: 'Waiting time and current token position are not available. No estimate is shown.',
      waitingMinutes: null,
      tokenPosition: null,
    };
  }

  const updatedAt = Date.parse(queueFeed.updatedAt || '');
  const sourceIsOfficial = /^https:\/\//i.test(String(queueFeed.sourceUrl || ''));
  if (!sourceIsOfficial || !Number.isFinite(updatedAt) || now - updatedAt > LIVE_QUEUE_MAX_AGE_MS || updatedAt > now + 60 * 1000) {
    return {
      kind: 'stale',
      label: 'Queue feed is stale or unverified',
      detail: 'The last update is not recent enough or lacks an official source. No numeric waiting time is shown.',
      waitingMinutes: null,
      tokenPosition: null,
    };
  }

  const waitingMinutes = queueFeed.waitingMinutes == null || queueFeed.waitingMinutes === '' ? NaN : Number(queueFeed.waitingMinutes);
  const tokenPosition = queueFeed.tokenPosition == null || queueFeed.tokenPosition === '' ? NaN : Number(queueFeed.tokenPosition);
  const validWaiting = Number.isFinite(waitingMinutes) && waitingMinutes >= 0 && waitingMinutes <= 24 * 60;
  const validToken = Number.isInteger(tokenPosition) && tokenPosition >= 0 && tokenPosition <= 100000;
  return {
    kind: 'live',
    label: 'Fresh authority feed',
    detail: validWaiting || validToken
      ? 'Values are from the linked authority feed. The board does not reserve a token.'
      : 'Authority feed is connected, but it did not provide a numeric wait or token position.',
    waitingMinutes: validWaiting ? waitingMinutes : null,
    tokenPosition: validToken ? tokenPosition : null,
    updatedAt,
    sourceUrl: queueFeed.sourceUrl,
  };
}

export function getSourceFreshness(source, now = Date.now()) {
  if (!source?.url || !source?.verifiedAt || !/^https:\/\//i.test(String(source.url))) {
    return {
      kind: 'unverified',
      label: 'Not verified',
      detail: 'No attributable official source and verification date are available.',
    };
  }
  const verifiedAt = Date.parse(source.verifiedAt);
  if (!Number.isFinite(verifiedAt) || verifiedAt > now + 60 * 1000) {
    return {
      kind: 'invalid',
      label: 'Verification date unavailable',
      detail: 'Check the source record before relying on this information.',
    };
  }
  const ageDays = Math.floor((now - verifiedAt) / 86400000);
  return ageDays > OFFICE_SOURCE_MAX_AGE_DAYS
    ? {
      kind: 'stale',
      label: 'Verification is older than 90 days',
      detail: 'Reconfirm the details with the issuing office.',
    }
    : {
      kind: 'verified',
      label: 'Source verification date available',
      detail: 'Last checked ' + new Date(verifiedAt).toLocaleDateString() + '.',
    };
}

export function getOfficeVisitorStatus(office) {
  return {
    hours: office?.hours || 'Not verified',
    lunchClosure: office?.lunchClosure || 'Not verified',
    holidayNotice: office?.holidayNotice || 'No current official notice linked',
    appointmentUrl: /^https:\/\//i.test(String(office?.appointmentUrl || '')) ? office.appointmentUrl : '',
    accessibility: Object.fromEntries(
      OFFICE_ACCESSIBILITY_FIELDS.map((key) => [
        key,
        ['yes', 'no'].includes(office?.accessibility?.[key]) ? office.accessibility[key] : 'unknown',
      ]),
    ),
  };
}

export function createVisitChecklist(officeId, serviceId, tasks = [], id = 'visit-' + Date.now()) {
  if (!officeId || !serviceId) {
    return { ok: false, error: 'Choose an office and service before creating a checklist.' };
  }
  const normalizedTasks = tasks
    .filter((task) => task && typeof task.label === 'string' && task.label.trim())
    .slice(0, 30)
    .map((task, index) => ({
      id: String(task.id || 'task-' + (index + 1)).slice(0, 64),
      label: task.label.trim().slice(0, 160),
      done: Boolean(task.done),
    }));
  return {
    ok: true,
    checklist: {
      id: String(id).slice(0, 80),
      officeId: String(officeId).slice(0, 64),
      serviceId: String(serviceId).slice(0, 64),
      tasks: normalizedTasks,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function toggleVisitTask(checklist, taskId, done) {
  if (!checklist || !Array.isArray(checklist.tasks)) return checklist;
  return {
    ...checklist,
    tasks: checklist.tasks.map((task) => task.id === taskId ? { ...task, done: Boolean(done) } : task),
    updatedAt: new Date().toISOString(),
  };
}

export function readVisitChecklists(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(OFFICE_VISIT_STORAGE_KEY) || '[]');
    return Array.isArray(value)
      ? value.filter((item) => item && typeof item.id === 'string' && Array.isArray(item.tasks)).slice(0, 100)
      : [];
  } catch {
    return [];
  }
}

export function saveVisitChecklists(checklists, storage = globalThis.localStorage) {
  if (!Array.isArray(checklists) || checklists.length > 100) {
    return { ok: false, message: 'Checklist list exceeds the local safety limit.' };
  }
  try {
    storage?.setItem(OFFICE_VISIT_STORAGE_KEY, JSON.stringify(checklists));
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: 'Browser storage is unavailable. Print or copy the checklist before leaving this page.',
    };
  }
}

export function buildPrintableChecklist(office, service, tasks = []) {
  const heading = [office?.name, service?.name].filter(Boolean).join(' — ');
  return [
    heading,
    '',
    ...tasks.map((task) => (task.done ? '[x] ' : '[ ] ') + task.label),
    '',
    'Confirm office hours, lunch closure, holidays, token and appointment requirements with the authority before travelling.',
    'This checklist does not reserve a token or appointment.',
  ].join('\n');
}
