import { describe, it, expect, beforeEach } from 'vitest';
import {
  ANIMAL_BITE_REFERRAL_STORAGE_KEY,
  clearWorkspaceDraft,
  loadWorkspaceDraft,
  saveWorkspaceDraft,
} from './animalBiteReferralStorage.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
    dump: () => map,
  };
}

describe('animalBiteReferralStorage', () => {
  let storage;

  beforeEach(() => {
    storage = makeMemoryStorage();
    clearWorkspaceDraft({ storage });
  });

  it('registers chs_animal_bite_referral_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST[ANIMAL_BITE_REFERRAL_STORAGE_KEY]).toMatchObject({
      storageType: 'localStorage',
      consentRequired: true,
    });
  });

  it('redacts sensitive data before writing and restores sanitized draft', () => {
    const save = saveWorkspaceDraft(
      {
        form: { stateOrUt: 'Sample State', followupContact: '9876543210' },
        notes: 'Check with demo@example.invalid and 1234 5678 9012',
        checked: { 'chk-medical-priority': true },
        chronology: [{ id: 'c1', date: '2026-12-20', text: 'Called desk 9876543210' }],
        language: 'hi',
      },
      { storage, consentGranted: true }
    );
    expect(save.ok).toBe(true);
    const raw = storage.getItem(ANIMAL_BITE_REFERRAL_STORAGE_KEY);
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('demo@example.invalid');
    expect(raw).not.toContain('1234 5678 9012');

    const loaded = loadWorkspaceDraft({ storage, consentGranted: true });
    expect(loaded.ok).toBe(true);
    expect(loaded.restored).toBe(true);
    expect(loaded.state.form.stateOrUt).toBe('Sample State');
    expect(loaded.state.language).toBe('hi');
    expect(loaded.state.chronology[0].isOfficialStatus).toBe(false);
  });

  it('refuses to persist or restore when consent is disabled', () => {
    const save = saveWorkspaceDraft({ form: { stateOrUt: 'Blocked' } }, { storage, consentGranted: false });
    expect(save.saved).toBe(false);
    expect(storage.getItem(ANIMAL_BITE_REFERRAL_STORAGE_KEY)).toBeNull();

    const loaded = loadWorkspaceDraft({ storage, consentGranted: false });
    expect(loaded.restored).toBe(false);
    expect(loaded.source).toBe('consent_disabled');
  });

  it('handles corrupt JSON safely without crashing', () => {
    storage.setItem(ANIMAL_BITE_REFERRAL_STORAGE_KEY, '{not-json');
    const loaded = loadWorkspaceDraft({ storage, consentGranted: true });
    expect(loaded.ok).toBe(false);
    expect(loaded.state.form.stateOrUt).toBe('');
  });

  it('falls back to in-memory storage when storage.setItem throws', () => {
    const brokenStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    };
    const save = saveWorkspaceDraft({ form: { stateOrUt: 'Offline State' } }, { storage: brokenStorage });
    expect(save.ok).toBe(true);
    expect(save.source).toBe('memory_fallback');
  });
});
