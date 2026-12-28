import { describe, expect, it } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from '../../services/sensitiveStorageGuardService.js';
import { INVALID_UPLOAD_FIXTURES } from './fixtures.js';
import {
  STORAGE_KEY,
  buildStateJsonExport,
  clearWorkspaceState,
  createUserReminder,
  loadWorkspaceState,
  parseStateJsonImport,
  saveWorkspaceState,
  stripJpegMetadataBytes,
  stripPngMetadataBytes,
  validateEvidenceUpload,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('Pension Family Transition storage & local evidence checks (#5233)', () => {
  it('registers chs_pension_family_transition_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.consentRequired).toBe(true);
    expect(entry.storageType).toBe('localStorage');
  });

  it('enforces consent gating, user scope isolation, PII block, and clear/purge', () => {
    const storage = createMemoryStorage();
    expect(saveWorkspaceState({ consentGranted: false }, 'user-a', storage).saved).toBe(false);

    const saved = saveWorkspaceState(
      {
        consentGranted: true,
        selectedRecordId: 'PFT-IN-CPAO-2026-001',
        checkedDocumentsByRecord: { 'PFT-IN-CPAO-2026-001': ['Official death certificate of the pensioner'] },
        privateNotesByRecord: { 'PFT-IN-CPAO-2026-001': 'Visit branch next week' },
      },
      'user-a',
      storage
    );
    expect(saved.saved).toBe(true);
    expect(loadWorkspaceState('user-a', storage).checkedDocumentsByRecord['PFT-IN-CPAO-2026-001']).toHaveLength(1);
    expect(loadWorkspaceState('user-b', storage).checkedDocumentsByRecord).toEqual({});

    const piiBlocked = saveWorkspaceState(
      {
        consentGranted: true,
        privateNotesByRecord: { 'PFT-IN-CPAO-2026-001': 'Aadhaar 1234 5678 9012' },
      },
      'user-a',
      storage
    );
    expect(piiBlocked.saved).toBe(false);

    clearWorkspaceState('user-a', storage);
    expect(loadWorkspaceState('user-a', storage).consentGranted).toBe(false);
  });

  it('distinguishes user-entered personal reminders from official deadlines', () => {
    const rem = createUserReminder({ date: '2026-12-30', note: 'Confirm CPPC receipt' }, '2026-12-28');
    expect(rem.isOfficialDeadline).toBe(false);
    expect(rem.sourceLabel).toMatch(/User-Entered Personal Reminder/i);
    expect(() => createUserReminder({ date: '2026-02-30', note: 'Invalid date' })).toThrow();
    expect(() => createUserReminder({ date: '2026-12-30', note: 'Call 9876543210' })).toThrow();
  });

  it('rejects invalid uploads and strips EXIF/ancillary metadata from JPEG and PNG locally', () => {
    expect(validateEvidenceUpload(INVALID_UPLOAD_FIXTURES.blockedSvg).valid).toBe(false);
    expect(validateEvidenceUpload(INVALID_UPLOAD_FIXTURES.magicMismatch).valid).toBe(false);
    expect(validateEvidenceUpload(INVALID_UPLOAD_FIXTURES.emptyFile).valid).toBe(false);
    expect(validateEvidenceUpload(INVALID_UPLOAD_FIXTURES.oversizedPdf).valid).toBe(false);
    expect(validateEvidenceUpload(INVALID_UPLOAD_FIXTURES.piiFilename).valid).toBe(false);

    // JPEG with APP1 (EXIF) segment followed by SOS + EOI
    const jpegWithExif = new Uint8Array([
      0xff, 0xd8, // SOI
      0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // APP1 EXIF
      0xff, 0xda, 0x00, 0x03, 0x01, // SOS
      0xff, 0xd9, // EOI
    ]);
    const jpegVerdict = validateEvidenceUpload({
      name: 'death-cert-copy.jpg',
      type: 'image/jpeg',
      size: jpegWithExif.length,
      bytes: jpegWithExif,
      category: 'death_certificate',
    });
    expect(jpegVerdict.valid).toBe(true);
    expect(jpegVerdict.metadataStripped).toBe(true);
    expect(jpegVerdict.metadataItem.uploadedToServer).toBe(false);
    expect(stripJpegMetadataBytes(jpegWithExif).length).toBeLessThan(jpegWithExif.length);

    // PNG with tEXt ancillary chunk + IEND
    const pngWithText = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x02, 0x74, 0x45, 0x58, 0x74, 0x41, 0x42, 0x00, 0x00, 0x00, 0x00, // tEXt
      0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0x00, 0x00, 0x00, 0x00, // IEND
    ]);
    const pngVerdict = validateEvidenceUpload({
      name: 'ppo-front.png',
      type: 'image/png',
      size: pngWithText.length,
      bytes: pngWithText,
      category: 'ppo_copy',
    });
    expect(pngVerdict.valid).toBe(true);
    expect(pngVerdict.metadataStripped).toBe(true);
    expect(stripPngMetadataBytes(pngWithText).length).toBeLessThan(pngWithText.length);
  });

  it('builds redacted JSON backups and rejects sensitive imports', () => {
    const json = buildStateJsonExport({
      checkedDocumentsByRecord: { 'PFT-IN-CPAO-2026-001': ['Official death certificate'] },
      privateNotesByRecord: { 'PFT-IN-CPAO-2026-001': 'Secret scratch note' },
      remindersByRecord: { 'PFT-IN-CPAO-2026-001': { date: '2027-01-05', note: 'Call 9876543210' } },
    });
    expect(json).not.toContain('Secret scratch note');
    expect(json).not.toContain('9876543210');

    const restored = parseStateJsonImport(json);
    expect(restored.valid).toBe(true);
    expect(restored.patch.checkedDocumentsByRecord['PFT-IN-CPAO-2026-001']).toHaveLength(1);

    expect(parseStateJsonImport('{"schemaVersion":1,"note":"Aadhaar 1234 5678 9012"}').valid).toBe(false);
  });
});
