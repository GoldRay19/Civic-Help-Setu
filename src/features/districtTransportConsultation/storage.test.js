import { describe, expect, it } from 'vitest';
import {
  DISTRICT_TRANSPORT_STORAGE_KEY,
  clearTransportWorkspace,
  createEmptyTransportWorkspace,
  loadTransportWorkspace,
  saveTransportWorkspace,
} from './storage.js';

function memoryStorage(initial = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
}

describe('district transport private local workspace storage', () => {
  it('saves and resumes only the local workspace schema', () => {
    const storage = memoryStorage();
    const workspace = {
      ...createEmptyTransportWorkspace(),
      records: [{
        id: 'notice-a', recordKind: 'official_notice', title: 'Route notice', authority: 'Unknown',
        state: 'Example State', district: 'Example District', locality: 'Central area', route: 'Corridor A',
        changeType: 'other', summary: '', sourceTitle: 'Route notice', sourceUrl: 'https://transport.example/notice',
        publicationDate: '', effectiveDate: '', consultationDeadline: '', lastVerifiedDate: '', sourceStatus: 'unverified',
        correctionRouteLabel: '', correctionRouteUrl: '', supersedesId: '', enteredAt: '2026-01-01T00:00:00.000Z', version: 1, history: [],
      }],
      events: [{
        id: 'event-a', noticeId: 'notice-a', stage: 'notice_reviewed', actor: 'resident', recordKind: 'user_note',
        date: new Date(Date.now() - 86400000).toISOString().slice(0, 10), note: '', relatedEventId: '',
      }],
      draft: 'Question for the authority',
    };
    expect(saveTransportWorkspace(workspace, storage).storageMode).toBe('local');
    const loaded = loadTransportWorkspace(storage);
    expect(loaded.workspace.records[0].id).toBe('notice-a');
    expect(loaded.workspace.events[0].noticeId).toBe('notice-a');
    expect(loaded.workspace.draft).toBe('Question for the authority');
    expect(clearTransportWorkspace(storage).ok).toBe(true);
    expect(storage.getItem(DISTRICT_TRANSPORT_STORAGE_KEY)).toBeNull();
  });

  it('returns recoverable errors for malformed or unavailable storage', () => {
    const malformed = memoryStorage({ [DISTRICT_TRANSPORT_STORAGE_KEY]: '{bad-json' });
    expect(loadTransportWorkspace(malformed).error).toContain('unavailable or unreadable');
    const unavailable = {
      getItem() { throw new Error('blocked'); },
      setItem() { throw new Error('blocked'); },
      removeItem() { throw new Error('blocked'); },
    };
    expect(loadTransportWorkspace(unavailable).storageMode).toBe('memory');
    expect(saveTransportWorkspace(createEmptyTransportWorkspace(), unavailable).error).toContain('remain in memory');
    expect(clearTransportWorkspace(unavailable).ok).toBe(false);
  });

  it('does not restore a saved draft containing a phone number', () => {
    const storage = memoryStorage({
      [DISTRICT_TRANSPORT_STORAGE_KEY]: JSON.stringify({
        ...createEmptyTransportWorkspace(),
        draft: 'Please call 9876543210',
      }),
    });
    const loaded = loadTransportWorkspace(storage);
    expect(loaded.workspace.draft).toBe('');
    expect(loaded.error).toContain('sensitive information was not loaded');
  });
});
