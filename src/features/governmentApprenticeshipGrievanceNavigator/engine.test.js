import { describe, expect, it } from 'vitest';
import { LIFECYCLE_TRACKS } from './catalog.js';
import {
  applyAdminOverride,
  buildEscalationBrief,
  buildFollowUpEntry,
  buildGapReport,
  buildSourcesAuditCsv,
  computeFreshnessKpis,
  evaluateSourceFreshness,
  evaluateStipendReference,
  getEvaluatedSources,
  resolveNavigatorPlan,
} from './engine.js';
import { clearNavigatorStorage, loadNavigatorState, saveNavigatorState } from './storage.js';

describe('government apprenticeship navigator engine', () => {
  it('separates portal processes from employer obligations across all 5 lifecycle tracks', () => {
    expect(LIFECYCLE_TRACKS.map((t) => t.id)).toEqual([
      'registration',
      'contract_verification',
      'stipend_discrepancy',
      'training_provider_complaint',
      'completion_certification',
    ]);
    for (const track of LIFECYCLE_TRACKS) {
      const plan = resolveNavigatorPlan({ trackId: track.id });
      expect(plan.portalProcess.length).toBeGreaterThanOrEqual(3);
      expect(plan.employerObligations.length).toBeGreaterThanOrEqual(3);
      expect(plan.neverClaimsLiveStatus).toBe(true);
      expect(plan.neverImpliesAllTraineesAreApprentices).toBe(true);
      for (const item of [...plan.portalProcess, ...plan.employerObligations, ...plan.eligibilityRules, ...plan.fees, ...plan.deadlines]) {
        expect(item.source).toBeTruthy();
        expect(item.source.jurisdiction).toBeTruthy();
        expect(item.source.lastVerifiedDate).toBeTruthy();
      }
    }
  });

  it('auto-promotes stale (>180d) and expired records and computes KPIs', () => {
    const sources = getEvaluatedSources({}, '2026-12-29');
    const legacy = sources.find((s) => s.id === 'src_legacy_2019_stipend');
    const gsr = sources.find((s) => s.id === 'src_gsr_610e');
    const missing = sources.find((s) => s.id === 'src_missing_state_sla');
    const expired = sources.find((s) => s.id === 'src_expired_transition_window');
    const unavailable = sources.find((s) => s.id === 'src_live_status_unavailable');

    expect(legacy.effectiveStatus).toBe('stale');
    expect(gsr.effectiveStatus).toBe('conflicting');
    expect(missing.effectiveStatus).toBe('missing');
    expect(expired.effectiveStatus).toBe('expired');
    expect(unavailable.effectiveStatus).toBe('unavailable');

    const kpis = computeFreshnessKpis(sources);
    expect(kpis.stale).toBeGreaterThanOrEqual(1);
    expect(kpis.conflicting).toBeGreaterThanOrEqual(1);
    expect(kpis.missing).toBeGreaterThanOrEqual(1);
    expect(kpis.expired).toBeGreaterThanOrEqual(1);
    expect(kpis.unavailable).toBeGreaterThanOrEqual(1);

    // Aging detection (>90 days, <=180 days)
    expect(
      evaluateSourceFreshness(
        { freshnessState: 'verified', lastVerifiedDate: '2026-09-01', sourceUrl: 'https://dgt.gov.in/' },
        '2026-12-29'
      ).status
    ).toBe('aging');
  });

  it('routes NAPS, NATS, unregistered workers, rural vs urban, and unmapped State/UT correctly', () => {
    const napsMh = resolveNavigatorPlan({
      statusId: 'naps_designated',
      stateId: 'maharashtra',
      areaType: 'urban',
    });
    expect(napsMh.authorityMatrix[2].authority).toContain('RDSDE Maharashtra');

    const natsWb = resolveNavigatorPlan({
      statusId: 'nats_graduate_diploma',
      stateId: 'west_bengal',
      areaType: 'rural',
    });
    expect(natsWb.authorityMatrix[2].authority).toContain('BOPT Eastern Region');
    expect(natsWb.authorityMatrix[1].tierLabel).toBe('District Office / Legal Aid');
    expect(natsWb.authorityMatrix[0].tierLabel).toContain('Block');
    expect(natsWb.transparencyAlerts.some((a) => a.status === 'missing')).toBe(true);

    const unregistered = resolveNavigatorPlan({
      statusId: 'unregistered_or_employee',
      stateId: 'karnataka',
    });
    expect(unregistered.authorityMatrix[2].authority).toContain('Labour Commissioner');
    expect(unregistered.authorityMatrix[3].authority).toContain('SAMADHAN');

    const unmapped = resolveNavigatorPlan({ stateId: 'other_unmapped' });
    expect(unmapped.transparencyAlerts.some((a) => a.status === 'unavailable')).toBe(true);
  });

  it('prioritizes 112/1098/1930 and bypasses employer confrontation on safety/retaliation flags', () => {
    const plan = resolveNavigatorPlan({
      flags: {
        safetyRisk: true,
        minorUnder18: true,
        retaliationRisk: true,
        feeOrOtpScam: true,
      },
    });
    expect(plan.authorityMatrix[0].bypassed).toBe(true);
    expect(plan.escalationSteps[0].stepTitle).toContain('112');
    expect(plan.escalationSteps[1].stepTitle).toContain('1930');
    expect(plan.escalationSteps[2].stepTitle).toContain('Bypassed');
  });

  it('compares stipend against legacy 2019 and G.S.R. 610(E) floors and warns on leave deductions', () => {
    const belowBoth = evaluateStipendReference({
      bandId: 'iti_certificate',
      monthlyPaidInr: 6000,
      sanctionedLeaveDeducted: 2,
    });
    expect(belowBoth.valid).toBe(true);
    expect(belowBoth.result.findingCode).toBe('below_both_floors');
    expect(belowBoth.result.leaveDeductionWarning).toContain('2 day(s)');

    const between = evaluateStipendReference({
      bandId: 'iti_certificate',
      monthlyPaidInr: 8000,
    });
    expect(between.result.findingCode).toBe('below_gsr_610e');
    expect(between.result.gapVsGsr610e).toBe(1600);

    const nonApprentice = evaluateStipendReference({
      bandId: 'graduate_degree',
      statusId: 'unregistered_or_employee',
      monthlyPaidInr: 4000,
    });
    expect(nonApprentice.result.findingCode).toBe('non_apprentice_scope');
  });

  it('redacts PII in escalation brief and blocks PII in gap reports and admin notes', () => {
    const plan = resolveNavigatorPlan();
    const brief = buildEscalationBrief({
      plan,
      checkedEvidenceIds: ['ev_attendance_log'],
      summaryNote: 'Delayed stipend; phone 9876543210; ref NAPS-2026-1234',
    });
    expect(brief.hadSensitiveWarning).toBe(true);
    expect(brief.text).not.toContain('9876543210');
    expect(brief.text).not.toContain('NAPS-2026-1234');
    expect(brief.text).toContain('[x]');

    const badGap = buildGapReport({
      reportType: 'broken_or_moved_url',
      scopeLabel: 'Delhi DTTE',
      summary: 'Please call me at 9876543210 to fix this portal link.',
    });
    expect(badGap.valid).toBe(false);
    expect(badGap.errors.summary).not.toContain('9876543210');

    const goodGap = buildGapReport({
      reportType: 'missing_state_authority',
      scopeLabel: 'Gujarat State SAA',
      officialUrl: 'https://dgt.gov.in/',
      summary: 'Direct state apprenticeship grievance desk URL needs verification.',
    });
    expect(goodGap.valid).toBe(true);
    expect(goodGap.report.status).toBe('open');
  });

  it('applies valid admin overrides, rejects bad hosts/missing sources, and exports formula-safe CSV', () => {
    const badHost = applyAdminOverride({}, [], {
      sourceId: 'src_naps',
      authority: 'DGT',
      jurisdiction: 'India',
      ruleVersion: 'v2',
      freshnessState: 'verified',
      sourceUrl: 'https://not-official.example.com/',
      lastVerifiedDate: '2026-12-29',
      notes: 'Should fail host allowlist.',
      actorLabel: 'Reviewer',
    });
    expect(badHost.valid).toBe(false);

    const missingId = applyAdminOverride({}, [], {
      sourceId: 'nonexistent_src',
      authority: 'DGT',
      jurisdiction: 'India',
      ruleVersion: 'v2',
      freshnessState: 'verified',
      sourceUrl: 'https://dgt.gov.in/',
      lastVerifiedDate: '2026-12-29',
      notes: 'Should fail missing source id.',
      actorLabel: 'Reviewer',
    });
    expect(missingId.valid).toBe(false);

    const valid = applyAdminOverride({}, [], {
      sourceId: 'src_missing_state_sla',
      authority: '=SUM(1,2) State Desk',
      jurisdiction: 'Delhi',
      ruleVersion: '2026.12-r2',
      freshnessState: 'missing',
      sourceUrl: '',
      lastVerifiedDate: '2026-12-29',
      notes: 'Confirmed still missing uniformly published SLA.',
      actorLabel: 'Catalog Reviewer',
    });
    expect(valid.valid).toBe(true);
    expect(valid.adminAuditLog.length).toBe(1);

    const merged = getEvaluatedSources(valid.adminOverrides, '2026-12-29');
    const csv = buildSourcesAuditCsv(merged);
    expect(csv).toContain('"\'=SUM(1,2) State Desk"');
  });

  it('builds follow-up entries and respects consent-gated storage', () => {
    const entryRes = buildFollowUpEntry({
      actionDate: '2026-12-28',
      channel: 'RDSDE Maharashtra',
      status: 'submitted_externally',
      note: 'Sent written reconciliation summary.',
      nextFollowUpDate: '2027-01-10',
    });
    expect(entryRes.valid).toBe(true);

    clearNavigatorStorage();
    const denied = saveNavigatorState({ storageConsent: false, trackId: 'registration' });
    expect(denied.saved).toBe(false);
    expect(loadNavigatorState().trackId).toBe('stipend_discrepancy');
  });
});
