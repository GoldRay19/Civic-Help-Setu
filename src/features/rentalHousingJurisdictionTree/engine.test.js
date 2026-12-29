import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  appendAuditEvent,
  applyConflictReview,
  buildCorrectionDraftText,
  buildExportBundleJson,
  buildLocalReportsCsv,
  buildPrivacySafeBrief,
  detectRecordConflicts,
  evaluateDecisionTree,
  evaluateSourceFreshness,
  searchGlossary,
} from './engine.js';
import { GLOSSARY_TERMS } from './translations.js';

const BASE_INPUT = {
  stateId: 'tamil_nadu',
  tenancyType: 'residential_private',
  issueCategory: 'security_deposit',
  agreementStatus: 'written_registered',
  rentBand: 'standard_market',
  urgentLockoutOrCutoff: false,
  priorNoticeSent: false,
  isPublicHousingAllotment: false,
  hasConsumerBrokerDispute: false,
  eligibleForLegalAid: false,
};

describe('rentalHousingJurisdictionTree engine', () => {
  it('routes MTA-aligned state (Tamil Nadu) to Rent Authority with 3-tier escalation', () => {
    const result = evaluateDecisionTree(BASE_INPUT, '2026-12-29');
    expect(result.ok).toBe(true);
    expect(result.primaryAuthority.id).toBe('rent_authority');
    expect(result.escalationChain.map((t) => t.authority.id)).toEqual([
      'rent_authority',
      'rent_court',
      'rent_tribunal',
    ]);
    expect(result.decisionPath.length).toBeGreaterThanOrEqual(6);
    expect(result.disclaimer).toMatch(/never submits/i);
  });

  it('overrides primary authority to emergency 112 during urgent lockout or cutoff', () => {
    const result = evaluateDecisionTree(
      { ...BASE_INPUT, urgentLockoutOrCutoff: true, issueCategory: 'illegal_eviction' },
      '2026-12-29'
    );
    expect(result.ok).toBe(true);
    expect(result.primaryAuthority.id).toBe('emergency_police');
    expect(result.uncertaintyState).toBe('emergency_safety_first');
    expect(result.secondaryAuthorities.some((a) => a.id === 'rent_authority')).toBe(true);
  });

  it('routes public housing allotment to public housing authority instead of private Rent Court', () => {
    const result = evaluateDecisionTree(
      { ...BASE_INPUT, stateId: 'maharashtra', isPublicHousingAllotment: true, issueCategory: 'public_allotment' },
      '2026-12-29'
    );
    expect(result.ok).toBe(true);
    expect(result.primaryAuthority.id).toBe('public_housing_authority');
  });

  it('routes paid broker/platform/PG service dispute to consumer commission (e-Jagriti)', () => {
    const result = evaluateDecisionTree(
      { ...BASE_INPUT, tenancyType: 'managed_pg_coliving', issueCategory: 'broker_platform_fee' },
      '2026-12-29'
    );
    expect(result.ok).toBe(true);
    expect(result.primaryAuthority.id).toBe('consumer_commission');
    expect(result.uncertaintyFlags.some((f) => /service operator/i.test(f))).toBe(true);
  });

  it('routes agreement registration to sub-registrar', () => {
    const result = evaluateDecisionTree(
      { ...BASE_INPUT, stateId: 'karnataka', issueCategory: 'agreement_registration' },
      '2026-12-29'
    );
    expect(result.ok).toBe(true);
    expect(result.primaryAuthority.id).toBe('sub_registrar');
  });

  it('routes Delhi standard market rent outside legacy threshold to Civil Court', () => {
    const result = evaluateDecisionTree(
      { ...BASE_INPUT, stateId: 'delhi', rentBand: 'standard_market' },
      '2026-12-29'
    );
    expect(result.ok).toBe(true);
    expect(result.primaryAuthority.id).toBe('civil_court');
  });

  it('flags stale source warnings for Assam (>180 days) and fallback uncertainty for unlisted UT', () => {
    const assam = evaluateDecisionTree({ ...BASE_INPUT, stateId: 'assam' }, '2026-12-29');
    expect(assam.uncertaintyFlags.some((f) => /stale/i.test(f))).toBe(true);

    const other = evaluateDecisionTree({ ...BASE_INPUT, stateId: 'other_ut' }, '2026-12-29');
    expect(other.uncertaintyState).toBe('ambiguous_conflict_present');
    expect(other.uncertaintyFlags.some((f) => /Fallback State\/UT/i.test(f))).toBe(true);
  });

  it('flags evidentiary risk on oral/unregistered agreements', () => {
    const result = evaluateDecisionTree(
      { ...BASE_INPUT, agreementStatus: 'oral_informal' },
      '2026-12-29'
    );
    expect(result.uncertaintyFlags.some((f) => /Unregistered or oral/i.test(f))).toBe(true);
  });

  it('adds ULB parallel channel for habitability / structural hazard', () => {
    const result = evaluateDecisionTree(
      { ...BASE_INPUT, stateId: 'maharashtra', issueCategory: 'habitability_repair' },
      '2026-12-29'
    );
    expect(result.secondaryAuthorities.some((a) => a.id === 'ulb_municipal')).toBe(true);
  });

  it('returns validation failure on missing required fields', () => {
    const result = evaluateDecisionTree({ stateId: '' }, '2026-12-29');
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('evaluates source freshness across current, stale, conflicting, unavailable, and superseded records', () => {
    const tn = OFFICIAL_SOURCES.find((s) => s.id === 'src-tn-tenancy');
    const assam = OFFICIAL_SOURCES.find((s) => s.id === 'src-assam-stale-check');
    const conflict = OFFICIAL_SOURCES.find((s) => s.id === 'src-illustrative-conflict-municipal');
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'src-illustrative-unavailable-portal');
    const superseded = OFFICIAL_SOURCES.find((s) => s.id === 'src-legacy-edaakhil-superseded');

    expect(evaluateSourceFreshness(tn, '2026-12-29').effectiveStatus).toBe('verified_current');
    expect(evaluateSourceFreshness(tn, '2027-09-01').effectiveStatus).toBe('stale');
    expect(evaluateSourceFreshness(assam, '2026-12-29').isStale).toBe(true);
    expect(evaluateSourceFreshness(conflict, '2026-12-29').effectiveStatus).toBe('conflicting');
    expect(evaluateSourceFreshness(unavailable, '2026-12-29').effectiveStatus).toBe('unavailable');
    expect(evaluateSourceFreshness(superseded, '2026-12-29').effectiveStatus).toBe('superseded');
  });

  it('detects relevant conflicting guidance and supports structured review updates', () => {
    const conflicts = detectRecordConflicts('maharashtra', 'security_deposit');
    expect(conflicts.length).toBeGreaterThanOrEqual(2);

    const updated = applyConflictReview({}, {
      conflictId: conflicts[0].id,
      resolutionStatus: 'resolved_check_local_notification',
      reviewerNote: 'Call me at 9876543210 flat 402 before confirming',
      reviewDate: '2026-12-29',
    });
    expect(updated.ok).toBe(true);
    expect(updated.record.reviewerNote).toContain('[REDACTED_PHONE]');
    expect(updated.record.reviewerNote).toContain('[REDACTED_ADDRESS]');
  });

  it('appends redacted audit events immutably', () => {
    const initial = [];
    const next = appendAuditEvent(initial, {
      action: 'report_added',
      summary: 'User note test@example.com 9876543210',
    });
    expect(initial.length).toBe(0);
    expect(next.length).toBe(1);
    expect(next[0].summary).toContain('[REDACTED_EMAIL]');
    expect(next[0].summary).toContain('[REDACTED_PHONE]');
  });

  it('builds sanitized brief, correction draft, JSON bundle, and formula-safe CSV', () => {
    const evaluation = evaluateDecisionTree({ ...BASE_INPUT, stateId: 'maharashtra' }, '2026-12-29');
    const brief = buildPrivacySafeBrief(evaluation);
    expect(brief).toContain('NOT an official determination or government application');
    expect(brief).toContain('Decision Tree Trace:');

    const draft = buildCorrectionDraftText({
      stateId: 'maharashtra',
      gapType: 'outdated_source',
      officialUrl: 'https://housing.maharashtra.gov.in/?token=secret#frag',
      summary: 'Updated portal notification checked via 9876543210',
    });
    expect(draft.ok).toBe(true);
    expect(draft.markdown).not.toContain('token=secret');
    expect(draft.markdown).toContain('[REDACTED_PHONE]');

    const json = JSON.parse(
      buildExportBundleJson({ localReports: [{ id: 'loc-1', shortLabel: 'Demo' }], auditHistory: [] }, evaluation)
    );
    expect(json.unverifiedLocalReports).toHaveLength(1);
    expect(json.derivedGuidance.jurisdiction).toBe('Maharashtra');

    const csv = buildLocalReportsCsv([
      {
        id: 'loc-1',
        shortLabel: '=cmd|"/c calc"!A0',
        stateId: 'maharashtra',
        issueCategory: 'security_deposit',
        stage: 'fact_gathering',
        observedDate: '2026-12-01',
        nextCheckDate: '2026-12-15',
        officialDocumentHeld: true,
        hasWrittenNotice: false,
        evidenceSummary: '+SUM(A1:A2)',
      },
    ]);
    expect(csv).toContain(`"'=cmd`);
    expect(csv).toContain(`"'+SUM(A1:A2)"`);
    expect(csv).toContain('local_report_unverified');
  });

  it('searches bilingual glossary terms cleanly', () => {
    expect(searchGlossary(GLOSSARY_TERMS, 'e-Jagriti').length).toBeGreaterThanOrEqual(1);
    expect(searchGlossary(GLOSSARY_TERMS, 'किराया प्राधिकरण').length).toBeGreaterThanOrEqual(1);
    expect(searchGlossary(GLOSSARY_TERMS, 'xyznonexistent').length).toBe(0);
  });
});
