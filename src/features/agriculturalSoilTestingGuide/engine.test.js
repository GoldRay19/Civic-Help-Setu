import { describe, it, expect } from 'vitest';
import {
  OFFICIAL_SOURCES,
  REGIONAL_LAB_DIRECTORY,
  SYNTHETIC_RESULT_PRESETS,
  SYNTHETIC_SAMPLE_TRACKS,
} from './catalog.js';
import {
  auditSources,
  buildPrepSheetMarkdown,
  buildSamplingPlan,
  buildTrackerCsv,
  checkAgronomicDosageGuardrail,
  computeTrackerSummary,
  convertMassFractionNotation,
  evaluateResultReport,
  evaluateSoilReading,
  evaluateSourceFreshness,
  filterDirectory,
} from './engine.js';

describe('source freshness and stale/unavailable source handling', () => {
  it('classifies fresh, review_due_soon, stale, archived, unavailable, and missing_provenance sources', () => {
    const fresh = OFFICIAL_SOURCES.find((s) => s.id === 'src-shc-portal');
    const dueSoon = OFFICIAL_SOURCES.find((s) => s.id === 'src-dafw-main');
    const stale = OFFICIAL_SOURCES.find((s) => s.id === 'src-farmers-portal-stale');
    const archived = OFFICIAL_SOURCES.find((s) => s.id === 'src-shc-v1-archived');
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'src-legacy-http-unavailable');

    expect(evaluateSourceFreshness(fresh, '2026-12-29').status).toBe('fresh');
    expect(evaluateSourceFreshness(dueSoon, '2026-12-29').status).toBe('review_due_soon');
    expect(evaluateSourceFreshness(stale, '2026-12-29').status).toBe('stale');
    expect(evaluateSourceFreshness(archived, '2026-12-29').status).toBe('archived');

    const unavailRes = evaluateSourceFreshness(unavailable, '2026-12-29');
    expect(unavailRes.status).toBe('unavailable');
    expect(unavailRes.safeUrl).toBe('');
    expect(unavailRes.warning).toMatch(/withheld/i);

    expect(evaluateSourceFreshness(null, '2026-12-29').status).toBe('missing_provenance');
    expect(
      evaluateSourceFreshness(
        { title: 'Bad HTTP', authority: 'Test', jurisdiction: 'X', url: 'http://soil.gov.in/', lastVerifiedDate: '2026-12-29' },
        '2026-12-29'
      ).status
    ).toBe('missing_provenance');
    expect(
      evaluateSourceFreshness(
        { title: 'Future Date', authority: 'Test', jurisdiction: 'X', url: 'https://soilhealth.dac.gov.in/', lastVerifiedDate: '2027-03-01' },
        '2026-12-29'
      ).status
    ).toBe('missing_provenance');
  });

  it('audits the entire catalog and counts attention items accurately', () => {
    const audit = auditSources(OFFICIAL_SOURCES, '2026-12-29');
    expect(audit.counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(audit.counts.fresh).toBeGreaterThan(10);
    expect(audit.counts.review_due_soon).toBeGreaterThanOrEqual(1);
    expect(audit.counts.stale).toBeGreaterThanOrEqual(2);
    expect(audit.counts.archived).toBeGreaterThanOrEqual(1);
    expect(audit.counts.unavailable).toBeGreaterThanOrEqual(1);
    expect(audit.needsAttentionCount).toBe(
      audit.counts.review_due_soon +
        audit.counts.stale +
        audit.counts.archived +
        audit.counts.unavailable +
        audit.counts.missing_provenance
    );
  });
});

describe('multi-state laboratory directory filtering', () => {
  it('returns selected state routes plus national routes without hard-coding one locality', () => {
    const ka = filterDirectory({ stateCode: 'KA' }, REGIONAL_LAB_DIRECTORY);
    expect(ka.isEmpty).toBe(false);
    expect(ka.items.some((i) => i.stateCode === 'KA')).toBe(true);
    expect(ka.items.some((i) => i.stateCode === 'ALL')).toBe(true);
    expect(ka.items.some((i) => i.stateCode === 'TN')).toBe(false);
  });

  it('filters synthetic sample illustrations separately from official department routes', () => {
    const syntheticOnly = filterDirectory({ recordType: 'synthetic_sample_lab' });
    expect(syntheticOnly.items.length).toBeGreaterThanOrEqual(2);
    expect(syntheticOnly.items.every((i) => i.isSyntheticSample === true)).toBe(true);

    const officialOnly = filterDirectory({ recordType: 'official_route' });
    expect(officialOnly.items.every((i) => i.isSyntheticSample === false)).toBe(true);
  });

  it('returns helpful empty state with national fallback routes on no match', () => {
    const empty = filterDirectory({ districtQuery: 'NonexistentZzzDistrict999' });
    expect(empty.isEmpty).toBe(true);
    expect(empty.emptyStateMessage).toMatch(/No directory entries/i);
    expect(empty.fallbackRoutes.length).toBeGreaterThanOrEqual(1);
  });
});

describe('composite soil sampling planner', () => {
  it('calculates 1 bag for 1 ha uniform seasonal plot and 3 horizon bags for orchard profile', () => {
    const seasonal = buildSamplingPlan({
      profileId: 'shallow_seasonal',
      plotAreaHectares: 1,
      uniformAppearance: true,
      recentFertilizerDays: 60,
    });
    expect(seasonal.recommendedCompositeBags).toBe(1);
    expect(seasonal.totalWeightGrams).toBe(500);
    expect(seasonal.warnings).toHaveLength(0);

    const orchard = buildSamplingPlan({
      profileId: 'orchard_plantation',
      plotAreaHectares: 1,
      uniformAppearance: false,
      hasProblemPatches: true,
      recentFertilizerDays: 10,
    });
    expect(orchard.recommendedCompositeBags).toBe(5);
    expect(orchard.warnings.length).toBe(4);
  });
});

describe('non-prescriptive result interpreter and safeguards', () => {
  it('handles missing values, invalid numbers, missing units, incompatible units, and anomalies', () => {
    expect(evaluateSoilReading({ parameterId: 'ph', value: '', unit: 'pH' }).status).toBe(
      'missing_value'
    );
    expect(evaluateSoilReading({ parameterId: 'ph', value: 'abc', unit: 'pH' }).status).toBe(
      'invalid_value'
    );
    expect(evaluateSoilReading({ parameterId: 'oc', value: '0.62', unit: '' }).status).toBe(
      'missing_unit'
    );
    expect(evaluateSoilReading({ parameterId: 'ec', value: '1200', unit: 'µS/cm' }).status).toBe(
      'unit_mismatch'
    );
    expect(evaluateSoilReading({ parameterId: 'zn', value: '95', unit: 'ppm' }).status).toBe(
      'plausibility_warning'
    );
    expect(evaluateSoilReading({ parameterId: 'unknown', value: '5', unit: 'ppm' }).status).toBe(
      'unknown_parameter'
    );
  });

  it('evaluates normal SHC bands accurately and preserves mg/kg equivalence for micronutrients', () => {
    expect(evaluateSoilReading({ parameterId: 'ph', value: '7.1', unit: 'pH' }).status).toBe(
      'neutral'
    );
    expect(evaluateSoilReading({ parameterId: 'n', value: '240', unit: 'kg/ha' }).status).toBe(
      'low'
    );
    expect(evaluateSoilReading({ parameterId: 'fe', value: '6.2', unit: 'mg/kg' }).status).toBe(
      'sufficient'
    );
    expect(evaluateSoilReading({ parameterId: 'zn', value: '0.4', unit: 'ppm' }).status).toBe(
      'deficient'
    );
  });

  it('allows only mg/kg <-> ppm equivalence and refuses kg/ha conversion', () => {
    expect(convertMassFractionNotation('4.5', 'mg/kg', 'ppm')).toMatchObject({
      ok: true,
      value: 4.5,
      unit: 'ppm',
    });
    expect(convertMassFractionNotation('240', 'kg/ha', 'ppm').ok).toBe(false);
    expect(convertMassFractionNotation('0.5', '%', 'ppm').ok).toBe(false);
    expect(convertMassFractionNotation('abc', 'mg/kg', 'ppm').ok).toBe(false);
  });

  it('blocks generic chemical fertilizer dosage requests and directs to local experts', () => {
    const blocked = checkAgronomicDosageGuardrail('How much urea kg per acre should I apply?');
    expect(blocked.blocked).toBe(true);
    expect(blocked.matchedTerms).toContain('urea');
    expect(blocked.referralSteps.some((s) => s.includes('1800-180-1551'))).toBe(true);

    const safe = checkAgronomicDosageGuardrail('What does soil electrical conductivity mean?');
    expect(safe.blocked).toBe(false);
  });

  it('summarizes synthetic anomaly preset with questions for local experts', () => {
    const preset = SYNTHETIC_RESULT_PRESETS[1];
    const summary = evaluateResultReport(preset.readings, preset);
    expect(summary.summary.missingUnitCount).toBe(1);
    expect(summary.summary.missingValueCount).toBe(1);
    expect(summary.summary.plausibilityWarningCount).toBe(1);
    expect(summary.expertQuestions.length).toBeGreaterThanOrEqual(4);
    expect(summary.disclaimer).toMatch(/NOT substitute for local expert advice/i);
  });
});

describe('sample tracking summary and privacy-safe exports', () => {
  it('flags follow-up prompts without claiming SLA breaches and masks references', () => {
    const tracker = computeTrackerSummary(SYNTHETIC_SAMPLE_TRACKS, '2026-12-29');
    expect(tracker.total).toBe(3);
    expect(tracker.followUpPromptCount).toBe(1);
    const awaiting = tracker.enriched.find((s) => s.id === 'SYN-ST-2026-001');
    expect(awaiting.followUpDue).toBe(true);
    expect(awaiting.followUpNote).toMatch(/not a guaranteed SLA breach/i);
    expect(awaiting.maskedReference).toBe('••••0041');
  });

  it('produces formula-safe, redacted CSV and Markdown preparation sheets', () => {
    const risky = [
      {
        id: 'TEST-1',
        isSyntheticSample: false,
        fieldLabel: '=HYPERLINK("http://evil") Plot',
        stateCode: 'MH',
        district: 'Sample Block',
        labCategory: 'district_stl',
        cropProfileId: 'shallow_seasonal',
        referenceCode: 'LAB987654',
        collectionDate: '2026-12-20',
        submissionDate: '2026-12-21',
        expectedDays: 14,
        stage: 'submitted',
        submissionChannel: 'Counter',
        notes: 'Call 9876543210 or mail farmer@example.com',
      },
    ];
    const csv = buildTrackerCsv(risky);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"") Plot"`);
    expect(csv).not.toContain('9876543210');
    expect(csv).not.toContain('farmer@example.com');
    expect(csv).not.toContain('LAB987654');
    expect(csv).toContain('•••••7654');

    const md = buildPrepSheetMarkdown({
      selectedStateCode: 'MH',
      samplingPlan: buildSamplingPlan({ profileId: 'shallow_seasonal', plotAreaHectares: 1 }),
      samples: risky,
      reportSummary: evaluateResultReport(SYNTHETIC_RESULT_PRESETS[0].readings, SYNTHETIC_RESULT_PRESETS[0]),
      referenceDate: '2026-12-29',
    });
    expect(md).toContain('https://soilhealth.dac.gov.in/');
    expect(md).toContain('Not an official government submission');
    expect(md).not.toContain('9876543210');
    expect(md).not.toContain('LAB987654');
  });
});
