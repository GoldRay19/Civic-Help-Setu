import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_CHECKLIST,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildAdminSourceDraft,
  buildPreparationExport,
  calculateStatutoryWindow,
  computeChecklistProgress,
  evaluateSourceFreshness,
  resolveTribunalRoute,
  summarizeSourceAudit,
} from './engine.js';

describe('evaluateSourceFreshness & summarizeSourceAudit', () => {
  it('flags sources older than 180 days as stale', () => {
    const kerala = OFFICIAL_SOURCES.find((s) => s.id === 'src-kl-sjd');
    const result = evaluateSourceFreshness(kerala, '2026-12-29');
    expect(result.effectiveStatus).toBe('stale');
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('preserves unavailable and conflicting source statuses transparently', () => {
    const up = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-sw-unavailable');
    const sec16 = OFFICIAL_SOURCES.find((s) => s.id === 'src-sec16-appeal-conflict');
    expect(evaluateSourceFreshness(up, '2026-12-29').effectiveStatus).toBe('unavailable');
    expect(evaluateSourceFreshness(sec16, '2026-12-29').effectiveStatus).toBe('conflicting');
  });

  it('downgrades verified records with missing metadata or unsafe URLs', () => {
    const missingMeta = evaluateSourceFreshness(
      {
        id: 'x',
        url: 'https://socialjustice.gov.in/',
        lastVerifiedDate: '',
        jurisdiction: '',
        dataStatus: 'verified',
      },
      '2026-12-29'
    );
    expect(missingMeta.effectiveStatus).toBe('missing_metadata');

    const unsafeUrl = evaluateSourceFreshness(
      {
        id: 'y',
        url: 'javascript:alert(1)',
        lastVerifiedDate: '2026-12-29',
        jurisdiction: 'Central / India',
        dataStatus: 'verified',
      },
      '2026-12-29'
    );
    expect(unsafeUrl.effectiveStatus).toBe('unavailable');
    expect(unsafeUrl.safeUrl).toBe('');
  });

  it('summarizes counts accurately for admin audit', () => {
    const audit = summarizeSourceAudit(OFFICIAL_SOURCES, '2026-12-29');
    expect(audit.counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(audit.counts.stale).toBeGreaterThanOrEqual(1);
    expect(audit.counts.unavailable).toBeGreaterThanOrEqual(1);
    expect(audit.counts.conflicting).toBeGreaterThanOrEqual(2);
  });
});

describe('resolveTribunalRoute branching & state variations', () => {
  it('routes Delhi claims to ADM-headed Maintenance Tribunal (state variation)', () => {
    const result = resolveTribunalRoute({
      stateId: 'delhi',
      applicantRole: 'senior_citizen',
      claimType: 'monthly_maintenance',
      residenceBasis: 'applicant_current',
      parallelClaim: 'none',
    });
    expect(result.ok).toBe(true);
    expect(result.recommendedForum).toContain('Additional District Magistrate (ADM)');
    expect(result.recommendedStage.id).toBe('stage-2-jurisdiction');
  });

  it('routes appeals to Appellate Tribunal and adds Section 16 conflict caveat', () => {
    const result = resolveTribunalRoute({
      stateId: 'maharashtra',
      applicantRole: 'child_or_relative',
      claimType: 'appeal_against_order',
      residenceBasis: 'respondent_resides',
      parallelClaim: 'none',
    });
    expect(result.ok).toBe(true);
    expect(result.recommendedForum).toContain('District Collector');
    expect(result.recommendedStage.id).toBe('stage-6-appeal');
    expect(result.warnings.some((w) => w.includes('Section 16(1)'))).toBe(true);
  });

  it('flags immediate safety risk as urgent and prioritizes 112 / Elderline 14567', () => {
    const result = resolveTribunalRoute({
      stateId: 'tamil_nadu',
      applicantRole: 'senior_citizen',
      claimType: 'interim_support',
      residenceBasis: 'applicant_current',
      parallelClaim: 'bnss_144_pending',
      immediateSafetyRisk: true,
    });
    expect(result.ok).toBe(true);
    expect(result.urgencyLevel).toBe('urgent');
    expect(result.warnings.some((w) => w.includes('112'))).toBe(true);
    expect(result.warnings.some((w) => w.includes('Section 12'))).toBe(true);
  });

  it('warns parent under 60 about Section 23 property revocation text', () => {
    const result = resolveTribunalRoute({
      stateId: 'karnataka',
      applicantRole: 'parent_under_60',
      claimType: 'property_transfer_revocation',
      residenceBasis: 'uncertain',
      parallelClaim: 'unsure',
    });
    expect(result.ok).toBe(true);
    expect(result.warnings.some((w) => w.includes('Section 23'))).toBe(true);
    expect(result.warnings.some((w) => w.includes('Section 6(1)'))).toBe(true);
  });

  it('falls back transparently for uncatalogued states and unavailable UP portal', () => {
    const up = resolveTribunalRoute({ stateId: 'uttar_pradesh' });
    expect(up.ok).toBe(true);
    expect(up.warnings.some((w) => w.includes('not verified/available'))).toBe(true);

    const other = resolveTribunalRoute({ stateId: 'non_existent_state_key' });
    expect(other.ok).toBe(true);
    expect(other.profile.id).toBe('other_state_ut');
  });

  it('never invents filing fee values in any state profile', () => {
    STATE_PROFILES.forEach((profile) => {
      expect(profile.filingFee.toLowerCase()).toContain('not verified');
    });
  });

  it('rejects invalid routing inputs cleanly', () => {
    const invalid = resolveTribunalRoute({
      applicantRole: 'unknown_role',
      claimType: 'invalid_claim',
      referenceDate: '2026-02-30',
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.applicantRole).toBeTruthy();
    expect(invalid.errors.claimType).toBeTruthy();
    expect(invalid.errors.referenceDate).toBeTruthy();
  });
});

describe('calculateStatutoryWindow', () => {
  it('computes 90-day and 120-day disposal targets from notice service date', () => {
    const res = calculateStatutoryWindow({
      eventType: 'notice_served',
      eventDate: '2026-10-01',
      referenceDate: '2026-12-29',
    });
    expect(res.ok).toBe(true);
    expect(res.targetDate).toBe('2026-12-30');
    expect(res.extendedDate).toBe('2027-01-29');
    expect(res.daysRemaining).toBe(1);
    expect(res.status).toBe('due_soon');
  });

  it('computes 60-day appeal window and flags past windows', () => {
    const res = calculateStatutoryWindow({
      eventType: 'order_passed',
      eventDate: '2026-10-01',
      referenceDate: '2026-12-29',
    });
    expect(res.ok).toBe(true);
    expect(res.targetDate).toBe('2026-11-30');
    expect(res.daysRemaining).toBe(-29);
    expect(res.status).toBe('past_window');
    expect(res.caveat).toContain('sufficient cause');
  });

  it('rejects invalid calendar dates', () => {
    const res = calculateStatutoryWindow({ eventType: 'order_passed', eventDate: '2026-02-31' });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('YYYY-MM-DD');
  });
});

describe('checklist progress, privacy-safe export & admin draft validator', () => {
  it('computes checklist progress safely', () => {
    const list = DOCUMENT_CHECKLIST.slice(0, 4);
    expect(computeChecklistProgress(list, ['doc-age-identity', 'doc-residence'])).toEqual({
      completed: 2,
      total: 4,
      percent: 50,
    });
    expect(computeChecklistProgress([], [])).toEqual({ completed: 0, total: 0, percent: 0 });
  });

  it('redacts sensitive identifiers in preparation export', () => {
    const route = resolveTribunalRoute({ stateId: 'maharashtra' });
    const exported = buildPreparationExport({
      route,
      checkedIds: ['doc-age-identity'],
      followUpEntries: [
        {
          stageId: 'stage-1-prepare',
          title: 'Call 9876543210 regarding receipt',
          notes: 'Aadhaar 1234 5678 9012 and email test@example.com',
        },
      ],
    });
    const text = JSON.stringify(exported);
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('test@example.com');
  });

  it('validates and redacts administrator source drafts', () => {
    const bad = buildAdminSourceDraft({
      id: 'BAD ID',
      title: 'No',
      authority: '',
      jurisdiction: '',
      url: 'javascript:alert(1)',
      lastVerifiedDate: '2026-13-01',
      dataStatus: 'verified',
      dataKind: 'official_reference',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);

    const good = buildAdminSourceDraft({
      id: 'src-bihar-sw',
      title: 'Bihar Social Welfare Department Senior Citizen Rules',
      authority: 'Government of Bihar',
      jurisdiction: 'Bihar',
      url: 'https://state.bihar.gov.in/',
      lastVerifiedDate: '2026-12-29',
      dataStatus: 'verified',
      dataKind: 'official_reference',
      coverage: 'Bihar Rules guidance',
      notes: 'Reviewer contact 9876543210 redacted',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.notes).not.toContain('9876543210');
    expect(good.redactedFindings.length).toBeGreaterThan(0);
    expect(good.jsonPatch).toContain('src-bihar-sw');
  });
});
