import { describe, it, expect, beforeEach } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import {
  DISABILITY_GRIEVANCE_STORAGE_KEY,
  deleteAllGrievanceLocalData,
  deleteNeutralSummaryDraft,
  deletePrivateOfficeNote,
  exportGrievanceLocalDataPayload,
  getGrievanceStorageConsent,
  readGrievanceLocalData,
  saveNeutralSummaryDraft,
  savePrivateOfficeNote,
  setGrievanceStorageConsent,
} from './disabilityGrievanceNavigatorStorage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

describe('disabilityGrievanceNavigatorStorage', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  it('registers its storage key in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[DISABILITY_GRIEVANCE_STORAGE_KEY];
    expect(entry).toBeTruthy();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.consentRequired).toBe(true);
  });

  it('requires explicit opt-in consent before saving notes or summary drafts', () => {
    expect(getGrievanceStorageConsent(storage)).toBe(false);

    expect(() =>
      savePrivateOfficeNote('ccpd-central-channel', { note: 'Check cause list' }, storage)
    ).toThrow(/consent/i);

    expect(() =>
      saveNeutralSummaryDraft({ subjectLine: 'Ramp request', factsSummary: 'Steps only' }, storage)
    ).toThrow(/consent/i);
  });

  it('blocks PII/credentials and supports save, delete, export, and consent withdrawal purge', () => {
    setGrievanceStorageConsent(true, storage);
    expect(getGrievanceStorageConsent(storage)).toBe(true);

    expect(() =>
      savePrivateOfficeNote(
        'ccpd-central-channel',
        { note: 'Aadhaar 1234 5678 9012 attached' },
        storage
      )
    ).toThrow(/Aadhaar, PAN, UDID/i);

    expect(() =>
      saveNeutralSummaryDraft(
        { subjectLine: 'Help', factsSummary: 'Email me at user@example.com' },
        storage
      )
    ).toThrow(/Aadhaar, PAN, UDID/i);

    const savedNote = savePrivateOfficeNote(
      'ccpd-central-channel',
      {
        followUpStatus: 'preparing_documents',
        note: 'Collect copy of <b>Disability Certificate</b> and prior postal slip.',
        completedChecklist: { jurisdiction_checked: true },
      },
      storage
    );
    expect(savedNote.note).toBe('Collect copy of Disability Certificate and prior postal slip.');

    const savedDraft = saveNeutralSummaryDraft(
      {
        targetOfficeId: 'ccpd-central-channel',
        subjectLine: 'Accessible counter access',
        factsSummary: 'Counter has narrow entry.',
      },
      storage
    );
    expect(savedDraft.subjectLine).toBe('Accessible counter access');

    const loaded = readGrievanceLocalData(storage);
    expect(loaded.notes['ccpd-central-channel']).toBeTruthy();
    expect(loaded.summaryDraft.subjectLine).toBe('Accessible counter access');

    const exported = exportGrievanceLocalDataPayload(storage);
    expect(exported.scope).toBe('browser-local-only');
    expect(exported.notes['ccpd-central-channel'].note).toContain('Disability Certificate');

    deletePrivateOfficeNote('ccpd-central-channel', storage);
    expect(readGrievanceLocalData(storage).notes['ccpd-central-channel']).toBeUndefined();

    deleteNeutralSummaryDraft(storage);
    expect(readGrievanceLocalData(storage).summaryDraft).toBeNull();

    savePrivateOfficeNote('scpd-delhi', { note: 'Check portal hours' }, storage);
    setGrievanceStorageConsent(false, storage);
    expect(storage.getItem(DISABILITY_GRIEVANCE_STORAGE_KEY)).toBeNull();
    expect(getGrievanceStorageConsent(storage)).toBe(false);

    setGrievanceStorageConsent(true, storage);
    savePrivateOfficeNote('scpd-delhi', { note: 'Another note' }, storage);
    deleteAllGrievanceLocalData(storage);
    expect(storage.getItem(DISABILITY_GRIEVANCE_STORAGE_KEY)).toBeNull();
  });

  it('throws an informative error when local storage payload is corrupted', () => {
    storage.setItem(DISABILITY_GRIEVANCE_STORAGE_KEY, '{bad-json');
    expect(() => readGrievanceLocalData(storage)).toThrow(/corrupted/i);
  });
});
