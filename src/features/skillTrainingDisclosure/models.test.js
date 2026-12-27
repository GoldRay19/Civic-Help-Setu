import { describe, expect, it } from 'vitest';
import {
  JURISDICTION_LEVELS,
  computeDuplicateKey,
  detectDuplicates,
  diffVersions,
  evaluateRecordFlags,
  evaluateSourceFreshness,
  isOfficialSourceUrl,
  isSafeExternalUrl,
  validateDisclosureRecord,
} from './models.js';
import { DEFAULT_REFERENCE_DATE, INITIAL_DISCLOSURE_RECORDS } from './dataset.js';

function makeValidRecord(overrides = {}) {
  return {
    id: 'TEST-001',
    title: 'Sample Notice',
    issuingAuthority: 'Sample Directorate',
    jurisdiction: { level: 'state', code: 'ST-01', label: 'Sample State' },
    centreCode: 'ITI-01',
    centreName: 'Sample ITI',
    batchCode: 'BATCH-1',
    courseTitle: 'Electrician',
    sourceUrl: 'https://www.msde.gov.in/',
    publicationDate: '2026-10-01',
    effectiveDate: '2026-10-15',
    lastVerifiedAt: '2026-12-01T00:00:00Z',
    verificationStatus: 'verified',
    sourceReachable: true,
    sourceVersion: '1.0.0',
    dataLayer: 'official',
    batchStatus: 'scheduled',
    accessibilityFeatures: {
      stepFreeEntrance: 'confirmed',
    },
    grievanceChannel: { label: 'State desk' },
    ...overrides,
  };
}

describe('models — validation, provenance, duplicates, freshness, and diffs (#6099)', () => {
  it('accepts valid official records across all five jurisdiction tiers', () => {
    for (const level of JURISDICTION_LEVELS) {
      const result = validateDisclosureRecord(
        makeValidRecord({
          id: `TEST-${level}`,
          jurisdiction: { level, code: level.toUpperCase(), label: `${level} scope` },
        })
      );
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    }
  });

  it('rejects missing fields, invalid jurisdiction, unsafe URLs, and non-official verified sources', () => {
    const missing = validateDisclosureRecord({ id: 'BAD-1' });
    expect(missing.valid).toBe(false);
    expect(missing.errors.length).toBeGreaterThanOrEqual(5);

    const badJur = validateDisclosureRecord(
      makeValidRecord({ jurisdiction: { level: 'planetary', label: 'Invalid' } })
    );
    expect(badJur.valid).toBe(false);

    const jsUrl = validateDisclosureRecord(
      makeValidRecord({ sourceUrl: 'javascript:alert(1)' })
    );
    expect(jsUrl.valid).toBe(false);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('http://example.com')).toBe(false);

    const nonGovVerified = validateDisclosureRecord(
      makeValidRecord({ sourceUrl: 'https://example.com/notice' })
    );
    expect(nonGovVerified.valid).toBe(false);
    expect(isOfficialSourceUrl('https://example.com/notice')).toBe(false);
    expect(isOfficialSourceUrl('https://www.skillindiadigital.gov.in/')).toBe(true);
  });

  it('rejects lastVerifiedAt earlier than publicationDate and blocks user_note marked verified', () => {
    const badOrder = validateDisclosureRecord(
      makeValidRecord({
        publicationDate: '2026-12-10',
        lastVerifiedAt: '2026-12-01T00:00:00Z',
      })
    );
    expect(badOrder.valid).toBe(false);

    const badLayer = validateDisclosureRecord(
      makeValidRecord({ dataLayer: 'user_note', verificationStatus: 'verified' })
    );
    expect(badLayer.valid).toBe(false);
  });

  it('classifies source freshness windows deterministically including stale, unavailable, and incomplete', () => {
    expect(
      evaluateSourceFreshness(
        makeValidRecord({ lastVerifiedAt: '2026-12-01T00:00:00Z' }),
        DEFAULT_REFERENCE_DATE
      ).status
    ).toBe('fresh');

    expect(
      evaluateSourceFreshness(
        makeValidRecord({ lastVerifiedAt: '2026-08-01T00:00:00Z' }),
        DEFAULT_REFERENCE_DATE
      ).status
    ).toBe('review_due');

    expect(
      evaluateSourceFreshness(
        makeValidRecord({ lastVerifiedAt: '2026-04-01T00:00:00Z' }),
        DEFAULT_REFERENCE_DATE
      ).status
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        makeValidRecord({ sourceReachable: false }),
        DEFAULT_REFERENCE_DATE
      ).status
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        makeValidRecord({ lastVerifiedAt: 'not-a-date' }),
        DEFAULT_REFERENCE_DATE
      ).status
    ).toBe('incomplete');
  });

  it('detects potential duplicates separately from explicit version lineage', () => {
    const a = makeValidRecord({ id: 'DUP-A' });
    const b = makeValidRecord({ id: 'DUP-B' });
    expect(computeDuplicateKey(a)).toBe(computeDuplicateKey(b));

    const pairs = detectDuplicates([a, b]);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].classification).toBe('potential_duplicate');
    expect(pairs[0].needsReview).toBe(true);

    const datasetPairs = detectDuplicates(INITIAL_DISCLOSURE_RECORDS);
    const lineage = datasetPairs.find(
      (p) =>
        p.recordIds.includes('STA-SSM-2026-010') &&
        p.recordIds.includes('STA-SSM-2026-011')
    );
    expect(lineage?.classification).toBe('version_lineage');
    expect(lineage?.needsReview).toBe(false);

    const conflict = datasetPairs.find(
      (p) =>
        p.recordIds.includes('DIS-DSO-2026-021') &&
        p.recordIds.includes('DIS-DSO-2026-022')
    );
    expect(conflict?.classification).toBe('potential_duplicate');
    expect(conflict?.needsReview).toBe(true);
  });

  it('flags conflicting, superseded, stale, unavailable, and incomplete records accurately', () => {
    const byId = Object.fromEntries(INITIAL_DISCLOSURE_RECORDS.map((r) => [r.id, r]));

    expect(
      evaluateRecordFlags(byId['STA-SSM-2026-010'], INITIAL_DISCLOSURE_RECORDS, DEFAULT_REFERENCE_DATE)
        .flags.map((f) => f.code)
    ).toContain('superseded');

    expect(
      evaluateRecordFlags(byId['DIS-DSO-2026-021'], INITIAL_DISCLOSURE_RECORDS, DEFAULT_REFERENCE_DATE)
        .flags.map((f) => f.code)
    ).toContain('conflicting');

    expect(
      evaluateRecordFlags(byId['MUN-ULB-2026-031'], INITIAL_DISCLOSURE_RECORDS, DEFAULT_REFERENCE_DATE)
        .flags.map((f) => f.code)
    ).toContain('stale');

    expect(
      evaluateRecordFlags(byId['AGY-NSDC-2026-041'], INITIAL_DISCLOSURE_RECORDS, DEFAULT_REFERENCE_DATE)
        .flags.map((f) => f.code)
    ).toContain('unavailable');

    expect(
      evaluateRecordFlags(byId['AGY-NSDC-2026-042'], INITIAL_DISCLOSURE_RECORDS, DEFAULT_REFERENCE_DATE)
        .flags.map((f) => f.code)
    ).toContain('incomplete');
  });

  it('computes field-level diffs including accessibility feature changes', () => {
    const oldRec = INITIAL_DISCLOSURE_RECORDS.find((r) => r.id === 'STA-SSM-2026-010');
    const newRec = INITIAL_DISCLOSURE_RECORDS.find((r) => r.id === 'STA-SSM-2026-011');
    const diffs = diffVersions(oldRec, newRec);
    const fields = diffs.map((d) => d.field);
    expect(fields).toContain('batchStatus');
    expect(fields).toContain('sourceVersion');
    expect(fields).toContain('accessibility.accessibleWashroom');
  });
});
