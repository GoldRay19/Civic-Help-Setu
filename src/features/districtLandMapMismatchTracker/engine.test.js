import { describe, expect, it, vi } from 'vitest';
import { OFFICIAL_SOURCES, SAMPLE_CASES, STATE_PROFILES } from './catalog.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import {
  appendCaseMilestone,
  compareAreaMeasurements,
  computeSurveyCaseProgress,
  createLocalSurveyCase,
  evaluateSourceFreshness,
  exportCaseAsPlainText,
  exportCasePackageAsJson,
  exportCasesAsCsv,
  getEnrichedSources,
  resolveDiscrepancyWorkflow,
  summarizeSourcesHealth,
} from './engine.js';
import { validateOfficialSource } from './schema.js';

describe('catalog provenance & source freshness engine (#6453)', () => {
  it('ensures every official source record satisfies schema and HTTPS constraints', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateOfficialSource(source);
      expect(check.valid, `${source.id}: ${check.errors.join(', ')}`).toBe(true);
    }
  });

  it('detects stale (>180 days), unavailable, conflicting, and incomplete sources accurately', () => {
    const wb = OFFICIAL_SOURCES.find((s) => s.id === 'src-wb-banglarbhumi');
    const od = OFFICIAL_SOURCES.find((s) => s.id === 'src-od-bhulekh-unavailable');
    const dl = OFFICIAL_SOURCES.find((s) => s.id === 'src-dl-revenue-conflict');
    const incomplete = OFFICIAL_SOURCES.find(
      (s) => s.id === 'src-district-survey-incomplete-example'
    );
    const dolr = OFFICIAL_SOURCES.find((s) => s.id === 'src-dolr-dilrmp');

    expect(evaluateSourceFreshness(wb, '2026-12-29').status).toBe('stale');
    expect(evaluateSourceFreshness(od, '2026-12-29').status).toBe('unavailable');
    expect(evaluateSourceFreshness(dl, '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceFreshness(incomplete, '2026-12-29').status).toBe('incomplete');
    expect(evaluateSourceFreshness(dolr, '2026-12-29').status).toBe('verified');

    const health = summarizeSourcesHealth('2026-12-29');
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.stale).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
  });

  it('filters sources by state, tier, status, and search text', () => {
    const maharashtra = getEnrichedSources({ stateId: 'maharashtra' });
    expect(maharashtra.some((s) => s.id === 'src-mh-emojni')).toBe(true);
    expect(maharashtra.some((s) => s.id === 'src-dolr-dilrmp')).toBe(true);

    const unavailableOnly = getEnrichedSources({ statusFilter: 'unavailable' });
    expect(unavailableOnly.map((s) => s.id)).toContain('src-od-bhulekh-unavailable');

    const empty = getEnrichedSources({ query: 'nonexistent-portal-xyz-999' });
    expect(empty).toHaveLength(0);
  });
});

describe('multi-jurisdiction discrepancy workflow & case tracking (#6453)', () => {
  it('routes state, locality tier, department track, and generic fallback without guessing uncurated rules', () => {
    const mh = resolveDiscrepancyWorkflow({
      stateId: 'maharashtra',
      localityTier: 'urban_city_survey',
      departmentTrack: 'revenue_tehsil',
      discrepancyType: 'missing_subdivision_line',
    });
    expect(mh.isGenericFallback).toBe(false);
    expect(mh.requiredCopies.map((c) => c.id)).toContain('copy_fmb_tippan');
    expect(mh.warnings.some((w) => w.includes('City Survey (CTS)'))).toBe(true);
    expect(mh.nonOwnershipNotice).toContain('does NOT verify land title');

    const fallback = resolveDiscrepancyWorkflow({
      stateId: 'other_state_ut',
      localityTier: 'forest_riverine_fringe',
      departmentTrack: 'district_collectorate',
    });
    expect(fallback.isGenericFallback).toBe(true);
    expect(fallback.warnings.some((w) => w.includes('Generic State/UT fallback'))).toBe(true);
    expect(fallback.warnings.some((w) => w.includes('joint demarcation'))).toBe(true);
  });

  it('handles every configured state profile cleanly', () => {
    for (const stateId of Object.keys(STATE_PROFILES)) {
      const result = resolveDiscrepancyWorkflow({ stateId });
      expect(result.state.name).toBeTruthy();
      expect(result.escalationLadder.length).toBe(4);
      expect(result.relevantSources.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('computes factual area variance cleanly with non-determination labels', () => {
    const result = compareAreaMeasurements({
      unit: 'hectares',
      textualArea: '1.20',
      mapArea: '1.08',
      observedFieldArea: '1.14',
    });
    expect(result.valid).toBe(true);
    expect(result.diffTextVsMap).toBe(-0.12);
    expect(result.pctTextVsMap).toBe(-10);
    expect(result.diffTextVsField).toBe(-0.06);
    expect(result.statusLabel).toContain('Not a Legal or Survey Determination');
  });

  it('creates cases, appends sorted milestones, computes progress, and masks exports', () => {
    const created = createLocalSurveyCase({
      shortLabel: 'Plot Variance Check',
      stateId: 'karnataka',
      localityTier: 'rural_revenue_village',
      departmentTrack: 'survey_settlement',
      discrepancyType: 'area_mismatch_ror_vs_map',
      surveyStage: 'application_and_fee',
      districtAreaHint: 'Sample Taluk North',
      referenceInput: 'MOJINI-2026-4451',
      appliedDate: '2026-12-01',
      nextActionDate: '2026-12-28',
      completedCheckIds: ['copy_ror', 'copy_fmb_tippan'],
      notes: 'Call 9876543210 if Survey No. 45/2 needs check.',
      noPersonalDataConfirmed: true,
    });
    expect(created.valid).toBe(true);
    expect(created.redactedCategories).toContain('phone number');
    expect(created.entry.maskedReference).toBe('[MASKED_REF:***51]');
    expect(created.entry.notes).not.toContain('9876543210');

    const withMilestone = appendCaseMilestone(created.entry, {
      date: '2026-12-12',
      category: 'fee_receipt',
      summary: 'Paid prescribed survey challan at Nadakacheri.',
    });
    expect(withMilestone.valid).toBe(true);
    expect(withMilestone.updatedCase.chronology).toHaveLength(1);

    const progress = computeSurveyCaseProgress(withMilestone.updatedCase);
    expect(progress.currentStageOrder).toBe(2);
    expect(progress.copiesDone).toBe(2);

    const workflow = resolveDiscrepancyWorkflow({ stateId: 'karnataka' });
    const jsonExport = exportCasePackageAsJson({
      caseRecord: withMilestone.updatedCase,
      workflow,
    });
    expect(jsonExport).not.toContain('MOJINI-2026-4451');
    expect(jsonExport).toContain('[MASKED_REF:***51]');
    expect(jsonExport).toContain('does NOT verify land title');

    const csvExport = exportCasesAsCsv([
      { ...withMilestone.updatedCase, shortLabel: '=FORMULA()' },
    ]);
    expect(csvExport).toContain("'=FORMULA()");
    expect(csvExport).not.toContain('MOJINI-2026-4451');

    const txtExport = exportCaseAsPlainText({
      caseRecord: SAMPLE_CASES[0],
      workflow,
    });
    expect(txtExport).toContain('SYNTHETIC TRAINING EXAMPLE');
  });

  it('falls back safely to in-memory storage when localStorage throws', () => {
    clearTrackerState();
    const fakeWindow = {
      localStorage: {
        setItem: vi.fn(() => {
          throw new Error('QuotaExceededError');
        }),
        getItem: vi.fn(() => null),
        removeItem: vi.fn(),
      },
    };
    vi.stubGlobal('window', fakeWindow);
    try {
      const saveResult = saveTrackerState({
        stateId: 'kerala',
        userCases: [
          {
            id: 'mem-1',
            shortLabel: 'Memory Fallback Case Survey 101',
            notes: 'Phone 9876543210 stripped in memory fallback too.',
            noPersonalDataConfirmed: true,
          },
        ],
      });
      expect(saveResult).toEqual({ persisted: false, backend: 'memory' });
      const loaded = loadTrackerState();
      expect(loaded.stateId).toBe('kerala');
      expect(loaded.userCases[0].notes).not.toContain('9876543210');
      expect(loaded.userCases[0].shortLabel).toContain('[REDACTED_LAND_REF]');
    } finally {
      clearTrackerState();
      vi.unstubAllGlobals();
    }
  });
});
