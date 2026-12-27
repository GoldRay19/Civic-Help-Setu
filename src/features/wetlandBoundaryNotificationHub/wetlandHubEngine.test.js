import { describe, expect, it } from 'vitest';
import { HUB_REFERENCE_DATE, WETLAND_RECORDS } from './catalog';
import {
  isSafeOfficialUrl,
  sanitizePublicBoundaryRecord,
  scanRepresentationNotes,
} from './privacy';
import { getTranslationMeta } from './translations';
import {
  assessMapStatus,
  assessVerificationFreshness,
  buildConsultationTimeline,
  buildPrintableSummaryText,
  buildRevisionHistory,
  compareNotificationVersions,
  detectOverlappingWetlandNames,
  diffDaysUtc,
  evaluateSubmissionDeadline,
  filterWetlandRecords,
  getDefaultComparisonPair,
  getFilterOptions,
  parseIsoDateUtc,
  parseSurveyReferences,
  validateWetlandRecord,
} from './wetlandHubEngine';

describe('wetlandHubEngine catalog validation & jurisdiction rules', () => {
  it('validates every built-in wetland record and enforces HTTPS jurisdiction host allowlists', () => {
    for (const record of WETLAND_RECORDS) {
      const result = validateWetlandRecord(record);
      expect(result.errors, `Record ${record.id} validation errors`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('rejects unsafe URLs and disallowed hosts for a jurisdiction', () => {
    expect(isSafeOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialUrl('http://swak.kerala.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('https://user:pass@swak.kerala.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('https://evil.example.org/', ['swak.kerala.gov.in'])).toBe(false);
    expect(isSafeOfficialUrl('https://www.swak.kerala.gov.in/test.pdf', ['swak.kerala.gov.in'])).toBe(
      true,
    );

    const invalidRecord = structuredClone(WETLAND_RECORDS[0]);
    invalidRecord.versions[0].sourceUrl = 'https://tnswa.tn.gov.in/wrong-state.pdf';
    const check = validateWetlandRecord(invalidRecord);
    expect(check.valid).toBe(false);
    expect(check.errors.join(' ')).toContain('Kerala');
  });

  it('keeps official profiles clearly separated from illustrative demo records', () => {
    const realProfiles = WETLAND_RECORDS.filter((r) => !r.isIllustrativeDemo);
    expect(realProfiles.length).toBeGreaterThanOrEqual(3);
    for (const profile of realProfiles) {
      expect(profile.versions[0].noticeNumber).toBeNull();
      expect(profile.versions[0].submissionChannel.isPublished).toBe(false);
    }
  });
});

describe('parsing, date boundaries, and freshness', () => {
  it('parses valid ISO dates deterministically and rejects impossible calendar dates', () => {
    expect(parseIsoDateUtc('2026-12-27')).not.toBeNull();
    expect(parseIsoDateUtc('2026-02-30')).toBeNull();
    expect(parseIsoDateUtc('27-12-2026')).toBeNull();
    expect(diffDaysUtc('2026-12-27', '2027-01-02')).toBe(6);
  });

  it('parses unique survey references while ignoring placeholder text', () => {
    expect(
      parseSurveyReferences('S.No. 101/1, S.No. 102, S.No. 101/1, R.S. No. 45/B (split)'),
    ).toEqual(['S.No. 101/1', 'S.No. 102', 'R.S. No. 45/B']);
    expect(
      parseSurveyReferences('Verify survey references directly in official SWAK PDF.'),
    ).toEqual([]);
  });

  it('classifies freshness accurately at 90-day and 180-day boundaries', () => {
    expect(assessVerificationFreshness('2026-09-28', '2026-12-27').status).toBe('fresh'); // 90d
    expect(assessVerificationFreshness('2026-09-27', '2026-12-27').status).toBe('aging'); // 91d
    expect(assessVerificationFreshness('2026-06-30', '2026-12-27').status).toBe('aging'); // 180d
    expect(assessVerificationFreshness('2026-06-29', '2026-12-27').status).toBe('stale'); // 181d
    expect(assessVerificationFreshness(null, '2026-12-27').status).toBe('unknown');
    expect(assessVerificationFreshness('2027-02-01', '2026-12-27').status).toBe('unknown');
  });

  it('evaluates submission deadline boundaries (open, closing-soon, closing-today, closed, withdrawn)', () => {
    const base = {
      stage: 'draft',
      isWithdrawn: false,
      submissionDeadline: { rawText: 'Deadline test', deadlineDate: '2027-01-10', isExtended: false },
    };
    expect(evaluateSubmissionDeadline(base, '2026-12-27').status).toBe('open');
    expect(
      evaluateSubmissionDeadline(
        { ...base, submissionDeadline: { ...base.submissionDeadline, deadlineDate: '2027-01-02' } },
        '2026-12-27',
      ).status,
    ).toBe('closing-soon');
    expect(
      evaluateSubmissionDeadline(
        { ...base, submissionDeadline: { ...base.submissionDeadline, deadlineDate: '2026-12-27' } },
        '2026-12-27',
      ).status,
    ).toBe('closing-today');
    expect(
      evaluateSubmissionDeadline(
        { ...base, submissionDeadline: { ...base.submissionDeadline, deadlineDate: '2026-12-26' } },
        '2026-12-27',
      ).status,
    ).toBe('closed');
    expect(
      evaluateSubmissionDeadline({ ...base, stage: 'withdrawn', isWithdrawn: true }, '2026-12-27')
        .status,
    ).toBe('withdrawn');
  });
});

describe('filtering, overlapping names, revised maps, consultations, and history', () => {
  it('filters records by state, district, authority, stage, and survey query', () => {
    const opts = getFilterOptions(WETLAND_RECORDS, 'Kerala');
    expect(opts.districts).toEqual(['Alappuzha', 'Kollam']);

    const amended = filterWetlandRecords(WETLAND_RECORDS, { stage: 'amended' });
    expect(amended.map((r) => r.id)).toEqual(['demo-tn-cuddalore-vellar']);

    const bySurvey = filterWetlandRecords(WETLAND_RECORDS, { query: '107/3' });
    expect(bySurvey.map((r) => r.id)).toEqual(['demo-tn-cuddalore-vellar']);
  });

  it('detects overlapping wetland names across distinct districts and IDs', () => {
    const overlaps = detectOverlappingWetlandNames(WETLAND_RECORDS);
    expect(overlaps.has('demo-tn-cuddalore-vellar')).toBe(true);
    expect(overlaps.has('demo-tn-nagapattinam-vellar')).toBe(true);
    expect(overlaps.get('demo-tn-cuddalore-vellar')[0].district).toBe('Nagapattinam');
    expect(overlaps.has('kl-kollam-ashtamudi')).toBe(false);
  });

  it('flags missing, unreadable, and inconsistent map files accurately', () => {
    const vellar = WETLAND_RECORDS.find((r) => r.id === 'demo-tn-cuddalore-vellar');
    const vellarNag = WETLAND_RECORDS.find((r) => r.id === 'demo-tn-nagapattinam-vellar');
    const kuttanad = WETLAND_RECORDS.find((r) => r.id === 'demo-kl-alappuzha-kuttanad-pocket');

    expect(assessMapStatus(vellar.versions[2]).status).toBe('inconsistent');
    expect(assessMapStatus(vellarNag.versions[0]).status).toBe('missing');
    expect(assessMapStatus(kuttanad.versions[0]).status).toBe('unreadable');

    // Date mismatch between notice and map should also flag inconsistent
    const dateMismatch = structuredClone(vellar.versions[0]);
    dateMismatch.mapMetadata.publicationDate = '2026-09-20';
    expect(assessMapStatus(dateMismatch).status).toBe('inconsistent');
  });

  it('compares draft vs revised amended maps and detects survey/area/scale changes', () => {
    const vellar = WETLAND_RECORDS.find((r) => r.id === 'demo-tn-cuddalore-vellar');
    const pair = getDefaultComparisonPair(vellar);
    expect(pair).toEqual({
      baseVersionId: 'demo-vellar-cud-v1-draft',
      compareVersionId: 'demo-vellar-cud-v3-amended',
    });
    const diff = compareNotificationVersions(vellar.versions[0], vellar.versions[2]);
    expect(diff.area.deltaHectares).toBe(18.7);
    expect(diff.scale.changed).toBe(true);
    expect(diff.surveys.added).toContain('S.No. 105/1');
    expect(diff.surveys.added).toContain('S.No. 107/3');
    expect(diff.surveys.removed).toContain('S.No. 103/2');
    expect(diff.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('tracks changed consultation dates and withdrawn notice revision history', () => {
    const vellar = WETLAND_RECORDS.find((r) => r.id === 'demo-tn-cuddalore-vellar');
    const timeline = buildConsultationTimeline(vellar);
    expect(timeline.some((e) => e.hasDateChange && e.eventType === 'hearing-rescheduled')).toBe(
      true,
    );
    expect(timeline.some((e) => e.hasDateChange && e.eventType === 'deadline-extended')).toBe(true);

    const kuttanad = WETLAND_RECORDS.find((r) => r.id === 'demo-kl-alappuzha-kuttanad-pocket');
    const history = buildRevisionHistory(kuttanad);
    expect(history[0].isWithdrawn).toBe(true);
    expect(history[1].supersededByVersionId).toBe('demo-kuttanad-v2-withdrawn');
  });
});

describe('privacy safeguards, translations, and printable summary', () => {
  it('strips restricted ecological coordinate fields before public rendering', () => {
    const { sanitized, removedFields } = sanitizePublicBoundaryRecord({
      id: 'x',
      sensitiveCoordinates: '12.345678, 78.123456',
      nested: { nestingPoint: 'secret', ok: 'public' },
    });
    expect(removedFields).toEqual(expect.arrayContaining(['sensitiveCoordinates', 'nestingPoint']));
    expect(sanitized.sensitiveCoordinates).toBeUndefined();
    expect(sanitized.nested.nestingPoint).toBeUndefined();
    expect(sanitized.nested.ok).toBe('public');
  });

  it('flags high-precision coordinates, sensitive habitats, and PII in local notes', () => {
    const scan = scanRepresentationNotes(
      'Near nesting site at 11.43219, 79.87654 contact a@example.com 9876543210 1234 5678 9012',
    );
    expect(scan.hasWarnings).toBe(true);
    const codes = scan.findings.map((f) => f.code);
    expect(codes).toEqual(
      expect.arrayContaining(['high-precision-coordinates', 'sensitive-habitat', 'email', 'phone', 'id-number']),
    );
  });

  it('excludes private notes from printable summaries and reports translation review status', () => {
    const record = WETLAND_RECORDS.find((r) => r.id === 'demo-tn-cuddalore-vellar');
    const summary = buildPrintableSummaryText({
      record,
      version: record.versions[2],
      checkedCount: 4,
      totalChecklist: 7,
      referenceDate: HUB_REFERENCE_DATE,
      languageMeta: getTranslationMeta('hi'),
    });
    expect(summary).toContain('ILLUSTRATIVE DEMO');
    expect(summary).toContain('INCONSISTENT');
    expect(summary).toContain('Pending expert review');
    expect(summary).toContain('intentionally excluded');
  });
});
