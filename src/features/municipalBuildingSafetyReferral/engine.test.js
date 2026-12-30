import { describe, expect, it } from 'vitest';
import {
  buildJsonExportPayload,
  buildJurisdictionPlan,
  buildLocalCorrectionDraft,
  buildPlainTextSummary,
  evaluateSourceFreshness,
  filterDocuments,
  filterSources,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  const refDate = '2026-12-30';

  it('prioritizes unavailable and conflicting flags over age', () => {
    const unavailable = evaluateSourceFreshness(
      {
        id: 'u1',
        sourceUrl: 'https://e-nagarsewaup.gov.in/',
        lastVerifiedDate: '2026-12-25',
        reportedStatus: 'unavailable',
      },
      refDate,
    );
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.needsAttention).toBe(true);

    const conflicting = evaluateSourceFreshness(
      {
        id: 'c1',
        sourceUrl: 'https://portal.mcgm.gov.in/',
        lastVerifiedDate: '2026-12-25',
        reportedStatus: 'conflicting',
      },
      refDate,
    );
    expect(conflicting.status).toBe('conflicting');
    expect(conflicting.needsAttention).toBe(true);
  });

  it('flags missing or future dates as incomplete', () => {
    const missing = evaluateSourceFreshness(
      { id: 'm1', sourceUrl: 'https://enagar.gujarat.gov.in/', lastVerifiedDate: '', reportedStatus: 'verified' },
      refDate,
    );
    expect(missing.status).toBe('incomplete');

    const future = evaluateSourceFreshness(
      { id: 'f1', sourceUrl: 'https://ndma.gov.in/', lastVerifiedDate: '2027-01-10', reportedStatus: 'verified' },
      refDate,
    );
    expect(future.status).toBe('incomplete');

    const blockedUrl = evaluateSourceFreshness(
      { id: 'b1', sourceUrl: 'http://untrusted.example.com/', lastVerifiedDate: '2026-12-20', reportedStatus: 'verified' },
      refDate,
    );
    expect(blockedUrl.safeUrl).toBeNull();
    expect(blockedUrl.status).toBe('incomplete');
    expect(blockedUrl.needsAttention).toBe(true);
    expect(blockedUrl.reason).toContain('allowlist');
  });

  it('classifies stale (>180d), aging (>90d), and verified snapshots accurately', () => {
    const stale = evaluateSourceFreshness(
      { id: 's1', sourceUrl: 'https://www.indiacode.nic.in/', lastVerifiedDate: '2026-05-10', reportedStatus: 'verified' },
      refDate,
    );
    expect(stale.status).toBe('stale');

    const aging = evaluateSourceFreshness(
      { id: 'a1', sourceUrl: 'https://ndma.gov.in/', lastVerifiedDate: '2026-08-22', reportedStatus: 'verified' },
      refDate,
    );
    expect(aging.status).toBe('aging');

    const fresh = evaluateSourceFreshness(
      { id: 'v1', sourceUrl: 'https://112.gov.in/', lastVerifiedDate: '2026-11-18', reportedStatus: 'verified' },
      refDate,
    );
    expect(fresh.status).toBe('verified');
    expect(fresh.needsAttention).toBe(false);
  });
});

describe('buildJurisdictionPlan', () => {
  it('routes four governance tiers and flags MH >30y s.353B rule and conflicting audit guidance', () => {
    const plan = buildJurisdictionPlan({
      stateCode: 'MH',
      buildingAge: 'over_30',
      riskScenario: 'overdue_audit',
      noticeStatus: 'conflicting_reports',
      localBodyType: 'municipal_corporation',
    });

    expect(plan.authorityTiers).toHaveLength(4);
    expect(plan.authorityTiers.map((t) => t.tier)).toEqual([
      'central',
      'state',
      'district',
      'local_body',
    ]);
    expect(plan.alerts.some((a) => a.id === 'alert_mh_audit')).toBe(true);
    expect(plan.alerts.some((a) => a.id === 'alert_conflict')).toBe(true);
    expect(plan.hasDataQualityWarnings).toBe(true);
  });

  it('surfaces imminent collapse alert and 112 escalation guidance', () => {
    const plan = buildJurisdictionPlan({
      stateCode: 'DL',
      riskScenario: 'imminent_hazard',
      complainantRole: 'sensitive_anonymous',
    });
    expect(plan.isImminent).toBe(true);
    expect(plan.alerts.some((a) => a.id === 'alert_imminent' && a.level === 'critical')).toBe(true);
    expect(plan.alerts.some((a) => a.id === 'alert_privacy')).toBe(true);
    expect(plan.documents.some((d) => d.id === 'doc_evacuation_essentials')).toBe(true);
  });

  it('handles cantonment board, development authority, and gram panchayat overlaps', () => {
    const cantonment = buildJurisdictionPlan({
      stateCode: 'KA',
      localBodyType: 'cantonment_board',
    });
    expect(cantonment.localBodyDetail.label).toContain('Cantonment');
    expect(cantonment.alerts.some((a) => a.id === 'alert_jurisdiction_overlap')).toBe(true);
    expect(cantonment.pointOfUseSources.some((s) => s.id === 'central_cpgrams')).toBe(true);

    const rural = buildJurisdictionPlan({
      stateCode: 'KL',
      localBodyType: 'gram_panchayat',
    });
    expect(rural.localBodyDetail.note).toContain('Gram Panchayat');
  });

  it('falls back safely for unknown state codes or invalid enum inputs', () => {
    const plan = buildJurisdictionPlan({
      stateCode: 'ZZ',
      riskScenario: 'bogus',
      localBodyType: 'unknown_tier',
    });
    expect(plan.answers.stateCode).toBe('OTHER');
    expect(plan.stateProfile.code).toBe('OTHER');
    expect(plan.authorityTiers).toHaveLength(4);
  });

  it('surfaces Kerala s. 411 and s. 509 Tribunal context accurately', () => {
    const plan = buildJurisdictionPlan({ stateCode: 'KL' });
    expect(plan.stateProfile.primaryAct).toContain('411');
    expect(plan.stateProfile.conflictingReportMechanism).toContain('Tribunal');
  });

  it('adds building-type, non-MH over-30 age, repair-notice, and unsure local-body guidance', () => {
    const underConstruction = buildJurisdictionPlan({
      stateCode: 'DL',
      buildingType: 'under_construction',
      noticeStatus: 'repair_or_audit_notice',
      localBodyType: 'unsure_local_body',
    });
    expect(underConstruction.alerts.some((a) => a.id === 'alert_under_construction')).toBe(true);
    expect(underConstruction.alerts.some((a) => a.id === 'alert_jurisdiction_overlap')).toBe(true);
    expect(underConstruction.documents.some((d) => d.id === 'doc_alteration_permit')).toBe(true);
    expect(underConstruction.documents.some((d) => d.id === 'doc_notice_copy')).toBe(true);

    const commercial = buildJurisdictionPlan({
      stateCode: 'KA',
      buildingType: 'commercial_public',
      buildingAge: 'over_30',
    });
    expect(commercial.alerts.some((a) => a.id === 'alert_public_assembly')).toBe(true);
    expect(commercial.alerts.some((a) => a.id === 'alert_age_audit_general')).toBe(true);

    const oldTenanted = buildJurisdictionPlan({
      stateCode: 'WB',
      buildingType: 'old_tenanted',
    });
    expect(oldTenanted.alerts.some((a) => a.id === 'alert_old_tenanted')).toBe(true);
  });
});

describe('filtering, exports, and correction draft builder', () => {
  it('filters sources and documents accurately and supports empty matches', () => {
    const plan = buildJurisdictionPlan({ stateCode: 'MH' });
    const unavailable = filterSources(plan.allSources, { status: 'unavailable' });
    expect(unavailable.some((s) => s.id === 'up_enagarsewa')).toBe(true);

    const none = filterSources(plan.allSources, { query: 'zzz-nonexistent-authority-xyz' });
    expect(none).toHaveLength(0);

    const noDocs = filterDocuments(plan.documents, { query: 'zzz-no-match-xyz' });
    expect(noDocs).toHaveLength(0);
  });

  it('builds safe local exports with transmitted: false and forbidden keys stripped', () => {
    const plan = buildJurisdictionPlan({
      stateCode: 'MH',
      riskScenario: 'imminent_hazard',
    });
    const text = buildPlainTextSummary(plan, ['doc_observation_log']);
    expect(text).toContain('Transmitted: false');
    expect(text).toContain('Officially Confirmed: false');
    expect(text).toContain('[x] Dated Non-Intrusive Visual Observation Log');
    expect(text).toContain('ACTIVE CONTEXTUAL ALERTS:');
    expect(text).toContain('Fallback: Call BMC helpline 1916');

    const json = buildJsonExportPayload(plan, {
      checkedDocs: ['doc_observation_log', { bad: true }, 'doc_observation_log'],
      trackerEntries: [
        {
          label: 'East wall phone 98765 43210',
          maskedRef: 'GRV-2026-4321',
          aadhaar: '1111 2222 3333',
          phone: '9876543210',
          note: 'Line1\nOwner: Alice Rao',
        },
      ],
      aadhaar: '1234 5678 9012',
      phone: '9876543210',
    });
    expect(json.transmitted).toBe(false);
    expect(json.officiallyConfirmed).toBe(false);
    expect(json.aadhaar).toBeUndefined();
    expect(json.phone).toBeUndefined();
    expect(json.checkedDocs).toEqual(['doc_observation_log']);
    expect(json.trackerEntries).toHaveLength(1);
    expect(json.trackerEntries[0].aadhaar).toBeUndefined();
    expect(json.trackerEntries[0].phone).toBeUndefined();
    expect(json.trackerEntries[0].label).toContain('[REDACTED-PHONE]');
    expect(json.trackerEntries[0].note).toContain('Owner: [REDACTED-NAME]');
    expect(json.trackerEntries[0].maskedRef).toBe('********4321');
  });

  it('rejects non-official URLs and marks valid correction drafts local-only', () => {
    const bad = buildLocalCorrectionDraft({
      sourceId: 'mh_mcgm',
      issueType: 'broken_or_moved_url',
      suggestedUrl: 'https://evil.example.com/fake',
      summary: 'Updated structural audit notice link was found.',
    });
    expect(bad.draft).toBeNull();
    expect(bad.errors.length).toBeGreaterThan(0);

    const good = buildLocalCorrectionDraft({
      sourceId: 'mh_mcgm',
      issueType: 'conflicting_local_circular',
      suggestedUrl: 'https://portal.mcgm.gov.in/',
      summary: 'Ward circular updated by BMC; owner email test@example.com removed.',
    });
    expect(good.draft).not.toBeNull();
    expect(good.draft.isLocalDraftOnly).toBe(true);
    expect(good.draft.transmitted).toBe(false);
    expect(good.draft.officiallyConfirmed).toBe(false);
    expect(good.draft.summary).toContain('[REDACTED-EMAIL]');
  });
});