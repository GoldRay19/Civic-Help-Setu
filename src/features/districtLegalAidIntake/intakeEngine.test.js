import { describe, expect, it } from 'vitest';
import { JURISDICTIONS, SAMPLE_INTAKE_CASES } from './catalog.js';
import {
  buildExportPayload,
  buildExportText,
  computeStageStatuses,
  detectSourceConflicts,
  filterItems,
  getAnnotatedSources,
  getGuidanceVersionSummary,
  partitionRecordsByClass,
  toggleStageCompletion,
  validateSourceRecord,
} from './intakeEngine.js';

describe('districtLegalAidIntake engine (#5449)', () => {
  it('validates verified, stale, missing, invalid-url, and unavailable source records', () => {
    const verified = validateSourceRecord(
      {
        id: 's1',
        title: 'NALSA Legal Aid',
        url: 'https://nalsa.gov.in/legal-aid/',
        jurisdiction: 'national',
        version: '2026.2',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-12-20',
        status: 'verified',
      },
      '2026-12-25',
    );
    expect(verified.overallStatus).toBe('verified');
    expect(verified.flags).toEqual([]);

    const stale = validateSourceRecord(
      {
        id: 's2',
        title: 'Tele-Law',
        url: 'https://www.tele-law.in/',
        jurisdiction: 'national',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-08-01',
        status: 'verified',
      },
      '2026-12-25',
    );
    expect(stale.overallStatus).toBe('stale');
    expect(stale.flags).toContain('stale');

    const missing = validateSourceRecord({ id: 's3', title: 'Incomplete circular' }, '2026-12-25');
    expect(missing.overallStatus).toBe('missing');
    expect(missing.missingFields).toEqual(
      expect.arrayContaining(['url', 'jurisdiction', 'effectiveDate', 'lastVerifiedDate']),
    );

    const unavailable = validateSourceRecord(
      {
        id: 's4',
        title: 'Mirror',
        url: 'https://kerala.nalsa.gov.in/clinics/',
        jurisdiction: 'kl',
        effectiveDate: '2026-04-15',
        lastVerifiedDate: '2026-12-20',
        status: 'unavailable',
      },
      '2026-12-25',
    );
    expect(unavailable.overallStatus).toBe('unavailable');
  });

  it('detects conflicting sources sharing the same jurisdiction and slot', () => {
    const sources = detectSourceConflicts([
      validateSourceRecord({
        id: 'a',
        slot: 'state_directory',
        title: 'Portal A',
        url: 'https://maharashtra.nalsa.gov.in/contact-us/',
        jurisdiction: 'mh',
        version: '2026.1',
        effectiveDate: '2026-06-01',
        lastVerifiedDate: '2026-12-24',
      }),
      validateSourceRecord({
        id: 'b',
        slot: 'state_directory',
        title: 'Portal B',
        url: 'https://legalservices.maharashtra.gov.in/',
        jurisdiction: 'mh',
        version: '2026.0',
        effectiveDate: '2025-11-15',
        lastVerifiedDate: '2026-12-24',
      }),
    ]);

    expect(sources[0].flags).toContain('conflicting');
    expect(sources[1].flags).toContain('conflicting');
    expect(sources[0].overallStatus).toBe('conflicting');
  });

  it('surfaces real flags in built-in Maharashtra and Kerala jurisdiction configs', () => {
    const mh = getAnnotatedSources('mh', { referenceDate: '2026-12-25' });
    expect(mh.some((s) => s.flags.includes('conflicting'))).toBe(true);
    expect(mh.some((s) => s.flags.includes('missing'))).toBe(true);
    expect(mh.some((s) => s.flags.includes('stale'))).toBe(true);

    const kl = getAnnotatedSources('kl', { referenceDate: '2026-12-25' });
    expect(kl.some((s) => s.overallStatus === 'unavailable')).toBe(true);

    const versionSummary = getGuidanceVersionSummary('dl');
    expect(versionSummary.currentVersion).toBe('2026.2');
    expect(versionSummary.previousVersion).toBe('2026.1');
  });

  it('tracks workflow stage readiness transitions and unmet dependencies', () => {
    const initial = computeStageStatuses([]);
    expect(initial.completed).toBe(0);
    expect(initial.stages[0].readiness).toBe('ready');
    expect(initial.stages[1].readiness).toBe('blocked_by_dependency');

    const updatedIds = toggleStageCompletion([], 'initial-enquiry');
    const afterStep1 = computeStageStatuses(updatedIds);
    expect(afterStep1.completed).toBe(1);
    expect(afterStep1.stages[1].readiness).toBe('ready');
    expect(afterStep1.nextRecommendedStage?.id).toBe('eligibility-doc-check');

    const revertedIds = toggleStageCompletion(updatedIds, 'initial-enquiry');
    expect(revertedIds).toEqual([]);
  });

  it('separates official data, resident observations, and private notes in partitioning and exports', () => {
    const sample = {
      ...SAMPLE_INTAKE_CASES[0],
      rawReference: 'DLSA/PUN/2026/0482',
      privateNotes: [{ id: 'p1', date: '2026-12-20', text: 'PRIVATE-SECRET-REMINDER otp 123456' }],
    };

    const partitioned = partitionRecordsByClass(sample);
    expect(partitioned.official.length).toBeGreaterThan(0);
    expect(partitioned.observations.length).toBeGreaterThan(0);
    expect(partitioned.privateNotes.length).toBe(1);

    const maskedText = buildExportText({
      caseRecord: sample,
      jurisdictionConfig: JURISDICTIONS.mh,
      sources: getAnnotatedSources('mh'),
    });
    expect(maskedText).toContain('Masked by default');
    expect(maskedText).not.toContain('0482');
    expect(maskedText).not.toContain('PRIVATE-SECRET-REMINDER');
    expect(maskedText).toContain('Excluded by default');

    const withNotes = buildExportPayload({
      caseRecord: sample,
      jurisdictionConfig: JURISDICTIONS.mh,
      sources: [],
      includePrivateNotes: true,
    });
    expect(withNotes.privateNotesIncluded).toBe(true);
    expect(withNotes.privateNotes[0].summary).not.toContain('123456');
    expect(withNotes.privateNotes[0].summary).toContain('[REDACTED-OTP]');
  });

  it('filters records accurately by query and flag facet', () => {
    const sources = getAnnotatedSources('mh', { referenceDate: '2026-12-25' });
    const conflicts = filterItems(sources, '', { flag: 'conflicting' });
    expect(conflicts.length).toBeGreaterThanOrEqual(2);
    const none = filterItems(sources, 'zz-nonexistent-term-999');
    expect(none).toEqual([]);
  });
});
