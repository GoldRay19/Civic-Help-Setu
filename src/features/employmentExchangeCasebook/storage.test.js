import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearDraft,
  hasRecoverableDraft,
  loadAuditLog,
  loadDraft,
  resetMemoryFallback,
  saveAuditLog,
  saveDraft,
} from './storage.js';

function createFailingStorage() {
  return {
    getItem() {
      throw new Error('storage blocked');
    },
    setItem() {
      throw new Error('quota exceeded');
    },
    removeItem() {
      throw new Error('storage blocked');
    },
  };
}

describe('employmentExchangeCasebook draft storage & recovery', () => {
  beforeEach(() => {
    resetMemoryFallback();
    clearDraft();
  });

  it('saves, detects, recovers, and clears drafts with automatic sensitive-data redaction', () => {
    expect(hasRecoverableDraft()).toBe(false);

    const saved = saveDraft({
      form: {
        'State or UT': 'Example State',
        'Profile detail to update': 'Email citizen@example.com and Aadhaar 2345 6789 0123',
      },
      checked: { 0: true },
      evidence: [],
      notes: 'OTP 123456 should never persist',
    });
    expect(saved.ok).toBe(true);
    expect(hasRecoverableDraft()).toBe(true);

    const loaded = loadDraft();
    expect(loaded.form['State or UT']).toBe('Example State');
    expect(loaded.form['Profile detail to update']).not.toContain('citizen@example.com');
    expect(loaded.form['Profile detail to update']).not.toContain('2345 6789 0123');
    expect(loaded.notes).not.toContain('123456');

    clearDraft();
    expect(hasRecoverableDraft()).toBe(false);
  });

  it('falls back gracefully to in-memory storage when localStorage throws', () => {
    const broken = createFailingStorage();
    const res = saveDraft({ form: { 'State or UT': 'Fallback State' }, notes: 'Safe note' }, broken);
    expect(res.ok).toBe(true);
    expect(res.backend).toBe('memory');
    expect(loadDraft(broken).form['State or UT']).toBe('Fallback State');
  });

  it('persists redacted audit log entries', () => {
    saveAuditLog([
      {
        id: 'aud-1',
        actorRole: 'reviewer',
        action: 'reviewer_note_added',
        recordId: 'nat-ncs-portal',
        reviewerNote: 'Checked link; no phone 9876543210 allowed',
      },
    ]);
    const logs = loadAuditLog();
    expect(logs).toHaveLength(1);
    expect(logs[0].reviewerNote).not.toContain('9876543210');
  });
});
