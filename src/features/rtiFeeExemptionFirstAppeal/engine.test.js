import { describe, expect, it } from 'vitest';
import {
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  addCalendarDays,
  applyAdminSourceUpdate,
  buildExportJson,
  buildFirstAppealDraft,
  buildRequestChecklist,
  buildRtiRequestDraft,
  buildSourcesCsv,
  calculateRtiAndAppealTimelines,
  compareCentralVsStateRules,
  diffCalendarDays,
  evaluateFeeAndExemption,
  evaluateRequestText,
  evaluateSourceStatus,
  resolveJurisdictionRouting,
  summarizeSourceHealth,
} from './engine.js';

describe('date helpers', () => {
  it('adds and diffs valid ISO dates accurately', () => {
    expect(addCalendarDays('2026-12-01', 30)).toBe('2026-12-31');
    expect(addCalendarDays('2026-12-30', 5)).toBe('2027-01-04');
    expect(diffCalendarDays('2026-12-01', '2026-12-31')).toBe(30);
  });

  it('returns empty string / null for invalid dates', () => {
    expect(addCalendarDays('2026-02-30', 5)).toBe('');
    expect(addCalendarDays('invalid', 10)).toBe('');
    expect(diffCalendarDays('2026-01-01', 'not-a-date')).toBeNull();
  });
});

describe('source freshness evaluation', () => {
  it('flags sources older than 180 days as stale', () => {
    const delhi = OFFICIAL_SOURCES.find((s) => s.id === 'src-dl-rtionline');
    const result = evaluateSourceStatus(delhi, '2026-12-29');
    expect(result.status).toBe('stale');
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('surfaces conflicting, expired, and unavailable edge cases transparently', () => {
    const conflict = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-conflicting-gateway');
    const expired = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-expired-circular');
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-unavailable-local-body');

    expect(evaluateSourceStatus(conflict, '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceStatus(expired, '2026-12-29').status).toBe('expired');
    expect(evaluateSourceStatus(unavailable, '2026-12-29').status).toBe('unavailable');
  });

  it('flags future verification dates as conflicting and missing dates as unverified', () => {
    expect(
      evaluateSourceStatus(
        {
          id: 't1',
          sourceUrl: 'https://rtionline.gov.in/',
          lastVerifiedDate: '2027-05-01',
          freshnessState: 'verified',
        },
        '2026-12-29',
      ).status,
    ).toBe('conflicting');

    expect(
      evaluateSourceStatus(
        {
          id: 't2',
          sourceUrl: 'https://rtionline.gov.in/',
          lastVerifiedDate: '',
          freshnessState: 'verified',
        },
        '2026-12-29',
      ).status,
    ).toBe('unverified');
  });

  it('summarizes health across catalog sources', () => {
    const summary = summarizeSourceHealth(OFFICIAL_SOURCES, GUIDE_META.referenceDate);
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.stale).toBeGreaterThanOrEqual(1);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.expired).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
    expect(summary.illustrativeCount).toBe(3);
  });
});

describe('jurisdiction routing', () => {
  it('applies Central override when Central authority tier is chosen in a state', () => {
    const routing = resolveJurisdictionRouting({
      jurisdictionId: 'gujarat',
      tierId: 'central',
    });
    expect(routing.isCentralOverride).toBe(true);
    expect(routing.effectiveProfile.id).toBe('central');
    expect(routing.effectiveProfile.applicationFeeInr).toBe(10);
    expect(routing.caveats.some((c) => c.includes('Central rule override'))).toBe(true);
  });

  it('preserves Gujarat ₹20 rule for state public authorities', () => {
    const routing = resolveJurisdictionRouting({
      jurisdictionId: 'gujarat',
      tierId: 'state',
    });
    expect(routing.isCentralOverride).toBe(false);
    expect(routing.effectiveProfile.applicationFeeInr).toBe(20);
  });

  it('adds local-body and Section 6(3) unsure-authority caveats', () => {
    const routing = resolveJurisdictionRouting({
      jurisdictionId: 'maharashtra',
      tierId: 'local_body',
      authorityExampleId: 'unsure',
    });
    expect(routing.caveats.some((c) => c.includes('local bodies'))).toBe(true);
    expect(routing.caveats.some((c) => c.includes('Section 6(3)'))).toBe(true);
  });

  it('falls back transparently to other_state_ut for unknown jurisdictions', () => {
    const routing = resolveJurisdictionRouting({
      jurisdictionId: 'nonexistent_state',
      tierId: 'state',
    });
    expect(routing.effectiveProfile.id).toBe('other_state_ut');
    expect(routing.effectiveProfile.applicationFeeInr).toBeNull();
  });
});

describe('fee and exemption calculation', () => {
  it('calculates Central RTI Rules 2012 fees accurately', () => {
    const routing = resolveJurisdictionRouting({ jurisdictionId: 'central', tierId: 'central' });
    const result = evaluateFeeAndExemption({
      routing,
      isBpl: false,
      pagesA3OrSmaller: 10,
      disksOrCds: 1,
      inspectionHours: 3,
      estimatedPostageInr: 70,
    });
    expect(result.valid).toBe(true);
    // 10 (app) + 20 (10*2 pages) + 50 (1 CD) + 10 (first hr free + 2*5) + 20 (70-50 postage) = 110
    expect(result.applicationFeeInr).toBe(10);
    expect(result.additionalFeesKnownInr).toBe(100);
    expect(result.totalEstimatedInr).toBe(110);
  });

  it('exempts BPL applicants only when valid proof is confirmed', () => {
    const routing = resolveJurisdictionRouting({ jurisdictionId: 'central', tierId: 'central' });
    const withProof = evaluateFeeAndExemption({
      routing,
      isBpl: true,
      hasValidBplProof: true,
      pagesA3OrSmaller: 25,
      estimatedPostageInr: 90,
    });
    expect(withProof.bplQualified).toBe(true);
    expect(withProof.totalEstimatedInr).toBe(0);

    const withoutProof = evaluateFeeAndExemption({
      routing,
      isBpl: true,
      hasValidBplProof: false,
      pagesA3OrSmaller: 5,
    });
    expect(withoutProof.bplQualified).toBe(false);
    expect(withoutProof.applicationFeeInr).toBe(10);
    expect(withoutProof.warnings.some((w) => w.includes('valid government-issued BPL'))).toBe(true);
  });

  it('waives additional supply charges under Section 7(6) when delayed beyond deadline', () => {
    const routing = resolveJurisdictionRouting({ jurisdictionId: 'central', tierId: 'central' });
    const res = evaluateFeeAndExemption({
      routing,
      isDelayedBeyondDeadline: true,
      pagesA3OrSmaller: 20,
      inspectionHours: 2,
    });
    expect(res.applicationFeeInr).toBe(10);
    expect(res.additionalFeesKnownInr).toBe(0);
    expect(res.totalEstimatedInr).toBe(10);
  });

  it('never invents unverified state copy rates when totalling', () => {
    const routing = resolveJurisdictionRouting({ jurisdictionId: 'maharashtra', tierId: 'state' });
    const res = evaluateFeeAndExemption({
      routing,
      pagesA3OrSmaller: 10,
    });
    expect(res.valid).toBe(true);
    expect(res.hasUnverifiedAdditional).toBe(true);
    expect(res.totalEstimatedInr).toBeNull();
  });

  it('rejects out-of-range numeric fee inputs', () => {
    const routing = resolveJurisdictionRouting({ jurisdictionId: 'central', tierId: 'central' });
    const res = evaluateFeeAndExemption({
      routing,
      pagesA3OrSmaller: -5,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });
});

describe('request text, checklists, and timelines', () => {
  it('flags >500-word Central guideline without saying rejection is allowed', () => {
    const central = JURISDICTION_PROFILES.find((j) => j.id === 'central');
    const longText = new Array(520).fill('record').join(' ');
    const audit = evaluateRequestText({ text: longText, effectiveProfile: central });
    expect(audit.words).toBe(520);
    expect(audit.exceedsGuideline).toBe(true);
    expect(audit.guidelineNote).toContain('cannot be rejected solely');
  });

  it('adapts document checklist for BPL and life/liberty flags', () => {
    const standard = buildRequestChecklist({ isBpl: false, isLifeOrLiberty: false });
    expect(standard.some((i) => i.id === 'doc-fee-instrument')).toBe(true);
    expect(standard.some((i) => i.id === 'doc-bpl-proof')).toBe(false);

    const urgentBpl = buildRequestChecklist({ isBpl: true, isLifeOrLiberty: true });
    expect(urgentBpl.some((i) => i.id === 'doc-bpl-proof')).toBe(true);
    expect(urgentBpl.some((i) => i.id === 'doc-fee-instrument')).toBe(false);
    expect(urgentBpl.some((i) => i.id === 'doc-life-liberty-basis')).toBe(true);
  });

  it('computes 30d, 35d APIO, 48h life/liberty, deemed refusal, and delay condonation', () => {
    const standard = calculateRtiAndAppealTimelines({
      filingDate: '2026-12-10',
      referenceDate: '2026-12-29',
    });
    expect(standard.valid).toBe(true);
    expect(standard.milestones.replyDeadlineDate).toBe('2027-01-09');
    expect(standard.milestones.firstAppealDeadlineDate).toBe('2027-02-08');
    expect(standard.milestones.isOverdue).toBe(false);

    const apio = calculateRtiAndAppealTimelines({
      filingDate: '2026-12-10',
      filedViaApio: true,
      referenceDate: '2026-12-29',
    });
    expect(apio.milestones.replyDeadlineDate).toBe('2027-01-14');

    const life = calculateRtiAndAppealTimelines({
      filingDate: '2026-12-20',
      isLifeOrLiberty: true,
      referenceDate: '2026-12-29',
    });
    expect(life.milestones.replyDeadlineDate).toBe('2026-12-22');
    expect(life.milestones.isOverdue).toBe(true);
    expect(life.milestones.freeInfoEligibleSec7_6).toBe(true);

    const lateAppeal = calculateRtiAndAppealTimelines({
      filingDate: '2026-09-01',
      responseDate: '2026-09-20',
      outcome: 'rejected',
      referenceDate: '2026-12-29',
    });
    expect(lateAppeal.milestones.needsCondonation).toBe(true);
    expect(lateAppeal.milestones.daysPastAppealWindow).toBeGreaterThan(0);
  });

  it('rejects invalid tracking dates cleanly', () => {
    const bad = calculateRtiAndAppealTimelines({
      filingDate: '2026-12-20',
      responseDate: '2026-12-01',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors[0]).toContain('earlier');
  });

  it('redacts sensitive data in generated request and First Appeal drafts', () => {
    const routing = resolveJurisdictionRouting({ jurisdictionId: 'central', tierId: 'central' });
    const reqDraft = buildRtiRequestDraft({
      routing,
      questionsText: 'My Aadhaar 1234 5678 9012 and phone 9876543210.',
    });
    expect(reqDraft).not.toContain('1234 5678 9012');
    expect(reqDraft).not.toContain('9876543210');

    const faDraft = buildFirstAppealDraft({
      routing,
      selectedGroundIds: ['no_response'],
      summaryNotes: 'Contact me at user@example.com for BPL card: BPL-123456',
    });
    expect(faDraft).not.toContain('user@example.com');
    expect(faDraft).not.toContain('BPL-123456');
    expect(faDraft).toContain('Deemed Refusal');
  });

  it('compares Central vs Gujarat rules accurately', () => {
    const comp = compareCentralVsStateRules('gujarat');
    const feeRow = comp.rows.find((r) => r.rule === 'Application fee');
    expect(feeRow.centralValue).toContain('₹10');
    expect(feeRow.selectedValue).toContain('₹20');
  });
});

describe('administrator source maintenance and exports', () => {
  it('applies valid local admin source updates and records an audit entry', () => {
    const res = applyAdminSourceUpdate(OFFICIAL_SOURCES, {
      sourceId: 'src-dl-rtionline',
      action: 'reverify',
      reviewDate: '2026-12-29',
      note: 'Re-checked Delhi RTI portal fee notice and login flow.',
    });
    expect(res.ok).toBe(true);
    expect(res.auditEntry.persistedToServer).toBe(false);
    const updated = res.sources.find((s) => s.id === 'src-dl-rtionline');
    expect(updated.lastVerifiedDate).toBe('2026-12-29');
    expect(evaluateSourceStatus(updated, '2026-12-29').status).toBe('verified');
  });

  it('rejects non-official URLs, missing sources, and sensitive notes in admin updates', () => {
    const badUrl = applyAdminSourceUpdate(OFFICIAL_SOURCES, {
      sourceId: 'src-dl-rtionline',
      action: 'update_url',
      reviewDate: '2026-12-29',
      proposedUrl: 'https://example.com/fake-rti',
      note: 'Attempted non-gov replacement domain.',
    });
    expect(badUrl.ok).toBe(false);

    const missingSource = applyAdminSourceUpdate(OFFICIAL_SOURCES, {
      sourceId: 'does-not-exist',
      action: 'reverify',
      reviewDate: '2026-12-29',
      note: 'Checking unknown source id failure path.',
    });
    expect(missingSource.ok).toBe(false);

    const sensitiveNote = applyAdminSourceUpdate(OFFICIAL_SOURCES, {
      sourceId: 'src-dl-rtionline',
      action: 'reverify',
      reviewDate: '2026-12-29',
      note: 'Verified with officer phone 9876543210 today.',
    });
    expect(sensitiveNote.ok).toBe(false);
  });

  it('produces safe JSON and formula-escaped CSV exports', () => {
    const json = buildExportJson({ note: 'Email test@example.com' });
    expect(json).not.toContain('test@example.com');
    expect(json).toContain('independentNotice');

    const csv = buildSourcesCsv([
      {
        id: 'formula-test',
        title: '=CMD|calc',
        jurisdiction: 'Test',
        authority: 'Test',
        tier: 'central',
        sourceUrl: 'https://rtionline.gov.in/',
        lastVerifiedDate: '2026-12-29',
        ruleVersion: 'v1',
        freshnessState: 'verified',
        dataKind: 'official_reference',
      },
    ]);
    expect(csv).toContain(`"'=CMD|calc"`);
  });
});
