import { describe, it, expect } from 'vitest';
import {
  clearInlandWaterwayState,
  loadInlandWaterwayState,
  rollbackStoredInlandWaterwayState,
  saveInlandWaterwayState,
} from './inlandWaterwayStorage.js';

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('inlandWaterwayStorage', () => {
  it('requires consent and isolates saved drafts per account', () => {
    const storage = createMockStorage();
    const denied = saveInlandWaterwayState(
      { consentGranted: false, enquiryDraft: { questionSummary: 'Checking schedule rules.' } },
      { storage, actorId: 'user-1' }
    );
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe('CONSENT_REQUIRED');

    const ok = saveInlandWaterwayState(
      {
        consentGranted: true,
        enquiryDraft: {
          terminalId: 'trm-nw1-varanasi-mmt',
          enquiryType: 'tariff_clarification',
          serviceCategory: 'cargo',
          questionSummary: 'Requesting official tariff circular effective date.',
        },
      },
      { storage, actorId: 'user-1' }
    );
    expect(ok.ok).toBe(true);

    expect(loadInlandWaterwayState({ storage, actorId: 'user-1' }).enquiryDraft.terminalId).toBe('trm-nw1-varanasi-mmt');
    expect(loadInlandWaterwayState({ storage, actorId: 'user-2' }).enquiryDraft.terminalId).toBe('');

    const rolled = rollbackStoredInlandWaterwayState({ storage, actorId: 'user-1' });
    expect(rolled.schemaVersion).toBe('chs-inland-waterway/v0');

    clearInlandWaterwayState({ storage, actorId: 'user-1' });
    expect(loadInlandWaterwayState({ storage, actorId: 'user-1' }).enquiryDraft.terminalId).toBe('');
  });

  it('blocks PII and restricted navigation content from local persistence', () => {
    const storage = createMockStorage();
    const piiBlocked = saveInlandWaterwayState(
      { consentGranted: true, enquiryDraft: { questionSummary: 'Call 9876543210 for berth details' } },
      { storage, actorId: 'user-1' }
    );
    expect(piiBlocked.ok).toBe(false);
    expect(piiBlocked.reason).toBe('PII_BLOCKED');

    const restrictedBlocked = saveInlandWaterwayState(
      { consentGranted: true, enquiryDraft: { questionSummary: 'Need classified bathymetry chart' } },
      { storage, actorId: 'user-1' }
    );
    expect(restrictedBlocked.ok).toBe(false);
    expect(restrictedBlocked.reason).toBe('RESTRICTED_CONTENT_BLOCKED');
  });
});
