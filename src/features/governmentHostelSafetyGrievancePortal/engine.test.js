import { describe, it, expect } from 'vitest';
import {
  daysBetweenIsoDates,
  evaluateFreshness,
  getMergedSources,
  getMergedDisclosures,
  resolveWorkflowPlan,
  computeGovernanceMetrics,
  buildCorrectionReportDraft,
  buildAdminOverrideRecord,
  filterSources,
  buildRedactedTextExport,
  buildSourcesCsvExport,
} from './engine.js';
import { OFFICIAL_SOURCES } from './catalog.js';

describe('freshness evaluation', () => {
  it('computes calendar day differences accurately', () => {
    expect(daysBetweenIsoDates('2026-12-20', '2026-12-29')).toBe(9);
    expect(daysBetweenIsoDates('2026-04-05', '2026-12-29')).toBe(268);
    expect(daysBetweenIsoDates('2026-02-30', '2026-12-29')).toBeNull();
  });

  it('classifies verified, aging, expired, future, conflicting, incomplete, and unavailable', () => {
    expect(evaluateFreshness({ freshnessState: 'verified', lastVerifiedAt: '2026-12-20' }, '2026-12-29').status).toBe('verified');
    expect(evaluateFreshness({ freshnessState: 'verified', lastVerifiedAt: '2026-08-20' }, '2026-12-29').status).toBe('aging');
    expect(evaluateFreshness({ freshnessState: 'verified', lastVerifiedAt: '2026-04-05' }, '2026-12-29').status).toBe('expired');
    expect(evaluateFreshness({ freshnessState: 'verified', lastVerifiedAt: '2027-01-10' }, '2026-12-29').status).toBe('incomplete');
    expect(evaluateFreshness({ freshnessState: 'conflicting', lastVerifiedAt: '2026-12-01' }, '2026-12-29').status).toBe('conflicting');
    expect(evaluateFreshness({ freshnessState: 'incomplete', lastVerifiedAt: '2026-12-01' }, '2026-12-29').status).toBe('incomplete');
    expect(evaluateFreshness({ freshnessState: 'unavailable', lastVerifiedAt: null }, '2026-12-29').status).toBe('unavailable');
    expect(evaluateFreshness({ freshnessState: 'verified', lastVerifiedAt: null }, '2026-12-29').badgeLabel).toBe('[NO DATE]');
  });
});

describe('workflow routing & local variations', () => {
  it('routes university hostel complaints to UGC GRC and Ombudsperson', () => {
    const plan = resolveWorkflowPlan({
      institutionVariantId: 'university_public_hostel',
      stateId: 'maharashtra',
      areaType: 'urban',
      topicId: 'fees',
    });
    expect(plan.authorityChain.some((s) => s.authority.includes('Ombudsperson'))).toBe(true);
    expect(plan.authorityChain.some((s) => s.portalUrl.includes('grievances.maharashtra.gov.in'))).toBe(true);
  });

  it('switches local desk between urban ULB and rural Gram Panchayat', () => {
    const urban = resolveWorkflowPlan({ areaType: 'urban', stateId: 'karnataka', topicId: 'facilities' });
    const rural = resolveWorkflowPlan({ areaType: 'rural', stateId: 'karnataka', topicId: 'facilities' });
    expect(urban.authorityChain[0].authority).toContain('ULB');
    expect(rural.authorityChain[0].authority).toContain('Gram Panchayat');
    expect(rural.authorityChain.some((s) => s.authority.includes('FSSAI'))).toBe(true);
  });

  it('handles residential school / minor safeguarding escalation', () => {
    const plan = resolveWorkflowPlan({
      institutionVariantId: 'residential_school_emrs',
      stateId: 'odisha',
      topicId: 'safety',
      residentProfile: 'minor_student',
    });
    expect(plan.authorityChain.some((s) => s.authority.includes('DCPU'))).toBe(true);
    expect(plan.authorityChain.some((s) => s.authority.includes('1098'))).toBe(true);
  });

  it('handles working women hostel safety routing with NCW and 181', () => {
    const plan = resolveWorkflowPlan({
      institutionVariantId: 'womens_working_hostel',
      stateId: 'delhi_nct',
      topicId: 'safety',
      residentProfile: 'woman_resident',
    });
    expect(plan.authorityChain.some((s) => s.authority.includes('NCW'))).toBe(true);
    expect(plan.authorityChain.some((s) => s.portalUrl.includes('pgms.delhi.gov.in'))).toBe(true);
  });

  it('handles ITI / Polytechnic technical institute variant', () => {
    const plan = resolveWorkflowPlan({
      institutionVariantId: 'iti_polytechnic_hostel',
      stateId: 'tamil_nadu',
      topicId: 'safety',
    });
    expect(plan.authorityChain.some((s) => s.authority.includes('Technical'))).toBe(true);
    expect(plan.authorityChain.some((s) => s.authority.includes('1800-180-5522'))).toBe(true);
  });

  it('bypasses local warden desk and prioritizes 112 under confidential/retaliation/immediate threat', () => {
    const plan = resolveWorkflowPlan({
      institutionVariantId: 'university_public_hostel',
      topicId: 'safety',
      confidentialMode: true,
      retaliationRisk: true,
      immediateSafetyThreat: true,
    });
    expect(plan.authorityChain[0].priority).toBe('critical');
    expect(plan.authorityChain[0].authority).toContain('112');
    const localStep = plan.authorityChain.find((s) => s.tier.startsWith('1.'));
    expect(localStep.bypassed).toBe(true);
    expect(plan.checklist.some((c) => c.id.endsWith('_conf'))).toBe(true);
  });

  it('adds PwD accommodation checklist item when residentProfile is pwd_resident', () => {
    const plan = resolveWorkflowPlan({
      residentProfile: 'pwd_resident',
      topicId: 'allotment',
    });
    expect(plan.checklist.some((c) => c.id.endsWith('_pwd'))).toBe(true);
  });

  it('surfaces transparent warnings for unmapped state, incomplete state, expired/conflicting/unavailable items, and invalid daysWaiting', () => {
    const unmapped = resolveWorkflowPlan({
      stateId: 'unmapped_state_ut',
      topicId: 'admission',
      daysWaiting: '45',
    });
    expect(unmapped.transparencyWarnings.some((w) => w.includes('unavailable'))).toBe(true);
    expect(unmapped.transparencyWarnings.some((w) => w.includes('45 day'))).toBe(true);

    const incomplete = resolveWorkflowPlan({ stateId: 'west_bengal', topicId: 'admission' });
    expect(incomplete.transparencyWarnings.some((w) => w.includes('incomplete'))).toBe(true);

    const invalidDays = resolveWorkflowPlan({ daysWaiting: 'abc' });
    expect(invalidDays.daysWaitingInvalid).toBe(true);
    expect(invalidDays.validDaysWaiting).toBeNull();
  });
});

describe('admin overrides, correction drafts, filters & exports', () => {
  it('merges administrator overrides into sources and disclosures', () => {
    const ov = buildAdminOverrideRecord({
      targetType: 'source',
      targetId: 'src_mh_hmas',
      status: 'verified',
      lastVerifiedAt: '2026-12-28',
      sourceUrl: 'https://hmas.mahait.org/',
      note: 'Re-verified Maharashtra HMAS hostel portal link.',
      reviewerRole: 'State Desk — West',
    });
    expect(ov.ok).toBe(true);
    const merged = getMergedSources([ov.override], '2026-12-29');
    const updated = merged.find((s) => s.id === 'src_mh_hmas');
    expect(updated.hasAdminOverride).toBe(true);
    expect(updated.freshness.status).toBe('verified');

    const dOv = buildAdminOverrideRecord({
      targetType: 'disclosure',
      targetId: 'fee_refund_expired_demo',
      status: 'verified',
      lastVerifiedAt: '2026-12-28',
      sourceUrl: 'https://www.ugc.gov.in/',
      note: 'Replaced expired snapshot with verified circular reference.',
    });
    const disclosures = getMergedDisclosures([dOv.override], '2026-12-29');
    const updatedDisclosure = disclosures.find((d) => d.id === 'fee_refund_expired_demo');
    expect(updatedDisclosure.hasAdminOverride).toBe(true);
    expect(updatedDisclosure.freshness.status).toBe('verified');
  });

  it('rejects correction drafts containing invalid fields or personal data without echoing values', () => {
    const bad = buildCorrectionReportDraft({
      issueType: 'broken_link',
      jurisdictionScope: 'M',
      officialUrl: 'http://insecure.example.com',
      summary: 'short',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const secretPhone = '9876543210';
    const withPii = buildCorrectionReportDraft({
      issueType: 'outdated_rule',
      jurisdictionScope: 'Maharashtra Hostels',
      officialUrl: 'https://sjsa.maharashtra.gov.in/',
      summary: `Call me at ${secretPhone} regarding the hostel circular update.`,
    });
    expect(withPii.ok).toBe(false);
    expect(withPii.blockedCategories).toContain('phone number');
    expect(withPii.errors.join(' ')).not.toContain(secretPhone);
  });

  it('blocks PII inside admin overrides', () => {
    const res = buildAdminOverrideRecord({
      targetType: 'disclosure',
      targetId: 'rule_welfare_elig',
      status: 'verified',
      lastVerifiedAt: '2026-12-28',
      sourceUrl: 'https://socialjustice.gov.in/',
      note: 'Contact resident@example.com for details about eligibility.',
    });
    expect(res.ok).toBe(false);
    expect(res.errors[0]).not.toContain('resident@example.com');
  });

  it('filters sources and computes governance metrics', () => {
    const all = getMergedSources([], '2026-12-29');
    const expired = filterSources(all, { status: 'expired' });
    expect(expired.length).toBeGreaterThanOrEqual(1);
    const demo = filterSources(all, { dataKind: 'illustrative_demo' });
    expect(demo.length).toBeGreaterThanOrEqual(2);
    const metrics = computeGovernanceMetrics({ referenceDate: '2026-12-29' });
    expect(metrics.totalSources).toBe(OFFICIAL_SOURCES.length);
    expect(metrics.expired).toBeGreaterThanOrEqual(1);
    expect(metrics.conflicting).toBeGreaterThanOrEqual(1);
  });

  it('redacts personal data in text export and neutralizes CSV formula injection', () => {
    const plan = resolveWorkflowPlan({ topicId: 'safety' });
    const txt = buildRedactedTextExport(plan, {
      checkedDocIds: [plan.checklist[0].id],
      notes: 'My email is student@example.org and phone 9876543210, Room No 402.',
    });
    expect(txt).not.toContain('student@example.org');
    expect(txt).not.toContain('9876543210');
    expect(txt).toContain('[REDACTED_EMAIL]');
    expect(txt).toContain('[REDACTED_PHONE]');

    const csv = buildSourcesCsvExport([
      {
        id: '=cmd',
        title: '+SUM(1,2)',
        authority: 'Auth',
        jurisdiction: 'All India',
        freshness: { status: 'verified' },
        lastVerifiedAt: '2026-12-20',
        dataKind: 'official_reference',
        ownerRole: 'Maintainer',
        reviewCadenceDays: 90,
        sourceUrl: 'https://www.ugc.gov.in/',
      },
    ]);
    expect(csv).toContain('"\'=cmd"');
    expect(csv).toContain('"\'+SUM(1,2)"');
  });
});
