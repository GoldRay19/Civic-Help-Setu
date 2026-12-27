import { describe, expect, it } from 'vitest';
import { AUTHORITATIVE_SOURCES } from './catalog.js';
import {
  analyzeOverlappingClaims,
  buildAcknowledgementRequestDraft,
  buildOfflinePrintableMarkdown,
  buildSafeClaimsCsv,
  estimateAppealWindow,
  evaluateSourceFreshness,
  getChecklistForPathway,
  getSourcesForJurisdiction,
  parseIsoDateUtc,
  resolveSourcesByIds,
  resolveSourceViewState,
  summarizeSourceHealth,
  validateClaimLogEntry,
  validateSourceRecord,
} from './hearingEngine.js';

describe('hearingEngine (#6205)', () => {
  it('validates every catalog source record schema', () => {
    for (const src of AUTHORITATIVE_SOURCES) {
      const check = validateSourceRecord(src);
      expect(check.valid, `${src.id}: ${check.errors.join(', ')}`).toBe(true);
    }
  });

  it('rejects invalid source records', () => {
    const bad = validateSourceRecord({
      id: 'x',
      title: 'Bad Source',
      jurisdiction: 'odisha',
      authority: 'Test',
      sourceUrl: 'https://not-gov.example',
      publicationDate: '2026-02-30',
      lastVerifiedDate: 'bad',
      status: 'unknown',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('parses strict ISO dates and rejects invalid calendar dates', () => {
    expect(parseIsoDateUtc('2024-02-29')).not.toBeNull();
    expect(parseIsoDateUtc('2026-02-29')).toBeNull();
    expect(parseIsoDateUtc('2026-04-31')).toBeNull();
    expect(parseIsoDateUtc('27-12-2026')).toBeNull();
    expect(parseIsoDateUtc(null)).toBeNull();
  });

  it('evaluates freshness boundaries accurately (180 vs 181 days, future, missing, statuses)', () => {
    const base = {
      id: 's1',
      sourceUrl: 'https://tribal.nic.in',
      reviewCycleDays: 180,
      status: 'current',
    };
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-06-30' }, '2026-12-27').status).toBe('current');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-06-29' }, '2026-12-27').status).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-12-28' }, '2026-12-27').status).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: null }, '2026-12-27').status).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, status: 'superseded', supersededBy: 's2' }, '2026-12-27').isActionableCurrent).toBe(false);
    expect(evaluateSourceFreshness({ ...base, status: 'unavailable', sourceUrl: null }, '2026-12-27').status).toBe('unavailable');
  });

  it('resolves corrected and superseded links cleanly', () => {
    const resolved = resolveSourcesByIds(['src-fra-rules-2007', 'src-state-jh-superseded-circular']);
    expect(resolved[0].supersededByRecord?.id).toBe('src-fra-rules-2012-amendment');
    expect(resolved[1].supersededByRecord?.id).toBe('src-state-jh-portal');
  });

  it('filters jurisdiction sources and flags stale/superseded/unavailable state rules', () => {
    const od = getSourcesForJurisdiction('odisha');
    const odHealth = summarizeSourceHealth(od);
    expect(odHealth.stale).toBeGreaterThanOrEqual(1);

    const jh = getSourcesForJurisdiction('jharkhand');
    expect(summarizeSourceHealth(jh).superseded).toBeGreaterThanOrEqual(1);

    const mp = getSourcesForJurisdiction('madhya-pradesh');
    expect(summarizeSourceHealth(mp).unavailable).toBeGreaterThanOrEqual(1);

    const checklistOd = getChecklistForPathway({ pathway: 'CFR', jurisdictionId: 'odisha' });
    expect(checklistOd.length).toBeGreaterThanOrEqual(4);
    expect(checklistOd.every((item) => item.jurisdictionReviewFlag)).toBe(true);
  });

  it('computes informational 60-day appeal windows accurately', () => {
    expect(estimateAppealWindow('2026-12-01', '2026-12-27')).toMatchObject({
      valid: true,
      estimatedDeadline: '2027-01-30',
      daysRemaining: 34,
      windowStatus: 'open',
    });
    expect(estimateAppealWindow('2026-11-01', '2026-12-27').windowStatus).toBe('urgent');
    expect(estimateAppealWindow('2026-10-01', '2026-12-27').windowStatus).toBe('past_60_days');
    expect(estimateAppealWindow('2027-01-05', '2026-12-27').windowStatus).toBe('future_date');
    expect(estimateAppealWindow('invalid', '2026-12-27').valid).toBe(false);
  });

  it('validates claim chronology, stage distinctions, and PII findings', () => {
    const badChronology = validateClaimLogEntry({
      pathway: 'IFR',
      stage: 'VERIFICATION',
      submissionDate: '2026-11-10',
      hearingDate: '2026-11-01',
    });
    expect(badChronology.valid).toBe(false);

    const missingDecisionDate = validateClaimLogEntry({
      pathway: 'CR',
      stage: 'FINAL_DECISION',
      notes: 'Claimant: Test Person 9876543210',
    });
    expect(missingDecisionDate.valid).toBe(true);
    expect(missingDecisionDate.warnings.some((w) => w.includes('Final Decision stage'))).toBe(true);
    expect(missingDecisionDate.piiFindings.length).toBeGreaterThanOrEqual(1);
  });

  it('detects overlapping pathways, multi-CFR boundaries, and mixed stages', () => {
    const res = analyzeOverlappingClaims([
      { pathway: 'IFR', stage: 'SUBMISSION' },
      { pathway: 'CFR', stage: 'VERIFICATION' },
      { pathway: 'CFR', stage: 'RECOMMENDATION' },
      { pathway: 'CR', stage: 'SUBMISSION' },
    ]);
    expect(res.hasMultipleClaims).toBe(true);
    const ids = res.alerts.map((a) => a.id);
    expect(ids).toContain('ifr-cfr-coexist');
    expect(ids).toContain('cr-cfr-distinct');
    expect(ids).toContain('multi-cfr-boundary');
    expect(ids).toContain('mixed-stages');
  });

  it('builds redacted acknowledgement drafts, offline Markdown, and formula-safe CSV', () => {
    const ack = buildAcknowledgementRequestDraft({
      pathway: 'CFR',
      jurisdictionName: 'Odisha',
      submissionDate: '2026-12-10',
      attachmentCount: '4',
      maskedReference: 'CFR-2026-0091',
    });
    expect(ack).toContain('Form C (CFR)');
    expect(ack).toContain('CFR-****-091');

    const md = buildOfflinePrintableMarkdown({
      jurisdictionName: 'Odisha',
      pathway: 'IFR',
      checklistItems: getChecklistForPathway({ pathway: 'IFR', jurisdictionId: 'odisha' }),
      checkedIds: ['chk-ifr-form-a'],
      meetingDraft: {
        meetingType: 'gram_sabha_claim_hearing',
        maskedReferenceCode: 'FRA-2026-0142',
        agendaSummary: 'Claimant: Private Name',
      },
      claims: [{ id: '1', pathway: 'IFR', stage: 'SUBMISSION', referenceCode: 'FRA-2026-0142', notes: '9876543210' }],
    });
    expect(md).toContain('[x] **Completed Form A');
    expect(md).not.toContain('Private Name');
    expect(md).not.toContain('9876543210');

    const csv = buildSafeClaimsCsv([
      { id: '1', pathway: 'IFR', stage: 'SUBMISSION', jurisdiction: 'odisha', referenceCode: 'FRA-2026-0142', notes: '=2+2' },
    ]);
    expect(csv).toContain('"\'=2+2"');
    expect(csv).toContain('FRA-****-142');
  });

  it('returns recovery guidance for loading, empty, error, stale, and unavailable modes', () => {
    expect(resolveSourceViewState({ mode: 'loading', sources: [] }).kind).toBe('loading');
    expect(resolveSourceViewState({ mode: 'error', sources: [] }).recovery).toBeTruthy();
    expect(resolveSourceViewState({ mode: 'unavailable', sources: [] }).kind).toBe('unavailable');
    expect(resolveSourceViewState({ mode: 'empty', sources: [] }).kind).toBe('empty');
    expect(resolveSourceViewState({ mode: 'stale', sources: AUTHORITATIVE_SOURCES }).kind).toBe('stale');
    expect(
      resolveSourceViewState({
        mode: 'normal',
        sources: [{ id: 'ok', sourceUrl: 'https://tribal.nic.in', lastVerifiedDate: '2026-12-27', reviewCycleDays: 180, status: 'current' }],
      }).kind,
    ).toBe('ready');
  });
});
