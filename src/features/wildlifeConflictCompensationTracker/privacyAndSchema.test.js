import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, RESPONSE_TRACKER_RECORDS } from './catalog.js';
import {
  detectSensitivePatterns,
  redactClaimDraft,
  redactSensitiveText,
  toSafeExternalUrl,
  toShareableSourceUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateClaimDraft,
  validateCorrectionReport,
  validateOfficialSource,
  validateResponseRecord,
} from './schema.js';
import { STORAGE_KEY, clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';

beforeEach(() => {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
  clearTrackerState();
});

describe('privacy redaction & URL safety', () => {
  it('redacts personal identifiers, banking info, OTP, health notes, vehicle plates, and GPS coordinates', () => {
    const raw = [
      'Email test.user@example.com phone +91 9876543210',
      'Aadhaar 1234 5678 9012 PAN ABCDE1234F',
      'IFSC SBIN0001234 UPI farmer@oksbi OTP: 482910',
      'Account 12345678901234 Vehicle MH12AB1234',
      'Den at 21.1458, 79.0882 and 21° 08\' 45" N',
      'Diagnosis: fractured arm ref HWC-2026-9988',
    ].join(' | ');

    const safe = redactSensitiveText(raw);
    expect(safe).not.toContain('test.user@example.com');
    expect(safe).not.toContain('9876543210');
    expect(safe).not.toContain('1234 5678 9012');
    expect(safe).not.toContain('ABCDE1234F');
    expect(safe).not.toContain('SBIN0001234');
    expect(safe).not.toContain('farmer@oksbi');
    expect(safe).not.toContain('482910');
    expect(safe).not.toContain('12345678901234');
    expect(safe).not.toContain('MH12AB1234');
    expect(safe).not.toContain('21.1458');
    expect(safe).not.toContain('21° 08\'');
    expect(safe).not.toContain('fractured arm');
    expect(safe).not.toContain('HWC-2026-9988');

    const detected = detectSensitivePatterns(raw);
    expect(detected.length).toBeGreaterThanOrEqual(8);
  });

  it('blocks unsafe URL schemes and strips query strings for sharing', () => {
    expect(toSafeExternalUrl('javascript:alert(1)')).toBe('');
    expect(toSafeExternalUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(toSafeExternalUrl('https://user:pass@example.gov.in/')).toBe('');
    expect(toSafeExternalUrl('https://moef.gov.in/\npath')).toBe('');
    expect(toSafeExternalUrl('java\tscript:alert(1)')).toBe('');
    expect(toSafeExternalUrl('https://moef.gov.in/path?secret=123#frag')).toBe(
      'https://moef.gov.in/path?secret=123#frag'
    );
    expect(toShareableSourceUrl('https://moef.gov.in/path?secret=123#frag')).toBe(
      'https://moef.gov.in/path'
    );
  });

  it('redacts claim draft fields and stamps local_draft_unverified provenance', () => {
    const draft = redactClaimDraft({
      id: 'd1',
      jurisdictionId: 'maharashtra',
      damageType: 'livestock_loss',
      zoneContext: 'eco_sensitive_buffer',
      summaryNote: 'Livestock loss, contact 9988776655',
      privacyAcknowledged: true,
    });
    expect(draft.provenanceTag).toBe('local_draft_unverified');
    expect(draft.redactedCount).toBeGreaterThanOrEqual(1);
    expect(draft.summaryNote).not.toContain('9988776655');
  });
});

describe('schema validation', () => {
  it('validates every bundled official source and illustrative record', () => {
    for (const src of OFFICIAL_SOURCES) {
      expect(validateOfficialSource(src).valid, `Source ${src.id} failed`).toBe(true);
    }
    for (const rec of RESPONSE_TRACKER_RECORDS) {
      expect(validateResponseRecord(rec).valid, `Record ${rec.id} failed`).toBe(true);
    }
  });

  it('checks ISO dates strictly and rejects impossible calendar dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });

  it('validates claim drafts for future dates, missing note, privacy confirmation, and PII warning', () => {
    const bad = validateClaimDraft(
      {
        jurisdictionId: 'maharashtra',
        damageType: 'crop_damage',
        zoneContext: 'outside_pa_revenue',
        incidentDate: '2027-05-01',
        summaryNote: '',
        privacyAcknowledged: false,
      },
      '2026-12-28'
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.incidentDate).toBeTruthy();
    expect(bad.errors.summaryNote).toBeTruthy();
    expect(bad.errors.privacyAcknowledged).toBeTruthy();

    const warned = validateClaimDraft(
      {
        jurisdictionId: 'maharashtra',
        damageType: 'crop_damage',
        zoneContext: 'outside_pa_revenue',
        incidentDate: '2026-12-20',
        summaryNote: 'Field visited, officer asked for PAN ABCDE1234F',
        privacyAcknowledged: true,
      },
      '2026-12-28'
    );
    expect(warned.valid).toBe(true);
    expect(warned.warnings.length).toBeGreaterThanOrEqual(1);
  });

  it('rejects unsafe URLs and short summaries in source correction reports', () => {
    const bad = validateCorrectionReport({
      targetTitle: 'Portal X',
      category: 'broken_link',
      sourceUrl: 'javascript:alert(1)',
      summary: 'too short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.sourceUrl).toBeTruthy();
    expect(bad.errors.summary).toBeTruthy();

    const good = validateCorrectionReport({
      targetTitle: 'Odisha Wildlife Portal',
      category: 'broken_link',
      sourceUrl: 'https://forest.odisha.gov.in/',
      summary: 'Link timed out during verification; main Forest portal works.',
    });
    expect(good.valid).toBe(true);
  });
});

describe('offline storage safety', () => {
  it('saves redacted state, recovers from corrupt JSON, and clears cleanly', () => {
    const saved = saveTrackerState({
      checkedDocs: ['doc-safety-note'],
      drafts: [
        {
          id: 'draft-1',
          jurisdictionId: 'odisha',
          damageType: 'property_damage',
          zoneContext: 'reserve_or_pa',
          summaryNote: 'Wall damaged, email me@example.org',
          privacyAcknowledged: true,
        },
      ],
      corrections: [
        {
          id: 'corr-1',
          targetTitle: 'Bad link',
          category: 'broken_link',
          sourceUrl: 'javascript:alert(1)',
          summary: 'Unsafe URL must be stripped before save.',
        },
      ],
    });
    expect(saved.state.drafts[0].summaryNote).not.toContain('me@example.org');
    expect(saved.state.corrections[0].sourceUrl).toBe('');

    const loaded = loadTrackerState();
    expect(loaded.parseError).toBe(false);
    expect(loaded.state.checkedDocs).toEqual(['doc-safety-note']);

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
      const recovered = loadTrackerState();
      expect(recovered.parseError).toBe(true);
      expect(recovered.state.drafts).toEqual([]);
    }

    const cleared = clearTrackerState();
    expect(cleared.drafts).toEqual([]);
  });
});
