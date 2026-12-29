import { describe, it, expect } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  applyAdminSourceUpdate,
  buildAdminAuditSummary,
  buildSafeComplaintDraft,
  createFollowUpEntry,
  evaluateSourceFreshness,
  exportFollowUpCsv,
  mergeSourcesWithOverrides,
  resolvePensionRoute,
} from './engine.js';
import { safeHttpsUrl } from './privacy.js';
import { DEFAULT_REFERENCE_DATE, validateSourceRecord } from './schema.js';

describe('catalog integrity & source provenance', () => {
  it('every OFFICIAL_SOURCES record passes schema validation', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('every verified source uses an HTTPS URL without credentials', () => {
    const verified = OFFICIAL_SOURCES.filter((s) => s.dataStatus === 'verified');
    expect(verified.length).toBeGreaterThan(15);
    for (const source of verified) {
      expect(safeHttpsUrl(source.url), source.id).toMatch(/^https:\/\//);
    }
  });

  it('every state profile references valid source ids', () => {
    const ids = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const st of STATE_PROFILES) {
      expect(ids.has(st.portalSourceId), `${st.id} portalSourceId`).toBe(true);
      expect(ids.has(st.grievanceSourceId), `${st.id} grievanceSourceId`).toBe(true);
    }
  });
});

describe('evaluateSourceFreshness', () => {
  it('flags missing, unavailable, conflicting, expired, stale, and future dates transparently', () => {
    expect(evaluateSourceFreshness(null, DEFAULT_REFERENCE_DATE).effectiveStatus).toBe('missing_source');

    const unavail = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-unavailable-portal');
    expect(evaluateSourceFreshness(unavail, DEFAULT_REFERENCE_DATE).effectiveStatus).toBe('unavailable');

    const conflict = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-conflicting-window');
    expect(evaluateSourceFreshness(conflict, DEFAULT_REFERENCE_DATE).effectiveStatus).toBe('conflicting');

    const expired = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-expired-camp');
    expect(evaluateSourceFreshness(expired, DEFAULT_REFERENCE_DATE).effectiveStatus).toBe('expired');

    const stale = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-sspy');
    const staleRes = evaluateSourceFreshness(stale, DEFAULT_REFERENCE_DATE);
    expect(staleRes.effectiveStatus).toBe('stale');
    expect(staleRes.needsAttention).toBe(true);
    expect(staleRes.daysSinceVerified).toBeGreaterThan(180);

    const futureRes = evaluateSourceFreshness(
      { ...stale, dataStatus: 'verified', lastVerifiedDate: '2027-02-01' },
      '2026-12-29'
    );
    expect(futureRes.needsAttention).toBe(true);
    expect(futureRes.statusLabel).toContain('Future');
  });
});

describe('resolvePensionRoute branching & validation', () => {
  it('rejects invalid query inputs cleanly', () => {
    const res = resolvePensionRoute({
      problemArea: 'invalid_area',
      monthsDelayed: 999,
      referenceDate: '2026-02-30',
      daysSinceBankComplaint: -4,
    });
    expect(res.valid).toBe(false);
    expect(res.route).toBeNull();
    expect(res.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('routes UP NSAP pensioners with stale-source warning and Jansunwai escalation', () => {
    const res = resolvePensionRoute({
      schemeId: 'nsap_ignoaps',
      stateId: 'up',
      problemArea: 'life_certificate_channel',
      ageBand: '80_plus',
      mobilityMode: 'home_doorstep',
    });
    expect(res.valid).toBe(true);
    expect(res.route.cycleGuidance).toContain('500/month');
    expect(res.route.freshnessWarnings.some((w) => w.sourceId === 'src-up-sspy')).toBe(true);
    expect(res.route.escalationLadder.some((s) => s.source?.id === 'src-up-jansunwai')).toBe(true);
    expect(res.route.channels[0].id).toBe('ch-ippb-doorstep');
  });

  it('routes Central Civil 80+ to early Oct–Nov window and CPENGRAMS', () => {
    const res = resolvePensionRoute({
      schemeId: 'central_civil_cpao',
      stateId: 'mh',
      problemArea: 'life_certificate_channel',
      ageBand: '80_plus',
      mobilityMode: 'bedridden_exception',
    });
    expect(res.valid).toBe(true);
    expect(res.route.cycleGuidance).toContain('1 Oct–30 Nov');
    expect(res.route.channels[0].id).toBe('ch-bedridden-exception');
    expect(res.route.checklist.some((c) => c.id === 'doc-medical-exception')).toBe(true);
    expect(res.route.escalationLadder.some((s) => s.source?.id === 'src-cpengrams')).toBe(true);
  });

  it('routes Defence SPARSH and EPFO EPS-95 to their distinct portals', () => {
    const sparsh = resolvePensionRoute({
      schemeId: 'defence_sparsh',
      problemArea: 'auth_failure',
      authFailureId: 'wrong_pda_selected',
    });
    expect(sparsh.valid).toBe(true);
    expect(sparsh.route.authFailure.id).toBe('wrong_pda_selected');
    expect(sparsh.route.escalationLadder.some((s) => s.source?.id === 'src-sparsh')).toBe(true);
    expect(sparsh.route.escalationLadder.some((s) => s.source?.id === 'src-cpengrams')).toBe(true);

    const epfo = resolvePensionRoute({
      schemeId: 'epfo_eps95',
      problemArea: 'delayed_credit',
      monthsDelayed: '4',
    });
    expect(epfo.valid).toBe(true);
    expect(epfo.route.delayNotice).toContain('4 month(s)');
    expect(epfo.route.escalationLadder.some((s) => s.source?.id === 'src-epfigms')).toBe(true);
    expect(epfo.route.escalationLadder.some((s) => s.source?.id === 'src-cpengrams')).toBe(false);
  });

  it('enforces the RBI CMS 30-day bank-complaint prerequisite transparently', () => {
    const tooEarly = resolvePensionRoute({
      schemeId: 'state_old_age',
      stateId: 'ka',
      problemArea: 'bank_correction',
      paymentIssueId: 'npci_dbt_inactive',
      daysSinceBankComplaint: '12',
      bankRejectedComplaint: false,
    });
    const earlyRbi = tooEarly.route.escalationLadder.find((s) => s.source?.id === 'src-rbi-cms');
    expect(earlyRbi.rbiEligible).toBe(false);
    expect(earlyRbi.timelineNote).toContain('18 day(s) remain');

    const readyByDays = resolvePensionRoute({
      schemeId: 'state_old_age',
      stateId: 'ka',
      problemArea: 'bank_correction',
      paymentIssueId: 'account_frozen_dormant_merged',
      daysSinceBankComplaint: '31',
    });
    expect(readyByDays.route.escalationLadder.find((s) => s.source?.id === 'src-rbi-cms').rbiEligible).toBe(true);

    const readyByReject = resolvePensionRoute({
      schemeId: 'state_old_age',
      stateId: 'tn',
      problemArea: 'escalation',
      daysSinceBankComplaint: '5',
      bankRejectedComplaint: true,
    });
    expect(readyByReject.route.escalationLadder.find((s) => s.source?.id === 'src-rbi-cms').rbiEligible).toBe(true);
  });

  it('warns when age band is under 60 and hides medical exception when not bedridden', () => {
    const res = resolvePensionRoute({
      schemeId: 'nsap_ignoaps',
      stateId: 'kl',
      ageBand: 'under_60_check',
      mobilityMode: 'self_digital',
    });
    expect(res.route.ageWarning).toContain('60+');
    expect(res.route.checklist.some((c) => c.id === 'doc-medical-exception')).toBe(false);
  });
});

describe('drafts, follow-up entries, and CSV exports', () => {
  it('redacts sensitive data in generated complaint draft and flags non-submission', () => {
    const { route } = resolvePensionRoute({
      schemeId: 'state_old_age',
      stateId: 'rj',
      problemArea: 'bank_correction',
      paymentIssueId: 'pfms_validation_rejected',
      monthsDelayed: '3',
    });
    const draft = buildSafeComplaintDraft(route, {
      officeName: 'District Treasury Office',
      actionDate: '2026-12-29',
      notes: 'Aadhaar 1234 5678 9012, account 12345678901234, IFSC SBIN0001234, OTP 654321',
      checkedLabels: ['Updated bank passbook'],
    });
    expect(draft).not.toContain('1234 5678 9012');
    expect(draft).not.toContain('12345678901234');
    expect(draft).not.toContain('SBIN0001234');
    expect(draft).not.toContain('654321');
    expect(draft).toContain('NOT submitted');
  });

  it('validates follow-up entries and neutralizes CSV formula injection', () => {
    expect(createFollowUpEntry({ actionDate: 'bad', stage: 'invalid', channelOrOffice: 'x' }).valid).toBe(false);

    const created = createFollowUpEntry({
      actionDate: '2026-12-29',
      stage: 'grievance_filed',
      channelOrOffice: '=cmd|calc',
      summary: '+SUM(A1:A2) phone 9876543210',
      reminderDate: '2027-01-15',
    });
    expect(created.valid).toBe(true);
    const csv = exportFollowUpCsv([created.entry]);
    expect(csv).toContain('"\'=cmd|calc"');
    expect(csv).toContain('"\'+SUM(A1:A2)');
    expect(csv).not.toContain('9876543210');
  });
});

describe('admin content-maintenance updates', () => {
  it('rejects invalid URLs, missing review notes, bad expiry, missing conflict notes, and unknown ids', () => {
    const bad = applyAdminSourceUpdate({}, [], OFFICIAL_SOURCES, {
      sourceId: 'src-up-sspy',
      dataStatus: 'verified',
      lastVerifiedDate: '2026-12-29',
      expiresOn: '2026-11-01',
      sourceUrl: 'http://sspy-up.gov.in/',
      reviewNote: 'ok',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);

    const badConflict = applyAdminSourceUpdate({}, [], OFFICIAL_SOURCES, {
      sourceId: 'src-up-sspy',
      dataStatus: 'conflicting',
      lastVerifiedDate: '2026-12-29',
      sourceUrl: 'https://sspy-up.gov.in/',
      conflictNote: '',
      reviewNote: 'Checked two notices',
    });
    expect(badConflict.valid).toBe(false);

    const unknown = applyAdminSourceUpdate({}, [], OFFICIAL_SOURCES, {
      sourceId: 'src-does-not-exist',
      dataStatus: 'verified',
      lastVerifiedDate: '2026-12-29',
      sourceUrl: 'https://example.gov.in/',
      reviewNote: 'Trying unknown source',
    });
    expect(unknown.valid).toBe(false);
  });

  it('applies valid local override immutably and updates audit summary', () => {
    const before = buildAdminAuditSummary(OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    expect(before.stale).toBeGreaterThanOrEqual(1);
    expect(before.conflicting).toBeGreaterThanOrEqual(1);
    expect(before.expired).toBeGreaterThanOrEqual(1);
    expect(before.unavailable).toBeGreaterThanOrEqual(1);

    const updated = applyAdminSourceUpdate({}, [], OFFICIAL_SOURCES, {
      sourceId: 'src-up-sspy',
      dataStatus: 'verified',
      lastVerifiedDate: '2026-12-29',
      sourceUrl: 'https://sspy-up.gov.in/',
      reviewerLabel: 'Maintainer',
      reviewNote: 'Re-verified portal availability on Dec 29.',
    });
    expect(updated.valid).toBe(true);
    expect(updated.auditLog).toHaveLength(1);
    expect(updated.auditLog[0].previousStatus).toBe('stale');
    expect(updated.auditLog[0].newStatus).toBe('verified');

    const merged = mergeSourcesWithOverrides(OFFICIAL_SOURCES, updated.overrides);
    const after = buildAdminAuditSummary(merged, DEFAULT_REFERENCE_DATE);
    expect(after.localOverrides).toBe(1);
    expect(after.stale).toBe(before.stale - 1);
    // Original catalog must remain unmodified
    expect(OFFICIAL_SOURCES.find((s) => s.id === 'src-up-sspy').dataStatus).toBe('stale');
  });
});
