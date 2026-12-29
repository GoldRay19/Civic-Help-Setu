import { describe, expect, it } from 'vitest';
import { AUTHORITATIVE_SOURCES } from './catalog.js';
import {
  buildAdminMaintenanceCsv,
  buildChecklistCsv,
  buildEvidenceChecklist,
  buildMaintenanceSummary,
  buildPlainTextSummary,
  buildVerificationChecklist,
  calculateWageDelayEstimate,
  calculateWorkDemandWindow,
  evaluateSourceFreshness,
  filterSources,
  resolveEmploymentRoute,
} from './engine.js';
import { WORKFLOW_TRACKS } from './schema.js';

describe('routing, state variations, and transparency alerts', () => {
  it('resolves all five core workflow tracks with sourced timelines', () => {
    for (const track of WORKFLOW_TRACKS) {
      const route = resolveEmploymentRoute({
        stateId: 'central_default',
        localBodyType: 'gram_panchayat',
        track: track.id,
        householdCategory: 'general_rural',
        issueReason: 'other_or_unsure',
      });
      expect(route.trackInfo.title).toBeTruthy();
      expect(route.trackInfo.fee).toContain('₹0');
      expect(route.sources.length).toBeGreaterThan(0);
    }
  });

  it('surfaces state-specific transparent alerts for conflicting, unavailable, incomplete, and fallback jurisdictions', () => {
    const rj = resolveEmploymentRoute({
      stateId: 'rajasthan',
      localBodyType: 'block_panchayat',
      track: 'social_audit',
    });
    expect(rj.alerts.some((a) => /CONFLICTING/i.test(a.text))).toBe(true);

    const ap = resolveEmploymentRoute({
      stateId: 'andhra_pradesh',
      localBodyType: 'gram_panchayat',
      track: 'social_audit',
    });
    expect(ap.alerts.some((a) => /UNAVAILABLE/i.test(a.text))).toBe(true);

    const fallback = resolveEmploymentRoute({
      stateId: 'other_ut',
      localBodyType: 'scheduled_area_pesa',
      track: 'work_demand',
      issueReason: 'worksite_beyond_5km',
    });
    expect(fallback.isFallbackState).toBe(true);
    expect(fallback.alerts.some((a) => /PESA/i.test(a.text))).toBe(true);
    expect(fallback.alerts.some((a) => /\+10%/.test(a.text))).toBe(true);
  });

  it('evaluates source freshness across all lifecycle states', () => {
    const byId = Object.fromEntries(AUTHORITATIVE_SOURCES.map((s) => [s.id, s]));
    expect(evaluateSourceFreshness(byId['src-vbg-ramg-act-2025'], '2026-12-29').status).toBe('current');
    expect(evaluateSourceFreshness(byId['src-mgnrega-2005'], '2026-12-29').status).toBe('superseded');
    expect(evaluateSourceFreshness(byId['src-ombudsperson-guidelines'], '2026-12-29').status).toBe('outdated');
    expect(evaluateSourceFreshness(byId['src-annual-wage-rate-notification'], '2026-12-29').status).toBe('expired');
    expect(evaluateSourceFreshness(byId['src-tamil-nadu-tnrd'], '2026-12-29').status).toBe('incomplete');
    expect(evaluateSourceFreshness(byId['src-rajasthan-rdpr'], '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceFreshness(byId['src-andhra-ssaat'], '2026-12-29').status).toBe('unavailable');
    expect(evaluateSourceFreshness(null, '2026-12-29').status).toBe('unavailable');
  });
});

describe('timeline estimators and checklists', () => {
  it('computes 15-day work demand deadline and unemployment allowance trigger', () => {
    const overdue = calculateWorkDemandWindow({ applicationDate: '2026-12-05' }, '2026-12-29');
    expect(overdue.valid).toBe(true);
    expect(overdue.result.dueDate).toBe('2026-12-20');
    expect(overdue.result.allowanceTriggerDate).toBe('2026-12-21');
    expect(overdue.result.overdueDays).toBe(9);
    expect(overdue.result.status).toBe('overdue_eligible_for_claim');

    const within = calculateWorkDemandWindow({ applicationDate: '2026-12-20' }, '2026-12-29');
    expect(within.valid).toBe(true);
    expect(within.result.overdueDays).toBe(0);
    expect(within.result.daysRemaining).toBe(6);
  });

  it('computes 0.05%/day wage delay compensation beyond day 15', () => {
    // 2026-11-20 to 2026-12-29 = 39 days total => 24 delay days beyond day 15
    // 4000 * 0.0005 * 24 = 48.00
    const res = calculateWageDelayEstimate(
      { mrClosureDate: '2026-11-20', paymentDate: '', unpaidAmount: '4000' },
      '2026-12-29'
    );
    expect(res.valid).toBe(true);
    expect(res.result.dueDate).toBe('2026-12-05');
    expect(res.result.totalDays).toBe(39);
    expect(res.result.delayDays).toBe(24);
    expect(res.result.estimatedCompensation).toBe(48);

    const paidOnTime = calculateWageDelayEstimate(
      { mrClosureDate: '2026-12-01', paymentDate: '2026-12-12', unpaidAmount: '3000' },
      '2026-12-29'
    );
    expect(paidOnTime.valid).toBe(true);
    expect(paidOnTime.result.delayDays).toBe(0);
    expect(paidOnTime.result.estimatedCompensation).toBe(0);
    expect(paidOnTime.result.isPaid).toBe(true);
  });

  it('branches checklists by workflow track and household category', () => {
    const pwdDocs = buildEvidenceChecklist('work_demand', 'pwd_elderly', ['doc-pwd-certificate']);
    expect(pwdDocs.some((d) => d.id === 'doc-pwd-certificate' && d.checked)).toBe(true);
    expect(pwdDocs.some((d) => d.id === 'doc-migrant-reentry')).toBe(false);

    const migrantDocs = buildEvidenceChecklist('job_card_correction', 'migrant_returning');
    expect(migrantDocs.some((d) => d.id === 'doc-migrant-reentry')).toBe(true);

    const verify = buildVerificationChecklist('wage_delay', ['chk-emr-days-match']);
    expect(verify.some((v) => v.id === 'chk-delay-comp-flagged')).toBe(true);
    expect(verify.some((v) => v.id === 'chk-emr-days-match' && v.checked)).toBe(true);
  });

  it('filters sources, summarizes admin maintenance SLA, and exports redacted summaries/CSVs', () => {
    const conflicting = filterSources(AUTHORITATIVE_SOURCES, { quality: 'conflicting' }, '2026-12-29');
    expect(conflicting.some((s) => s.id === 'src-rajasthan-rdpr')).toBe(true);

    const kerala = filterSources(AUTHORITATIVE_SOURCES, { tier: 'state', query: 'kerala' }, '2026-12-29');
    expect(kerala.length).toBeGreaterThanOrEqual(2);

    const summary = buildMaintenanceSummary(
      AUTHORITATIVE_SOURCES,
      { 'src-ombudsperson-guidelines': { status: 'verified_pending_publish', note: 'Checked', updatedAt: '2026-12-29' } },
      '2026-12-29'
    );
    expect(summary.counts.total).toBe(AUTHORITATIVE_SOURCES.length);
    expect(summary.counts.needsAttention).toBeGreaterThan(0);
    expect(summary.counts.stagedVerified).toBe(1);

    const route = resolveEmploymentRoute({ stateId: 'kerala', localBodyType: 'gram_panchayat', track: 'wage_delay' });
    const txt = buildPlainTextSummary({
      route,
      evidenceChecklist: buildEvidenceChecklist('wage_delay', 'general_rural'),
      verifyChecklist: buildVerificationChecklist('wage_delay'),
      maskedRefInput: 'KL-01-002-003-004/5678',
      personalNotes: 'Phone 9876543210 called PO',
      workDemandResult: null,
      wageDelayResult: calculateWageDelayEstimate(
        { mrClosureDate: '2026-11-20', paymentDate: '', unpaidAmount: '4000' },
        '2026-12-29'
      ).result,
    });
    expect(txt).toContain('Independent informational guide');
    expect(txt).not.toContain('9876543210');
    expect(txt).toContain('5678');

    const csv = buildChecklistCsv(
      [{ id: 'd1', checked: true, required: true, label: '=HYPERLINK("x")', note: 'note' }],
      '123456'
    );
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);

    const adminCsv = buildAdminMaintenanceCsv(summary.rows);
    expect(adminCsv).toContain('src-vbg-ramg-act-2025');
  });
});
