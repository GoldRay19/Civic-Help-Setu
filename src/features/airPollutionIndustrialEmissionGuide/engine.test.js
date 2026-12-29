import { describe, expect, it } from 'vitest';
import {
  buildComplaintDraftText,
  buildCorrectionReportDraft,
  classifyMonitoringEvidence,
  createFollowUpEntry,
  evaluateSourceFreshness,
  exportFollowUpAsCsv,
  exportFollowUpAsJson,
  getEnrichedSources,
  resolveRegulatorRoute,
  summarizeSourcesHealth,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('flags verified, stale, unavailable, conflicting, expired, superseded, missing date, and future date', () => {
    expect(evaluateSourceFreshness(null).status).toBe('missing');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2026-12-01', dataStatus: 'verified' },
        '2026-12-29'
      ).status
    ).toBe('verified');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://www.uppcb.com/', lastVerifiedDate: '2026-03-10', dataStatus: 'verified' },
        '2026-12-29'
      ).status
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: '', lastVerifiedDate: '2026-12-29', dataStatus: 'verified' },
        '2026-12-29'
      ).status
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2026-12-29', dataStatus: 'conflicting' },
        '2026-12-29'
      ).status
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2026-12-29', dataStatus: 'expired' },
        '2026-12-29'
      ).status
    ).toBe('expired');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '', dataStatus: 'verified' },
        '2026-12-29'
      ).status
    ).toBe('incomplete');

    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2027-02-01', dataStatus: 'verified' },
        '2026-12-29'
      ).status
    ).toBe('incomplete');
  });

  it('summarizes source health across catalog including edge cases', () => {
    const all = getEnrichedSources('2026-12-29');
    const summary = summarizeSourcesHealth(all);
    expect(summary.total).toBe(all.length);
    expect(summary.stale).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.needsCaution).toBeGreaterThanOrEqual(3);
  });
});

describe('resolveRegulatorRoute', () => {
  it('routes Delhi always under CAQM NCR override', () => {
    const route = resolveRegulatorRoute({ stateId: 'delhi', inNcrZone: false });
    expect(route.isNcrActive).toBe(true);
    expect(route.linkedSources.some((s) => s.id === 'src-caqm')).toBe(true);
    expect(route.primaryAuthority).toContain('DPCC');
  });

  it('applies CAQM toggle for eligible states like Haryana', () => {
    const nonNcr = resolveRegulatorRoute({ stateId: 'haryana', inNcrZone: false });
    const ncr = resolveRegulatorRoute({ stateId: 'haryana', inNcrZone: true });
    expect(nonNcr.isNcrActive).toBe(false);
    expect(ncr.isNcrActive).toBe(true);
  });

  it('triggers emergency 112 routing for chemical gas release or acute symptoms', () => {
    const route = resolveRegulatorRoute({
      stateId: 'gujarat',
      emissionCategory: 'chemical_gas_release',
    });
    expect(route.isEmergency).toBe(true);
    expect(route.primaryAuthority).toContain('112');

    const symptomsRoute = resolveRegulatorRoute({
      stateId: 'maharashtra',
      emissionCategory: 'stack_plume',
      hasAcuteSymptoms: true,
    });
    expect(symptomsRoute.isEmergency).toBe(true);
  });

  it('routes open waste burning to ULB/estate + SPCB and OCEMS gaps to RTI/CPCB', () => {
    const waste = resolveRegulatorRoute({
      stateId: 'karnataka',
      emissionCategory: 'open_industrial_waste',
    });
    expect(waste.primaryAuthority).toContain('Urban Local Body');

    const ocems = resolveRegulatorRoute({
      stateId: 'tamil_nadu',
      emissionCategory: 'monitoring_disclosure_gap',
      facilityScale: 'red_17_category',
    });
    expect(ocems.primaryAuthority).toContain('OCEMS');
    expect(ocems.linkedSources.some((s) => s.id === 'src-cpcb-ocems')).toBe(true);
  });

  it('handles generic fallback state without inventing portal details', () => {
    const route = resolveRegulatorRoute({ stateId: 'other_state_ut' });
    expect(route.state.id).toBe('other_state_ut');
    expect(route.routingNotes.some((n) => n.includes('missing'))).toBe(true);
  });
});

describe('classifyMonitoringEvidence', () => {
  it('never marks visual plumes or low-cost sensors as verified violations', () => {
    const visual = classifyMonitoringEvidence({
      sourceType: 'visual_plume',
      qualityState: 'valid_calibrated',
    });
    expect(visual.valid).toBe(true);
    expect(visual.outcome).toBe('observation_only');
    expect(visual.isVerifiedViolation).toBe(false);

    const lowCostRepeated = classifyMonitoringEvidence({
      sourceType: 'low_cost_sensor',
      qualityState: 'uncalibrated_or_indicative',
      readingValue: 220,
      pollutant: 'PM2.5',
      repeatedPattern: true,
    });
    expect(lowCostRepeated.outcome).toBe('indicative_signal');
    expect(lowCostRepeated.isVerifiedViolation).toBe(false);
    expect(lowCostRepeated.ambientContextNote).toContain('NAAQS 2009');
  });

  it('flags offline, stale, conflicting, or missing metadata as data gaps', () => {
    for (const qualityState of [
      'maintenance_or_offline',
      'missing_metadata',
      'conflicting_readings',
      'stale_expired',
    ]) {
      const result = classifyMonitoringEvidence({
        sourceType: 'ocems_stack',
        qualityState,
      });
      expect(result.outcome).toBe('data_gap_or_conflict');
      expect(result.isVerifiedViolation).toBe(false);
    }
  });

  it('distinguishes show-cause notices from final regulator-documented findings', () => {
    const showCause = classifyMonitoringEvidence({
      sourceType: 'official_inspection_report',
      qualityState: 'valid_calibrated',
      officialOrderConfirmed: true,
      isShowCauseOnly: true,
    });
    expect(showCause.outcome).toBe('indicative_signal');
    expect(showCause.isVerifiedViolation).toBe(false);

    const finalOrder = classifyMonitoringEvidence({
      sourceType: 'official_inspection_report',
      qualityState: 'valid_calibrated',
      officialOrderConfirmed: true,
      isShowCauseOnly: false,
    });
    expect(finalOrder.outcome).toBe('regulator_verified_violation');
    expect(finalOrder.isVerifiedViolation).toBe(true);
  });

  it('returns validation errors for invalid inputs', () => {
    const bad = classifyMonitoringEvidence({
      sourceType: 'bad',
      qualityState: 'valid_calibrated',
      readingValue: 'not-a-number',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(1);
  });
});

describe('drafts, follow-up creation, and exports', () => {
  it('builds redacted drafts and exports safe JSON/CSV', () => {
    const route = resolveRegulatorRoute({ stateId: 'maharashtra' });
    const draft = buildComplaintDraftText({
      route,
      shortLabel: 'Night plume 9876543210',
      areaHint: 'East Industrial Gate',
      observationNotes: 'Contact test@example.org ref CTO-2026-8888',
    });
    expect(draft).toContain('LOCAL-ONLY DRAFT — NOT SUBMITTED');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('test@example.org');
    expect(draft).not.toContain('CTO-2026-8888');

    const created = createFollowUpEntry({
      shortLabel: '=SUM(A1) Night smoke',
      areaHint: 'MIDC Zone B',
      stateId: 'maharashtra',
      emissionCategory: 'stack_plume',
      stage: 'draft_prepared',
      publicObservationNotes: 'Phone 9876543210',
      safePublicVantage: true,
    });
    expect(created.valid).toBe(true);
    expect(created.redactedFields).toContain('phone number');

    const csv = exportFollowUpAsCsv([created.entry]);
    expect(csv).toContain('"\'=SUM(A1) Night smoke"');
    expect(csv).not.toContain('9876543210');

    const json = JSON.parse(exportFollowUpAsJson([created.entry], '2026-12-29'));
    expect(json.entries).toHaveLength(1);
    expect(json.entries[0].dataKind).toBe('local_draft_unverified');
  });

  it('validates and builds sanitized correction report drafts', () => {
    expect(buildCorrectionReportDraft({ issueType: 'broken_official_link', note: 'too short' }).valid).toBe(false);
    const ok = buildCorrectionReportDraft({
      issueType: 'outdated_rule_or_standard',
      sourceId: 'src-uppcb',
      officialUrl: 'https://www.uppcb.com/',
      note: 'Portal complaint form link moved. Call 9876543210 not needed.',
    });
    expect(ok.valid).toBe(true);
    expect(ok.draftText).not.toContain('9876543210');
    expect(ok.draftText).toContain('NOT SENT');
  });
});
