import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALLOWED_OFFICIAL_HOSTS,
  DEFAULT_REFERENCE_DATE,
} from './schema.js';
import {
  detectRedactionChanges,
  isSafeIsoDate,
  maskReferenceId,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizeCorrectionDraft,
  sanitizeTrackerEntry,
  stripForbiddenKeys,
} from './privacy.js';
import {
  ILLUSTRATIVE_SAMPLE_ENTRIES,
  OFFICIAL_SOURCES,
  RELATED_INTERNAL_GUIDES,
} from './catalog.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

describe('privacy & schema guards (#6926)', () => {
  beforeEach(() => {
    clearWorkspaceState();
  });

  it('allows only credential-free HTTPS URLs on allowlisted official hosts', () => {
    expect(safeHttpsUrl('https://nhai.gov.in/')).toBe('https://nhai.gov.in/');
    expect(safeHttpsUrl('https://sub.morth.gov.in/roads')).toBe('https://sub.morth.gov.in/roads');
    expect(safeHttpsUrl('http://nhai.gov.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('https://user:pass@nhai.gov.in/')).toBe('');
    expect(safeHttpsUrl('https://nhai.gov.in.evil.example/')).toBe('');
    expect(safeHttpsUrl('https://example.com/')).toBe('');
  });

  it('validates calendar ISO dates accurately', () => {
    expect(isSafeIsoDate('2026-12-30')).toBe(true);
    expect(isSafeIsoDate('2026-02-30')).toBe(false);
    expect(isSafeIsoDate('30-12-2026')).toBe(false);
    expect(isSafeIsoDate('')).toBe(false);
  });

  it('redacts personal identifiers, GPS, vehicles, bank refs, unit numbers, and named labels', () => {
    const raw =
      'Complainant: Asha Rao, email asha@example.org, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, phone +91 9876543210, car MH12AB1234, GPS 19.0760, 72.8777, PIN 411001, House No 12B, Account No 1234567890, https://user:secret@example.gov.in/x';
    const clean = redactSensitiveText(raw, 600);
    expect(clean).not.toContain('Asha Rao');
    expect(clean).not.toContain('asha@example.org');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('MH12AB1234');
    expect(clean).not.toContain('19.0760');
    expect(clean).not.toContain('411001');
    expect(clean).not.toContain('12B');
    expect(clean).not.toContain('1234567890');
    expect(clean).not.toContain('user:secret');
    expect(detectRedactionChanges(raw)).toBe(true);
    expect(detectRedactionChanges('Bridge approach near bus stand has deep pothole')).toBe(false);
  });

  it('masks work-order and grievance reference IDs to last 4 characters', () => {
    expect(maskReferenceId('PWD-2026-88421')).toBe('****8421');
    expect(maskReferenceId('ab12')).toBe('****AB12');
    expect(maskReferenceId('')).toBe('');
  });

  it('strips forbidden personal keys recursively', () => {
    const cleaned = stripForbiddenKeys({
      id: 'item-1',
      name: 'Should go',
      nested: {
        email: 'a@b.com',
        phone: '9999999999',
        latitude: 12.34,
        safeField: 'keep',
      },
    });
    expect(cleaned).toEqual({
      id: 'item-1',
      nested: { safeField: 'keep' },
    });
  });

  it('sanitizes tracker entries and keeps them strictly local-only', () => {
    const entry = sanitizeTrackerEntry({
      id: 'e-1',
      stretchLabel: 'Near Gate 2, House No 45',
      name: 'Hidden',
      aadhaar: '123456789012',
      maskedRefId: 'GRV-991122',
      dlpEndDate: '2027-06-30',
      savedDate: DEFAULT_REFERENCE_DATE,
      note: 'Call 9876543210 if inspection happens',
    });
    expect(entry).not.toBeNull();
    expect(entry.name).toBeUndefined();
    expect(entry.aadhaar).toBeUndefined();
    expect(entry.maskedRefId).toBe('****1122');
    expect(entry.stretchLabel).not.toContain('45');
    expect(entry.note).not.toContain('9876543210');
    expect(entry.localOnly).toBe(true);
    expect(entry.transmitted).toBe(false);
  });

  it('rejects non-allowlisted URLs in source correction drafts', () => {
    const bad = sanitizeCorrectionDraft({
      id: 'c-1',
      sourceId: 'nhai-portal',
      correctionType: 'broken_link',
      summary: 'Observed redirect, email test@example.com for proof',
      suggestedUrl: 'https://fake-gov-site.example/',
      createdDate: DEFAULT_REFERENCE_DATE,
    });
    expect(bad.suggestedUrl).toBe('');
    expect(bad.suggestedUrlRejected).toBe(true);
    expect(bad.summary).not.toContain('test@example.com');
    expect(bad.isLocalDraftOnly).toBe(true);
    expect(bad.transmitted).toBe(false);
    expect(bad.officiallyConfirmed).toBe(false);

    const good = sanitizeCorrectionDraft({
      id: 'c-2',
      sourceId: 'nhai-portal',
      correctionType: 'broken_link',
      summary: 'Verified portal root URL works over HTTPS.',
      suggestedUrl: 'https://nhai.gov.in/',
      createdDate: DEFAULT_REFERENCE_DATE,
    });
    expect(good.suggestedUrl).toBe('https://nhai.gov.in/');
    expect(good.suggestedUrlRejected).toBe(false);
  });

  it('ensures every catalog official source has complete provenance & allowlisted URL', () => {
    expect(ALLOWED_OFFICIAL_HOSTS.length).toBeGreaterThan(20);
    for (const src of OFFICIAL_SOURCES) {
      expect(src.authority.length).toBeGreaterThan(3);
      expect(src.geography.length).toBeGreaterThan(2);
      expect(src.ruleVersion.length).toBeGreaterThan(2);
      expect(safeHttpsUrl(src.sourceUrl)).not.toBe('');
    }
  });

  it('uses only valid local learn route slugs for related guides', () => {
    const routeModules = import.meta.glob('../../learn/routes/*.js');
    const availableSlugs = new Set(
      Object.keys(routeModules).map(
        (key) => `/learn/${key.split('/').pop().replace(/\.js$/, '')}`,
      ),
    );
    for (const guide of RELATED_INTERNAL_GUIDES) {
      expect(availableSlugs.has(guide.path)).toBe(true);
    }
  });

  it('re-sanitizes state across save/load/clear storage operations', () => {
    const saved = saveWorkspaceState({
      checkedDocs: ['doc-location-landmark'],
      entries: [
        ...ILLUSTRATIVE_SAMPLE_ENTRIES,
        {
          id: 'injected',
          stretchLabel: 'Demo stretch',
          phone: '9876543210',
          note: 'email leak@example.com',
        },
      ],
      correctionDrafts: [],
    });
    expect(saved.state.entries.length).toBe(3);
    const loaded = loadWorkspaceState();
    expect(loaded.state.checkedDocs).toContain('doc-location-landmark');
    const injected = loaded.state.entries.find((item) => item.id === 'injected');
    expect(injected.phone).toBeUndefined();
    expect(injected.note).not.toContain('leak@example.com');

    const cleared = clearWorkspaceState();
    expect(cleared.state.entries).toEqual([]);
    expect(cleared.state.checkedDocs).toEqual([]);
  });
});
