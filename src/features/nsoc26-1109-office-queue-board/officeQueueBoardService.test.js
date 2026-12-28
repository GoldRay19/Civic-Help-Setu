import { describe, expect, it } from 'vitest';
import {
  DEMO_OFFICES,
  OFFICE_ACCESSIBILITY_FIELDS,
  OFFICE_VISIT_STORAGE_KEY,
  buildPrintableChecklist,
  createVisitChecklist,
  filterOffices,
  getOfficeVisitorStatus,
  getQueueDisplay,
  getSourceFreshness,
  readVisitChecklists,
  saveVisitChecklists,
  toggleVisitTask,
  validateOfficeRecord,
} from './officeQueueBoardService';

const office = {
  id: 'office-a',
  name: 'District Office',
  locality: 'Ward 2',
  district: 'Central district',
  source: {
    type: 'official',
    url: 'https://district.example.gov.in/office',
    verifiedAt: '2026-12-20T10:00:00.000Z',
  },
  services: [
    {
      id: 'birth',
      name: 'Birth certificate counter',
      appointmentRequired: 'unknown',
      tokenRequired: 'unknown',
      instructions: 'Confirm requirements with the office.',
      documents: ['Official application form'],
    },
  ],
  hours: 'Not verified',
  lunchClosure: 'Not verified',
  holidayNotice: 'No current official notice linked',
  accessibility: { stepFree: 'yes', accessibleToilet: 'unknown' },
  queueFeed: { kind: 'none', status: 'not-connected' },
};

function createStorage() {
  const values = new Map();
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

describe('office information search and provenance', () => {
  it('filters by office, locality and counter-specific service', () => {
    expect(filterOffices([office], 'birth')).toHaveLength(1);
    expect(filterOffices([office], 'unknown service')).toHaveLength(0);
    expect(filterOffices([office], '', { district: 'central' })).toHaveLength(1);
    expect(filterOffices([office], '', { serviceId: 'birth' })).toHaveLength(1);
    expect(filterOffices([office], '', { serviceId: 'missing' })).toHaveLength(0);
  });

  it('validates official office source and live feed provenance', () => {
    expect(validateOfficeRecord(office).ok).toBe(true);
    expect(validateOfficeRecord({ ...office, source: { type: 'official', url: 'http://bad.example', verifiedAt: '2026-12-20' } }).ok).toBe(false);
    expect(validateOfficeRecord({ ...office, queueFeed: { kind: 'authority-live', sourceUrl: '' } }).ok).toBe(false);
  });

  it('reports source freshness and missing verification dates', () => {
    expect(getSourceFreshness({ url: '', verifiedAt: null }).kind).toBe('unverified');
    expect(getSourceFreshness(office.source, Date.parse('2026-12-28T10:00:00Z')).kind).toBe('verified');
    expect(getSourceFreshness({ ...office.source, verifiedAt: '2026-01-01' }, Date.parse('2026-12-28')).kind).toBe('stale');
  });

  it('normalizes visitor hours, appointment links and accessibility states', () => {
    const status = getOfficeVisitorStatus({
      ...office,
      appointmentUrl: 'https://appointments.example.gov.in',
      accessibility: { stepFree: 'yes', seating: 'no' },
    });
    expect(status.appointmentUrl).toContain('https://');
    expect(status.accessibility.stepFree).toBe('yes');
    expect(status.accessibility.seating).toBe('no');
    expect(status.accessibility.hearingSupport).toBe('unknown');
    expect(OFFICE_ACCESSIBILITY_FIELDS).toContain('accessibleParking');
  });
});

describe('live queue feed safety', () => {
  it('never invents a wait time or token position when no feed is connected', () => {
    const result = getQueueDisplay({ kind: 'none', status: 'not-connected' });
    expect(result.kind).toBe('unavailable');
    expect(result.waitingMinutes).toBeNull();
    expect(result.tokenPosition).toBeNull();
    expect(result.detail).toContain('No estimate is shown');
  });

  it('displays numeric values only from a fresh official feed', () => {
    const now = Date.parse('2026-12-28T10:00:00Z');
    const result = getQueueDisplay({
      kind: 'authority-live',
      status: 'connected',
      sourceUrl: 'https://district.example.gov.in/live-queue',
      updatedAt: new Date(now - 60000).toISOString(),
      waitingMinutes: 18,
      tokenPosition: 12,
    }, now);
    expect(result.kind).toBe('live');
    expect(result.waitingMinutes).toBe(18);
    expect(result.tokenPosition).toBe(12);
  });

  it('does not convert missing feed values into zero', () => {
    const now = Date.parse('2026-12-28T10:00:00Z');
    const result = getQueueDisplay({
      kind: 'authority-live',
      status: 'connected',
      sourceUrl: 'https://district.example.gov.in/live-queue',
      updatedAt: new Date(now - 60000).toISOString(),
    }, now);
    expect(result.kind).toBe('live');
    expect(result.waitingMinutes).toBeNull();
    expect(result.tokenPosition).toBeNull();
    expect(result.detail).toContain('did not provide a numeric wait');
  });

  it('suppresses stale, future and unverified live queue feeds', () => {
    const now = Date.parse('2026-12-28T10:00:00Z');
    const feed = {
      kind: 'authority-live',
      status: 'connected',
      sourceUrl: 'https://district.example.gov.in/live-queue',
      updatedAt: new Date(now - 10 * 60000).toISOString(),
      waitingMinutes: 20,
    };
    expect(getQueueDisplay(feed, now).kind).toBe('stale');
    expect(getQueueDisplay({ ...feed, sourceUrl: 'http://unverified.example', updatedAt: new Date(now).toISOString() }, now).kind).toBe('stale');
    expect(getQueueDisplay({ ...feed, updatedAt: new Date(now + 5 * 60000).toISOString() }, now).kind).toBe('stale');
  });
});

describe('offline visit checklist', () => {
  it('creates and toggles a bounded visit checklist', () => {
    const result = createVisitChecklist('office-a', 'birth', [{ id: 'hours', label: 'Confirm office hours' }], 'visit-1');
    expect(result.ok).toBe(true);
    const updated = toggleVisitTask(result.checklist, 'hours', true);
    expect(updated.tasks[0].done).toBe(true);
    expect(createVisitChecklist('', 'birth').ok).toBe(false);
  });

  it('builds a printable checklist without implying a reservation', () => {
    const text = buildPrintableChecklist(office, office.services[0], [{ label: 'Confirm token process', done: false }]);
    expect(text).toContain('District Office');
    expect(text).toContain('[ ] Confirm token process');
    expect(text).toContain('does not reserve a token');
  });

  it('persists only browser-local checklists and handles corrupt storage', () => {
    const storage = createStorage();
    const checklist = createVisitChecklist('office-a', 'birth', [{ label: 'Confirm requirements' }], 'visit-2').checklist;
    expect(saveVisitChecklists([checklist], storage).ok).toBe(true);
    expect(readVisitChecklists(storage)).toHaveLength(1);
    expect(storage.values.has(OFFICE_VISIT_STORAGE_KEY)).toBe(true);
    storage.values.set(OFFICE_VISIT_STORAGE_KEY, 'invalid-json');
    expect(readVisitChecklists(storage)).toEqual([]);
  });

  it('keeps the only bundled office explicitly fictional and unverified', () => {
    expect(DEMO_OFFICES).toHaveLength(1);
    expect(DEMO_OFFICES[0].source.type).toBe('demo');
    expect(DEMO_OFFICES[0].queueFeed.status).toBe('not-connected');
    expect(DEMO_OFFICES[0].disclaimer).toContain('Fictional example');
  });
});
