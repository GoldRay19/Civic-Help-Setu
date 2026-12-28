import { describe, it, expect } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  isCleanOfficialGovUrl,
  isValidIsoDate,
  validateSourceRecord,
  validateSourceUpdateInput,
} from './schema.js';
import {
  detectJudgmentalLanguage,
  detectSensitiveData,
  hasDisallowedUploadKeys,
  redactNavigatorText,
  sanitizeShareableOfficialUrl,
  stripUploadsAndRedactDraft,
} from './privacy.js';
import { loadDraft, purgeDraft, saveDraft, STORAGE_KEY } from './storage.js';

describe('schema validation', () => {
  it('validates ISO calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('allows only clean HTTPS .gov.in or .nic.in URLs without queries or credentials', () => {
    expect(isCleanOfficialGovUrl('https://dfs.delhigovt.nic.in/')).toBe(true);
    expect(isCleanOfficialGovUrl('https://mahafireservice.gov.in/')).toBe(true);
    expect(isCleanOfficialGovUrl('http://mahafireservice.gov.in/')).toBe(false);
    expect(isCleanOfficialGovUrl('https://dfs.delhigovt.nic.in/?token=123')).toBe(false);
    expect(isCleanOfficialGovUrl('https://dfs.delhigovt.nic.in/#section')).toBe(false);
    expect(isCleanOfficialGovUrl('https://user:pass@dfs.delhigovt.nic.in/')).toBe(false);
    expect(isCleanOfficialGovUrl('https://example.com/')).toBe(false);
    expect(isCleanOfficialGovUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates every record in OFFICIAL_SOURCES', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(15);
    for (const record of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(record);
      expect(check.valid, `${record.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects records claiming liveIntegration: true or missing verified dates', () => {
    const bad = validateSourceRecord({
      id: 'bad_live',
      title: 'Fake Live Source',
      authority: 'Test',
      geography: 'Test',
      ruleVersion: 'v1',
      freshnessState: 'verified',
      dataKind: 'official_reference',
      sourceUrl: 'https://pgportal.gov.in/',
      lastVerifiedAt: null,
      liveIntegration: true,
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('validates source update drafts and rejects invalid URLs and short summaries', () => {
    const bad = validateSourceUpdateInput({
      issueType: 'outdated_url',
      geography: 'X',
      officialUrl: 'https://notgov.example.org/',
      summary: 'too short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.geography).toBeTruthy();
    expect(bad.errors.officialUrl).toBeTruthy();
    expect(bad.errors.summary).toBeTruthy();

    const ok = validateSourceUpdateInput({
      issueType: 'outdated_url',
      geography: 'Delhi NCT',
      officialUrl: 'https://dfs.delhigovt.nic.in/',
      summary: 'The updated FSC renewal guidance circular moved to the main circulars page.',
    });
    expect(ok.valid).toBe(true);
  });
});

describe('privacy redaction and upload blocking', () => {
  it('redacts personal identifiers, certificate serials, flat numbers, OTPs, and payment IDs', () => {
    const sample =
      'Call 9876543210 or mail user@example.com about Flat 402 NOC/DFS/2026/12345 GRV-2026-987654 OTP: 482910 UPI test@okaxis IFSC SBIN0001234';
    const redacted = redactNavigatorText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('user@example.com');
    expect(redacted).not.toContain('Flat 402');
    expect(redacted).not.toContain('NOC/DFS/2026/12345');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('test@okaxis');
    expect(redacted).not.toContain('SBIN0001234');
  });

  it('detects sensitive data and judgmental unsafe declarations', () => {
    const sens = detectSensitiveData('My Aadhaar 1234 5678 9012 and phone 9876543210');
    expect(sens.hasSensitiveData).toBe(true);
    expect(sens.findings).toContain('Aadhaar-like number');
    expect(sens.findings).toContain('phone number');

    const judge = detectJudgmentalLanguage('This building is an unsafe illegal death trap.');
    expect(judge.hasJudgmentalTerms).toBe(true);
    expect(judge.warning).toContain('unsafe');
  });

  it('strips disallowed upload keys and redacts nested strings', () => {
    const raw = {
      buildingLabel: 'Market Block B',
      files: ['photo.jpg'],
      certificatePdf: 'blob://abc',
      nested: { note: 'Flat 12B mail me@test.com', attachment: 'secret.pdf' },
    };
    expect(hasDisallowedUploadKeys(raw)).toBe(true);
    const cleaned = stripUploadsAndRedactDraft(raw);
    expect(cleaned.files).toBeUndefined();
    expect(cleaned.certificatePdf).toBeUndefined();
    expect(cleaned.nested.attachment).toBeUndefined();
    expect(cleaned.nested.note).not.toContain('me@test.com');
    expect(cleaned.nested.note).not.toContain('Flat 12B');
  });

  it('strips query strings from shareable official URLs', () => {
    expect(sanitizeShareableOfficialUrl('https://pgportal.gov.in/home?ref=abc#top')).toBe(
      'https://pgportal.gov.in/home',
    );
    expect(sanitizeShareableOfficialUrl('javascript:alert(1)')).toBe('');
  });
});

describe('consent-gated storage and failure handling', () => {
  function createMemoryAdapter() {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
      _map: map,
    };
  }

  it('refuses to write without explicit consent and purges cleanly on withdrawal', () => {
    const adapter = createMemoryAdapter();
    const denied = saveDraft({ buildingLabel: 'Block A' }, { consentGiven: false, storageAdapter: adapter });
    expect(denied.saved).toBe(false);
    expect(adapter._map.size).toBe(0);

    const saved = saveDraft(
      { buildingLabel: 'Block A Flat 201', files: ['nope.jpg'] },
      { consentGiven: true, storageAdapter: adapter },
    );
    expect(saved.saved).toBe(true);
    expect(saved.usedPersistentStorage).toBe(true);
    const raw = adapter.getItem(STORAGE_KEY);
    expect(raw).not.toContain('Flat 201');
    expect(raw).not.toContain('nope.jpg');

    const loaded = loadDraft({ storageAdapter: adapter });
    expect(loaded.buildingLabel).toContain('[REDACTED_UNIT]');

    purgeDraft({ storageAdapter: adapter });
    expect(loadDraft({ storageAdapter: adapter })).toBeNull();
  });

  it('handles corrupted JSON and throwing storage adapters gracefully', () => {
    const corruptAdapter = createMemoryAdapter();
    corruptAdapter.setItem(STORAGE_KEY, '{not-json');
    expect(loadDraft({ storageAdapter: corruptAdapter })).toBeNull();

    const throwingAdapter = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('quota'); },
      removeItem: () => { throw new Error('denied'); },
    };
    const res = saveDraft({ buildingLabel: 'Civic Hall' }, { consentGiven: true, storageAdapter: throwingAdapter });
    expect(res.saved).toBe(true);
    expect(res.usedPersistentStorage).toBe(false);
    purgeDraft({ storageAdapter: throwingAdapter });
  });
});
