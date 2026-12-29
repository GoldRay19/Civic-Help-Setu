import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  buildChecklist,
  buildPreparationSummary,
  buildSourceGapDraft,
  calculateAppealWindow,
  evaluateSourceFreshness,
  exportChecklistCsv,
  exportChecklistJson,
  getDocumentVariants,
  getStateProfile,
  routeJurisdiction,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('marks recently verified HTTPS sources as active', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src-udid-portal');
    const result = evaluateSourceFreshness(src, '2026-12-30');
    expect(result.status).toBe('active');
    expect(result.needsReview).toBe(false);
  });

  it('flags sources older than 180 days as stale (UP portal)', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-up');
    const result = evaluateSourceFreshness(src, '2026-12-30');
    expect(result.status).toBe('stale');
    expect(result.needsReview).toBe(true);
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('handles conflicting, expired, unavailable, and unverified records transparently', () => {
    const conflicting = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-conflicting-domicile');
    const expired = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-expired-2018-guideline');
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-unavailable-camp-api');
    const unverified = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-wb');

    expect(evaluateSourceFreshness(conflicting).status).toBe('conflicting');
    expect(evaluateSourceFreshness(expired).status).toBe('expired');
    expect(evaluateSourceFreshness(unavailable).status).toBe('unavailable');
    expect(evaluateSourceFreshness(unverified).status).toBe('unverified');
  });

  it('flags missing URL or missing/invalid date safely', () => {
    expect(
      evaluateSourceFreshness({ dataStatus: 'active', url: '', lastVerifiedDate: '2026-12-30' }).status,
    ).toBe('unavailable');
    expect(
      evaluateSourceFreshness({ dataStatus: 'active', url: 'https://www.swavlambancard.gov.in/', lastVerifiedDate: '2026-02-30' }).status,
    ).toBe('unverified');
    expect(evaluateSourceFreshness(null).status).toBe('unverified');
  });
});

describe('calculateAppealWindow', () => {
  it('calculates a valid 90-day statutory appeal window', () => {
    const res = calculateAppealWindow('2026-11-15', '2026-12-30');
    expect(res.state).toBe('within_window');
    expect(res.deadlineDate).toBe('2027-02-13');
    expect(res.daysRemaining).toBe(45);
  });

  it('marks windows <= 15 days remaining as urgent', () => {
    const res = calculateAppealWindow('2026-10-10', '2026-12-30');
    expect(res.state).toBe('urgent');
    expect(res.daysRemaining).toBeLessThanOrEqual(15);
  });

  it('handles past deadline, missing date, invalid date, and future date', () => {
    expect(calculateAppealWindow('2026-01-01', '2026-12-30').state).toBe('past_window');
    expect(calculateAppealWindow('', '2026-12-30').state).toBe('missing_date');
    expect(calculateAppealWindow('2026-02-31', '2026-12-30').state).toBe('invalid_date');
    expect(calculateAppealWindow('2027-01-15', '2026-12-30').state).toBe('future_date');
  });
});

describe('getDocumentVariants', () => {
  it('distinguishes single (Form-V) vs multiple (Form-VI) certificates', () => {
    const single = getDocumentVariants({ journey: 'fresh_assessment', disabilityScope: 'single' });
    expect(single.some((d) => d.id === 'form_v')).toBe(true);
    expect(single.some((d) => d.id === 'form_vi')).toBe(false);

    const multiple = getDocumentVariants({ journey: 'fresh_assessment', disabilityScope: 'multiple' });
    expect(multiple.some((d) => d.id === 'form_vi')).toBe(true);
    expect(multiple.some((d) => d.id === 'form_v')).toBe(false);
  });

  it('filters Form-VII color band by assessed percentage band', () => {
    const yellow = getDocumentVariants({ journey: 'cross_state_move', percentageBand: 'band_40_to_79' });
    expect(yellow.some((d) => d.id === 'form_vii_yellow')).toBe(true);
    expect(yellow.some((d) => d.id === 'form_vii_white')).toBe(false);
    expect(yellow.some((d) => d.id === 'form_vii_blue')).toBe(false);
  });

  it('includes minor/guardian and legacy certificate variants when flagged', () => {
    const docs = getDocumentVariants({
      journey: 'correction',
      isMinor: true,
      hasLegacyCert: true,
    });
    expect(docs.some((d) => d.id === 'minor_guardian_variant')).toBe(true);
    expect(docs.some((d) => d.id === 'legacy_paper_cert')).toBe(true);
  });
});

describe('routeJurisdiction & cross-state branching', () => {
  it('falls back cleanly to OTHER for unknown state codes', () => {
    expect(getStateProfile('ZZ').code).toBe('OTHER');
  });

  it('distinguishes permanent UDID portability vs expired reassessment across states', () => {
    const permanent = routeJurisdiction({
      journey: 'cross_state_move',
      originStateCode: 'MH',
      destinationStateCode: 'KA',
      cardStatus: 'udid_permanent',
    });
    expect(permanent.portabilitySummary.requiresNewAssessment).toBe('no_unless_disputed_or_reassessed');
    expect(permanent.destinationState.name).toBe('Karnataka');

    const expired = routeJurisdiction({
      journey: 'cross_state_move',
      originStateCode: 'MH',
      destinationStateCode: 'TN',
      cardStatus: 'udid_temporary_expired',
    });
    expect(expired.portabilitySummary.requiresNewAssessment).toBe('likely');
    expect(expired.checklist.some((i) => i.id === 'opt_expired')).toBe(true);
  });

  it('surfaces freshness warnings when routing involves UP (stale) or WB (unverified)', () => {
    const routed = routeJurisdiction({
      journey: 'cross_state_move',
      originStateCode: 'UP',
      destinationStateCode: 'WB',
      cardStatus: 'legacy_state_paper',
    });
    expect(routed.freshnessWarnings.length).toBe(2);
    expect(routed.freshnessWarnings.some((w) => w.status === 'stale')).toBe(true);
    expect(routed.freshnessWarnings.some((w) => w.status === 'unverified')).toBe(true);
  });

  it('flags validation error when origin and destination match in cross_state_move', () => {
    const routed = routeJurisdiction({
      journey: 'cross_state_move',
      originStateCode: 'MH',
      destinationStateCode: 'MH',
    });
    expect(routed.validation.valid).toBe(false);
    expect(routed.validation.errors.destinationStateCode).toBeTruthy();
  });

  it('includes minor checklist item and appeal window when applicable', () => {
    const checklist = buildChecklist({
      journey: 'fresh_assessment',
      originStateCode: 'DL',
      isMinor: true,
    });
    expect(checklist.some((i) => i.id === 'opt_minor')).toBe(true);

    const appeal = routeJurisdiction({
      journey: 'appeal_rejection',
      originStateCode: 'KL',
      cardStatus: 'rejected_form_viii',
      rejectionDate: '2026-12-01',
    });
    expect(appeal.appealWindow.deadlineDate).toBe('2027-03-01');
  });

  it('produces valid summaries, JSON/CSV exports, and redacted gap drafts', () => {
    const routed = routeJurisdiction({
      journey: 'cross_state_move',
      originStateCode: 'MH',
      destinationStateCode: 'KA',
      cardStatus: 'udid_permanent',
    });
    const summary = buildPreparationSummary(routed, { cs_validity: true });
    expect(summary).toContain('NOT a government application');
    expect(summary).toContain('[x]');

    const json = JSON.parse(exportChecklistJson(routed, { cs_validity: true }));
    expect(json.originState).toBe('MH');
    expect(json.destinationState).toBe('KA');

    const csv = exportChecklistCsv(routed, { cs_validity: true });
    expect(csv).toContain('"Done","Group","Step"');

    const draft = buildSourceGapDraft({
      topic: '=HYPERLINK("bad") portal',
      stateCode: 'MH',
      issueType: 'broken_link',
      officialUrl: 'javascript:alert(1)',
      details: 'Test phone 9876543210 and Aadhaar 1234 5678 9012 and UDID MH0123456789012345.',
    });
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('1234 5678 9012');
    expect(draft).not.toContain('MH0123456789012345');
    expect(draft).not.toContain('javascript:');
  });

  it('ensures every state profile links to a valid source id', () => {
    const ids = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const state of STATE_PROFILES) {
      expect(ids.has(state.localPortalSourceId)).toBe(true);
    }
  });
});
