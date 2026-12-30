import { describe, it, expect } from 'vitest';
import {
  ALLOW_ELIGIBILITY_DECISION,
  ALLOW_LEGAL_DETERMINATION,
  ALLOW_PAYOUT_PROMISE,
  addDaysToIso,
  analyzeReferenceTracking,
  buildCsvSummary,
  buildJsonSummary,
  buildPlainTextSummary,
  computeEffectiveSourceStatus,
  computeSourceHealth,
  daysBetweenIso,
  evaluateDeadlines,
  filterSources,
  getEvidenceChecklist,
  getSourceById,
  parseStrictIsoDate,
  resolveAppealPathway,
  validateCatalogIntegrity,
} from './engine.js';

describe('emergencyCompensationAppeal engine', () => {
  it('enforces non-adjudication invariants', () => {
    expect(ALLOW_LEGAL_DETERMINATION).toBe(false);
    expect(ALLOW_ELIGIBILITY_DECISION).toBe(false);
    expect(ALLOW_PAYOUT_PROMISE).toBe(false);
  });

  it('validates catalog integrity (official URLs, dates, FKs, zero phone/email strings)', () => {
    const result = validateCatalogIntegrity('2026-12-30');
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.counts.schemes).toBe(5);
    expect(result.counts.states).toBe(8);
  });

  it('parses strict ISO dates and rejects impossible calendar dates', () => {
    expect(parseStrictIsoDate('2026-12-30')).not.toBeNull();
    expect(parseStrictIsoDate('2024-02-29')).not.toBeNull();
    expect(parseStrictIsoDate('2025-02-29')).toBeNull();
    expect(parseStrictIsoDate('2026-02-30')).toBeNull();
    expect(parseStrictIsoDate('30-12-2026')).toBeNull();
    expect(addDaysToIso('2026-12-20', 15)).toBe('2027-01-04');
    expect(daysBetweenIso('2026-12-01', '2026-12-31')).toBe(30);
  });

  it('computes source freshness status including >180 day auto-stale promotion', () => {
    const delhi = getSourceById('delhi_ddma', '2026-12-30');
    expect(delhi.effectiveStatus).toBe('stale');

    const legacyAssam = getSourceById('assam_asdma_legacy', '2026-12-30');
    expect(legacyAssam.effectiveStatus).toBe('unavailable');

    const mha = getSourceById('mha_ndmindia', '2026-12-30');
    expect(mha.effectiveStatus).toBe('verified');

    expect(
      computeEffectiveSourceStatus(
        { url: 'http://insecure.gov.in/', status: 'verified', lastVerifiedAt: '2026-12-30' },
        '2026-12-30',
      ),
    ).toBe('unavailable');
    expect(
      computeEffectiveSourceStatus(
        { url: 'https://ndma.gov.in/', status: 'verified', lastVerifiedAt: '2027-02-01' },
        '2026-12-30',
      ),
    ).toBe('stale');

    const health = computeSourceHealth('2026-12-30');
    expect(health.stale).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
  });

  it('resolves scheme and state variations, fallback, conflicts, stale, and unavailable sources', () => {
    const fallback = resolveAppealPathway({
      schemeId: 'sdrf_ndrf_relief',
      stateId: 'all_india',
      issueId: 'delayed',
    });
    expect(fallback.isFallback).toBe(true);
    expect(fallback.warnings.some((w) => w.kind === 'fallback')).toBe(true);
    expect(fallback.cpgramsConflict).not.toBeNull();

    const up = resolveAppealPathway({
      schemeId: 'sdrf_ndrf_relief',
      stateId: 'uttar_pradesh',
      issueId: 'rejected',
    });
    expect(up.conflictingSources.length).toBeGreaterThanOrEqual(2);
    expect(up.deadlineProfile.conflictingOptions.length).toBe(2);
    expect(up.warnings.some((w) => w.kind === 'conflicting')).toBe(true);

    const assam = resolveAppealPathway({
      schemeId: 'sdrf_ndrf_relief',
      stateId: 'assam',
      issueId: 'delayed',
    });
    expect(assam.unavailableSources.some((s) => s.id === 'assam_asdma_legacy')).toBe(true);
    expect(assam.warnings.some((w) => w.kind === 'unavailable')).toBe(true);

    const delhi = resolveAppealPathway({
      schemeId: 'housing_damage_relief',
      stateId: 'delhi',
      issueId: 'recorded_incorrectly',
    });
    expect(delhi.staleSources.some((s) => s.id === 'delhi_ddma')).toBe(true);
    expect(delhi.warnings.some((w) => w.kind === 'stale')).toBe(true);

    const mh = resolveAppealPathway({
      schemeId: 'sdrf_ndrf_relief',
      stateId: 'maharashtra',
      issueId: 'delayed',
    });
    expect(mh.incompleteSources.some((s) => s.id === 'maharashtra_portal')).toBe(true);
    expect(mh.deadlineProfile.kind).toBe('incomplete');
  });

  it('evaluates deadline variations: PMFBY 7/15/15, RBI CMS 30+90, CPGRAMS conflict, notice days, invalid dates', () => {
    const pmfby = evaluateDeadlines({
      schemeId: 'pmfby_insurance',
      stateId: 'all_india',
      issueId: 'rejected',
      applicationDate: '2026-12-01',
      decisionDate: '2026-12-20',
      appealFiledDate: '2026-12-25',
      referenceDate: '2026-12-30',
    });
    expect(pmfby.errors).toEqual([]);
    expect(pmfby.checkpoints.some((c) => c.targetDate === '2026-12-08')).toBe(true);
    expect(pmfby.checkpoints.some((c) => c.targetDate === '2027-01-04' && c.status === 'urgent_window')).toBe(true);
    expect(pmfby.checkpoints.some((c) => c.targetDate === '2027-01-09')).toBe(true);

    const rbiWait = evaluateDeadlines({
      schemeId: 'dbt_bank_payment_failure',
      applicationDate: '2026-12-15',
      referenceDate: '2026-12-30',
    });
    expect(rbiWait.checkpoints[0].status).toBe('waiting');
    expect(rbiWait.checkpoints[0].targetDate).toBe('2027-01-14');

    const rbiPast = evaluateDeadlines({
      schemeId: 'dbt_bank_payment_failure',
      applicationDate: '2026-07-01',
      referenceDate: '2026-12-30',
    });
    expect(rbiPast.checkpoints[0].status).toBe('wait_complete');
    expect(rbiPast.checkpoints[1].status).toBe('past_window');

    const sdrf = evaluateDeadlines({
      schemeId: 'sdrf_ndrf_relief',
      stateId: 'odisha',
      applicationDate: '2026-12-01',
      decisionDate: '2026-12-10',
      statedWindowDays: '30',
      referenceDate: '2026-12-30',
    });
    expect(sdrf.hasConflict).toBe(true);
    expect(sdrf.checkpoints.some((c) => c.targetDate === '2027-01-09')).toBe(true);
    expect(sdrf.checkpoints.some((c) => c.status === 'conflicting' && c.targetDate === '2026-12-22 / 2026-12-31')).toBe(true);

    const invalid = evaluateDeadlines({
      schemeId: 'sdrf_ndrf_relief',
      applicationDate: '2026-12-20',
      decisionDate: '2026-12-10',
      appealFiledDate: '2026-02-30',
      statedWindowDays: '500',
    });
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('flags missing references, duplicates, unmasked identifiers, and out-of-order dates', () => {
    const emptyMissing = analyzeReferenceTracking([], { missingReference: true });
    expect(emptyMissing.needsMissingRefGuidance).toBe(true);
    expect(emptyMissing.missingRefGuidance.length).toBeGreaterThan(0);

    const tracked = analyzeReferenceTracking([
      { date: '2026-12-20', stage: 'Local', office: 'Tehsil', maskedLabel: 'FL-****-42', note: 'Submitted' },
      { date: '2026-12-10', stage: 'Follow-up', office: 'SDM', maskedLabel: 'fl-****-42', note: 'Duplicate & earlier' },
      { date: '2026-12-25', stage: 'Portal', office: 'Desk', maskedLabel: '', note: 'No ref issued' },
      { date: '2026-12-26', stage: 'Error', office: 'Desk', maskedLabel: 'CLAIM-99887766', note: 'Raw ID' },
    ]);
    expect(tracked.duplicateCount).toBe(1);
    expect(tracked.missingCount).toBe(1);
    expect(tracked.entries[3].hasSensitiveIssue).toBe(true);
    expect(tracked.warnings.some((w) => w.includes('chronological'))).toBe(true);
    expect(tracked.warnings.some((w) => w.includes('sensitive identifier'))).toBe(true);
  });

  it('prioritizes missing-reference evidence when requested and filters sources', () => {
    const checklist = getEvidenceChecklist({
      schemeId: 'housing_damage_relief',
      issueId: 'recorded_incorrectly',
      missingReference: true,
    });
    const missingItem = checklist.find((item) => item.id === 'ev_missing_ref_note');
    expect(missingItem.required).toBe(true);

    expect(filterSources({ status: 'stale' }).some((s) => s.id === 'delhi_ddma')).toBe(true);
    expect(filterSources({ query: 'nonexistent-authority-xyz' })).toEqual([]);
  });

  it('builds redacted txt, json, and formula-safe csv exports with disclaimers', () => {
    const params = {
      schemeId: 'sdrf_ndrf_relief',
      stateId: 'uttar_pradesh',
      issueId: 'delayed',
      missingReference: true,
      references: [
        {
          date: '2026-12-15',
          stage: 'Local follow-up',
          office: '=cmd|"/C calc"!A0',
          maskedLabel: 'FL-****-42',
          note: 'Call 9876543210 or mail test@example.com about 1234 5678 9012',
        },
      ],
      deadlineInputs: {
        applicationDate: '2026-12-01',
      },
      referenceDate: '2026-12-30',
    };

    const json = buildJsonSummary(params);
    expect(json.flags.isLegalDetermination).toBe(false);
    expect(json.flags.isEligibilityDecision).toBe(false);
    expect(json.flags.guaranteesOutcome).toBe(false);
    const jsonString = JSON.stringify(json);
    expect(jsonString).not.toContain('9876543210');
    expect(jsonString).not.toContain('test@example.com');
    expect(jsonString).not.toContain('1234 5678 9012');

    const txt = buildPlainTextSummary(params);
    expect(txt).toContain('NOT a legal determination');
    expect(txt).toContain('https://jansunwai.up.nic.in/');
    expect(txt).toContain('Missing-reference step:');

    const csv = buildCsvSummary(params);
    expect(csv).toContain(`"'=cmd|`);
    expect(csv).not.toContain('9876543210');
  });
});
