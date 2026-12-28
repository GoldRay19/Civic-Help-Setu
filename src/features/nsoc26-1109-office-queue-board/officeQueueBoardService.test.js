import { describe, expect, it } from 'vitest';
import { buildPrintableChecklist, createVisitChecklist, filterOffices, getQueueDisplay, getSourceFreshness, readVisitChecklists, saveVisitChecklists, toggleVisitTask } from './officeQueueBoardService';

const office = { id: 'office-a', name: 'District Office', locality: 'Ward 2', services: [{ id: 'birth', name: 'Birth certificate counter' }] };

describe('office queue and token information board', () => {
  it('searches offices, locality and counter services', () => {
    expect(filterOffices([office], 'birth')).toHaveLength(1);
    expect(filterOffices([office], 'ward')).toHaveLength(1);
    expect(filterOffices([office], 'unknown')).toHaveLength(0);
  });

  it('never invents a wait time or token position without a fresh authority feed', () => {
    expect(getQueueDisplay({ kind: 'none' }).kind).toBe('unavailable');
    expect(getQueueDisplay({ kind: 'authority-live', status: 'connected', updatedAt: '2020-01-01' }).kind).toBe('stale');
    expect(getQueueDisplay({ kind: 'authority-live', status: 'connected', updatedAt: new Date().toISOString() }).kind).toBe('live');
  });

  it('requires a source URL and verification date before marking guidance verified', () => {
    expect(getSourceFreshness({ label: 'Office' }).kind).toBe('unverified');
    expect(getSourceFreshness({ url: 'https://example.gov', verifiedAt: '2020-01-01' }).kind).toBe('stale');
  });

  it('creates, toggles and prints an offline visit checklist', () => {
    expect(createVisitChecklist('', 'service').ok).toBe(false);
    const created = createVisitChecklist('office-a', 'birth', [{ id: 'id', label: 'Confirm token process' }], 'visit-1');
    expect(created.ok).toBe(true);
    const changed = toggleVisitTask(created.checklist, 'id', true);
    expect(changed.tasks[0].done).toBe(true);
    expect(buildPrintableChecklist(office, office.services[0], changed.tasks)).toContain('[x] Confirm token process');
  });

  it('persists checklists safely and recovers from malformed storage', () => {
    const data = new Map();
    const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
    const checklist = createVisitChecklist('office-a', 'birth', [], 'visit-2').checklist;
    expect(saveVisitChecklists([checklist], storage).ok).toBe(true);
    expect(readVisitChecklists(storage)).toHaveLength(1);
    data.set('civic-help-setu.office-visit-checklists.v1', '{broken');
    expect(readVisitChecklists(storage)).toEqual([]);
  });
});
