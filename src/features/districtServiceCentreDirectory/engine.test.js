import { describe, it, expect } from 'vitest';
import {
  buildCorrectionDraft,
  buildFeedbackSummary,
  buildRoutingWorkflow,
  buildSourceFreshnessSummary,
  evaluateCentreQuality,
  evaluateFreshness,
  exportFeedbackToCsv,
  filterAndSortCentres,
  prepareFeedbackEntry,
} from './engine.js';
import { SERVICE_CENTRES, OFFICIAL_SOURCES } from './catalog.js';

describe('evaluateFreshness', () => {
  it('classifies verified, aging, stale, unavailable, invalid, and future dates accurately', () => {
    expect(evaluateFreshness('2026-12-01', '2026-12-28').status).toBe('verified');
    expect(evaluateFreshness('2026-09-01', '2026-12-28').status).toBe('aging');
    expect(evaluateFreshness('2026-05-01', '2026-12-28').status).toBe('stale');
    expect(evaluateFreshness(null, '2026-12-28').status).toBe('unavailable');
    expect(evaluateFreshness('not-a-date', '2026-12-28').status).toBe('incomplete');
    expect(evaluateFreshness('2027-02-01', '2026-12-28').status).toBe('incomplete');
  });

  it('handles exact 90-day and 180-day boundary conditions', () => {
    const ref = '2026-12-28';
    expect(evaluateFreshness('2026-09-29', ref).status).toBe('verified'); // 90 days
    expect(evaluateFreshness('2026-09-28', ref).status).toBe('aging'); // 91 days
    expect(evaluateFreshness('2026-07-01', ref).status).toBe('aging'); // 180 days
    expect(evaluateFreshness('2026-06-30', ref).status).toBe('stale'); // 181 days
  });
});

describe('evaluateCentreQuality', () => {
  it('surfaces conflicting, expired, incomplete, and unavailable transparency warnings', () => {
    const mh = SERVICE_CENTRES.find((c) => c.id === 'dsc-mh-aaplesarkar-channel');
    const mhQuality = evaluateCentreQuality(mh, '2026-12-28');
    expect(mhQuality.overallStatus).toBe('conflicting');
    expect(mhQuality.hasConflict).toBe(true);
    expect(mhQuality.transparencyWarnings.length).toBeGreaterThan(0);

    const tn = SERVICE_CENTRES.find((c) => c.id === 'dsc-tn-esevai');
    const tnQuality = evaluateCentreQuality(tn, '2026-12-28');
    expect(tnQuality.overallStatus).toBe('stale');
    expect(tnQuality.hasExpired).toBe(true);

    const br = SERVICE_CENTRES.find((c) => c.id === 'dsc-br-serviceonline');
    const brQuality = evaluateCentreQuality(br, '2026-12-28');
    expect(brQuality.overallStatus).toBe('unavailable');
    expect(brQuality.hasUnavailable).toBe(true);

    const ka = SERVICE_CENTRES.find((c) => c.id === 'dsc-ka-sevasindhu-channel');
    const kaQuality = evaluateCentreQuality(ka, '2026-12-28');
    expect(kaQuality.overallStatus).toBe('incomplete');
    expect(kaQuality.hasIncomplete).toBe(true);
  });
});

describe('filterAndSortCentres', () => {
  it('routes exact state match ahead of All-India CSC fallback', () => {
    const results = filterAndSortCentres({ stateCode: 'PB', referenceDate: '2026-12-28' });
    expect(results[0].id).toBe('dsc-pb-sewa-kendra');
    expect(results.some((c) => c.id === 'dsc-national-csc')).toBe(true);
  });

  it('filters strictly by confirmed accessibility feature without inventing availability', () => {
    const results = filterAndSortCentres({
      accessibilityRequired: ['braille_or_audio'],
      referenceDate: '2026-12-28',
    });
    expect(results).toHaveLength(0);
  });

  it('filters by quality status and search text', () => {
    const staleOnly = filterAndSortCentres({
      qualityFilter: 'stale',
      referenceDate: '2026-12-28',
    });
    expect(staleOnly.length).toBeGreaterThanOrEqual(2);
    expect(staleOnly.every((c) => c.quality.overallStatus === 'stale')).toBe(true);

    const search = filterAndSortCentres({
      searchQuery: 'Akshaya',
      referenceDate: '2026-12-28',
    });
    expect(search.map((c) => c.id)).toContain('dsc-kl-akshaya');
  });
});

describe('buildRoutingWorkflow', () => {
  it('returns jurisdiction-specific RTPS details, sources, checklist, and no live claim', () => {
    const plan = buildRoutingWorkflow({
      stateCode: 'MH',
      serviceId: 'revenue_certificates',
      referenceDate: '2026-12-28',
    });
    expect(plan.jurisdiction.code).toBe('MH');
    expect(plan.jurisdiction.rtpsActName).toContain('Maharashtra');
    expect(plan.isLiveIntegrated).toBe(false);
    expect(plan.checklistItems.length).toBeGreaterThan(0);
    expect(plan.followUpSteps).toHaveLength(4);
    expect(plan.officialSources.some((s) => s.id === 'src_mh_aaplesarkar')).toBe(true);
    expect(plan.warnings.length).toBeGreaterThan(0);
  });

  it('falls back cleanly to OTHER jurisdiction when stateCode is unknown', () => {
    const plan = buildRoutingWorkflow({
      stateCode: 'ZZ',
      serviceId: 'grievance_rti_help',
      referenceDate: '2026-12-28',
    });
    expect(plan.jurisdiction.code).toBe('OTHER');
    expect(plan.officialSources.some((s) => s.id === 'src_pgportal')).toBe(true);
  });

  it('adds warning when primary portal source verification is expired', () => {
    const plan = buildRoutingWorkflow({
      stateCode: 'TN',
      serviceId: 'revenue_certificates',
      referenceDate: '2026-12-28',
    });
    expect(plan.warnings.some((w) => w.includes('Expired / Stale') || w.includes('180 days'))).toBe(true);
  });
});

describe('buildSourceFreshnessSummary', () => {
  it('counts all source freshness buckets consistently', () => {
    const summary = buildSourceFreshnessSummary(OFFICIAL_SOURCES, '2026-12-28');
    const summed =
      summary.counts.verified +
      summary.counts.aging +
      summary.counts.stale +
      summary.counts.incomplete +
      summary.counts.unavailable;
    expect(summed).toBe(summary.counts.total);
    expect(summary.counts.stale).toBeGreaterThan(0);
    expect(summary.counts.unavailable).toBeGreaterThan(0);
  });
});

describe('prepareFeedbackEntry & buildFeedbackSummary', () => {
  it('rejects invalid masked references and short summaries', () => {
    const invalid = prepareFeedbackEntry({
      maskedReference: '9876543210',
      stateCode: 'KA',
      centreId: 'dsc-ka-sevasindhu-channel',
      categoryId: 'overcharging_receipt',
      outcomeTag: 'token_pending',
      visitDate: '2026-12-10',
      summary: 'short',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('redacts sensitive details and never marks entries officially confirmed', () => {
    const result = prepareFeedbackEntry({
      maskedReference: 'DSC-KA-2026-X1',
      stateCode: 'KA',
      centreId: 'dsc-ka-sevasindhu-channel',
      categoryId: 'overcharging_receipt',
      outcomeTag: 'token_pending',
      visitDate: '2026-12-10',
      summary: 'Operator: Ramesh asked phone 9876543210 and email test@example.com for receipt',
      feeObservedNote: 'OTP: 123456 requested',
      accessibilityNote: '12.97159, 77.59456',
    });
    expect(result.valid).toBe(true);
    expect(result.entry.officiallyConfirmed).toBe(false);
    expect(result.entry.summary).not.toContain('9876543210');
    expect(result.entry.summary).not.toContain('test@example.com');
    expect(result.entry.feeObservedNote).not.toContain('123456');
    expect(result.entry.accessibilityNote).not.toContain('12.97159');
    expect(result.redactedCount).toBeGreaterThanOrEqual(4);
  });

  it('builds descriptive summary with non-rating disclaimer', () => {
    const summary = buildFeedbackSummary([
      { categoryId: 'sla_delay', isIllustrativeSample: false },
      { categoryId: 'positive_service', isIllustrativeSample: true },
    ]);
    expect(summary.total).toBe(2);
    expect(summary.userEnteredCount).toBe(1);
    expect(summary.sampleCount).toBe(1);
    expect(summary.disclaimer).toMatch(/Not an official government performance rating/i);
  });
});

describe('buildCorrectionDraft & exportFeedbackToCsv', () => {
  it('rejects non-official URLs and short descriptions', () => {
    const bad = buildCorrectionDraft({
      issueType: 'broken_url',
      targetId: 'src_csc_gov',
      suggestedOfficialUrl: 'http://bit.ly/fake',
      description: 'too short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('neutralizes CSV formula payloads (CWE-1236)', () => {
    const csv = exportFeedbackToCsv([
      {
        maskedReference: 'DSC-1',
        stateCode: 'KA',
        centreId: 'dsc-ka-sevasindhu-channel',
        categoryId: 'other_observation',
        outcomeTag: 'unknown_unavailable',
        visitDate: '2026-12-01',
        summary: '=CMD|\' /C calc\'!A0',
        feeObservedNote: '+SUM(A1:A2)',
        accessibilityNote: '@danger',
        isIllustrativeSample: false,
      },
    ]);
    expect(csv).toContain(`"'=CMD`);
    expect(csv).toContain(`"'+SUM(A1:A2)"`);
    expect(csv).toContain(`"'@danger"`);
    expect(csv).toContain('"NO"');
  });
});
