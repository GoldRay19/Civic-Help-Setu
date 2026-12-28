import { describe, expect, it } from 'vitest';
import {
  CARE_PATHWAYS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  addDaysIso,
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  buildFollowUpPrompts,
  daysBetweenIsoDates,
  evaluateSourceStatus,
  filterFacilityTiers,
  filterOfficialSources,
  resolveReferralPathway,
  summarizeSourceHealth,
} from './engine.js';

describe('rabiesPostExposureGuide engine', () => {
  it('evaluates source freshness and auto-promotes verified records older than 180 days', () => {
    const nhm = OFFICIAL_SOURCES.find((s) => s.id === 'rab-nat-nhm');
    const nhmEval = evaluateSourceStatus(nhm, { referenceDate: '2026-12-29' });
    expect(nhmEval.status).toBe('outdated');
    expect(nhmEval.badge).toBe('[OUTDATED]');
    expect(nhmEval.isStale).toBe(true);
    expect(nhmEval.ageDays).toBeGreaterThan(180);

    const ncdc = OFFICIAL_SOURCES.find((s) => s.id === 'rab-nat-ncdc-nrcp');
    const ncdcEval = evaluateSourceStatus(ncdc, { referenceDate: '2026-12-29' });
    expect(ncdcEval.status).toBe('verified');
    expect(ncdcEval.badge).toBe('[VERIFIED]');

    expect(evaluateSourceStatus(null).status).toBe('unavailable');
    expect(daysBetweenIsoDates('invalid', '2026-12-29')).toBeNull();
  });

  it('handles jurisdiction variations: verified, outdated, conflicting, incomplete, and fallback', () => {
    const mh = resolveReferralPathway({ jurisdictionId: 'maharashtra' });
    expect(mh.statusEvaluation.status).toBe('verified');
    expect(mh.provenance.sourceUrl).toBe('https://arogya.maharashtra.gov.in/');
    expect(mh.liveStockAvailable).toBe(false);
    expect(mh.clinicalDecisionAllowed).toBe(false);

    const dl = resolveReferralPathway({ jurisdictionId: 'delhi' });
    expect(dl.statusEvaluation.status).toBe('outdated');
    expect(dl.warnings.some((w) => w.code === 'SOURCE_OUTDATED')).toBe(true);

    const up = resolveReferralPathway({ jurisdictionId: 'uttar_pradesh' });
    expect(up.statusEvaluation.status).toBe('conflicting');
    expect(up.warnings.some((w) => w.code === 'SOURCE_CONFLICT')).toBe(true);

    const other = resolveReferralPathway({ jurisdictionId: 'other_state_ut' });
    expect(other.statusEvaluation.status).toBe('incomplete');
    expect(other.warnings.some((w) => w.code === 'SOURCE_INCOMPLETE')).toBe(true);

    const unknown = resolveReferralPathway({ jurisdictionId: 'does_not_exist' });
    expect(unknown.jurisdiction.id).toBe('other_state_ut');
  });

  it('emits critical emergency warning for category_iii exposure and keeps clinical boundary', () => {
    const res = resolveReferralPathway({
      jurisdictionId: 'national_central',
      exposureContextId: 'category_iii',
    });
    expect(res.warnings.some((w) => w.code === 'IMMEDIATE_EMERGENCY')).toBe(true);
    expect(res.clinicalDecisionAllowed).toBe(false);
    expect(res.warnings.some((w) => w.code === 'NO_LIVE_STOCK')).toBe(true);
  });

  it('adapts document checklist across all care pathways', () => {
    const urgent = buildDocumentChecklist('urgent_exposure');
    const stockout = buildDocumentChecklist('arv_rig_unavailable');
    const followUp = buildDocumentChecklist('follow_up_doses');

    expect(urgent.some((i) => i.id === 'doc-wound-wash')).toBe(true);
    expect(stockout.some((i) => i.id === 'doc-written-referral')).toBe(true);
    expect(followUp.some((i) => i.id === 'doc-prior-arv')).toBe(true);
    expect(CARE_PATHWAYS).toHaveLength(4);
    expect(JURISDICTION_PROFILES.length).toBeGreaterThanOrEqual(8);
  });

  it('generates non-binding follow-up prompts and rejects invalid dates', () => {
    expect(addDaysIso('2026-12-29', 3)).toBe('2027-01-01');
    expect(addDaysIso('bad-date', 3)).toBeNull();

    const empty = buildFollowUpPrompts({ dayZeroDate: '', regimenId: 'essen_im' });
    expect(empty.valid).toBe(true);
    expect(empty.prompts).toHaveLength(0);

    const invalid = buildFollowUpPrompts({ dayZeroDate: '2026-02-30', regimenId: 'essen_im' });
    expect(invalid.valid).toBe(false);
    expect(invalid.prompts).toHaveLength(0);

    const essen = buildFollowUpPrompts({ dayZeroDate: '2026-12-01', regimenId: 'essen_im' });
    expect(essen.valid).toBe(true);
    expect(essen.nonBinding).toBe(true);
    expect(essen.prompts.map((p) => p.suggestedDate)).toEqual([
      '2026-12-01',
      '2026-12-04',
      '2026-12-08',
      '2026-12-15',
      '2026-12-29',
    ]);

    const zagreb = buildFollowUpPrompts({ dayZeroDate: '2026-12-01', regimenId: 'zagreb_im' });
    expect(zagreb.prompts.map((p) => p.suggestedDate)).toEqual([
      '2026-12-01',
      '2026-12-08',
      '2026-12-22',
    ]);
  });

  it('filters facility tiers, official sources, and summarizes health counts', () => {
    expect(filterFacilityTiers('RIG').length).toBeGreaterThanOrEqual(2);
    expect(filterFacilityTiers('zzzznonexistent')).toHaveLength(0);

    const demos = filterOfficialSources({ dataKind: 'illustrative_demo' });
    expect(demos).toHaveLength(1);
    expect(demos[0].id).toBe('rab-demo-stockout-scenario');

    const conflicts = filterOfficialSources({ status: 'conflicting' });
    expect(conflicts.some((c) => c.id === 'rab-state-up-health')).toBe(true);

    const summary = summarizeSourceHealth('2026-12-29');
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.outdated).toBeGreaterThanOrEqual(2);
    expect(summary.unavailable).toBeGreaterThanOrEqual(2);
    expect(summary.demoCount).toBe(1);
  });

  it('redacts sensitive data in both JSON and text exports', () => {
    const rawNotes = 'Call 9876543210, ABHA: 12-3456-7890-1234, patient: John Doe';
    const jsonOut = buildExportJson({
      jurisdictionId: 'maharashtra',
      pathwayId: 'arv_rig_unavailable',
      notes: rawNotes,
      checkedDocIds: ['doc-written-referral'],
    });
    const parsed = JSON.parse(jsonOut);
    expect(parsed.liveStockIntegrated).toBe(false);
    expect(parsed.clinicalDecision).toBe(false);
    expect(parsed.exportedDraft.notes).not.toContain('9876543210');
    expect(parsed.exportedDraft.notes).not.toContain('12-3456-7890-1234');
    expect(parsed.exportedDraft.notes).not.toContain('John Doe');
    expect(parsed.redactedFields).toContain('notes');

    const textOut = buildExportText({
      jurisdictionId: 'delhi',
      notes: 'OPD no: OPD-998877 phone 9876543210',
    });
    expect(textOut).not.toContain('9876543210');
    expect(textOut).not.toContain('OPD-998877');
    expect(textOut).toContain('[OUTDATED]');
  });

  it('builds validated local correction report draft and rejects sensitive or invalid input', () => {
    const bad = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      sourceUrl: 'http://evil.example.com',
      summary: 'Too short',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);

    const sensitive = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Karnataka',
      sourceUrl: 'https://arogya.karnataka.gov.in/',
      summary: 'Broken link reported by phone 9876543210 on Tuesday',
    });
    expect(sensitive.ok).toBe(false);
    expect(sensitive.errors.join(' ')).not.toContain('9876543210');

    const ok = buildCorrectionReportDraft({
      issueType: 'stock_claim_issue',
      geography: 'Pune District, Maharashtra',
      sourceUrl: 'https://arogya.maharashtra.gov.in/',
      summary: 'Link label should clarify that OPD timings change on public holidays.',
    });
    expect(ok.ok).toBe(true);
    expect(ok.draft.transmitted).toBe(false);
  });
});
