import { describe, it, expect } from 'vitest';
import { GUIDE_META, OFFICIAL_SOURCES } from './catalog.js';
import {
  daysBetweenIso,
  evaluateSourceStatus,
  resolveSourcesForJurisdiction,
  filterSources,
  evaluateRenewalWindow,
  buildDocumentChecklist,
  resolveGuidancePlan,
  buildCorrectionReportDraft,
  buildRedactedExport,
  getJurisdictionById,
} from './engine.js';

describe('constructionWorkerBenefitClaimTracker engine', () => {
  it('computes calendar day differences accurately and rejects invalid dates', () => {
    expect(daysBetweenIso('2026-04-15', '2026-12-28')).toBe(257);
    expect(daysBetweenIso('2026-02-30', '2026-12-28')).toBeNull();
  });

  it('automatically promotes verified snapshots older than 180 days to outdated', () => {
    const staleDelhi = OFFICIAL_SOURCES.find((s) => s.id === 'dl-portal-outdated');
    const result = evaluateSourceStatus(staleDelhi, GUIDE_META.referenceDate);
    expect(result.effectiveState).toBe('outdated');
    expect(result.isStale).toBe(true);
    expect(result.needsReview).toBe(true);
  });

  it('preserves conflicting, incomplete, and unavailable source states transparently', () => {
    const mh = resolveSourcesForJurisdiction('maharashtra');
    expect(mh.some((s) => s.evaluation.effectiveState === 'conflicting')).toBe(true);

    const gj = resolveSourcesForJurisdiction('gujarat');
    expect(gj.some((s) => s.evaluation.effectiveState === 'incomplete')).toBe(true);

    const unmapped = resolveSourcesForJurisdiction('non_existent_state');
    expect(unmapped.some((s) => s.evaluation.effectiveState === 'unavailable')).toBe(true);
  });

  it('distinguishes renewal cycles across states (12m MH vs 36m KA vs unknown unmapped)', () => {
    const mh = getJurisdictionById('maharashtra');
    const ka = getJurisdictionById('karnataka');
    const unmapped = getJurisdictionById('other_state_ut');

    expect(evaluateRenewalWindow(mh, '2026-06-01', '2026-12-28').status).toBe('within_cycle');
    expect(evaluateRenewalWindow(mh, '2025-11-15', '2026-12-28').status).toBe('in_grace_window');
    expect(evaluateRenewalWindow(mh, '2024-01-01', '2026-12-28').status).toBe('likely_lapsed');
    expect(evaluateRenewalWindow(ka, '2024-06-01', '2026-12-28').status).toBe('within_cycle');
    expect(evaluateRenewalWindow(unmapped, '2025-01-01', '2026-12-28').status).toBe('unknown_cycle');
  });

  it('surfaces exact 90-day Maharashtra wording conflict and safety/bribe advisories', () => {
    const plan = resolveGuidancePlan({
      jurisdictionId: 'maharashtra',
      workedDaysLast12Months: 90,
      workerAge: 62,
      moneyDemanded: true,
      emergencyIncident: true,
      hasWorkCert: false,
      interStateMigration: true,
    });
    const codes = plan.advisoryFlags.map((f) => f.code);
    expect(codes).toContain('mh_exact_90_conflict');
    expect(codes).toContain('age_boundary');
    expect(codes).toContain('unlawful_fee_demand');
    expect(codes).toContain('emergency_safety');
    expect(codes).toContain('missing_work_cert');
    expect(codes).toContain('interstate_portability');
  });

  it('tailors document checklists and issuer alternatives by jurisdiction', () => {
    const checklist = buildDocumentChecklist({
      jurisdictionId: 'uttar_pradesh',
      workflowId: 'new_registration',
      hasWorkCert: false,
      checkedDocIds: ['doc_age_proof'],
    });
    const workCert = checklist.items.find((i) => i.id === 'doc_90day_work_cert');
    expect(workCert.acceptedIssuers.map((i) => i.id)).toContain('TRADE_UNION');
    expect(checklist.items.some((i) => i.id === 'doc_alt_work_evidence')).toBe(true);
    expect(checklist.requiredChecked).toBe(1);
  });

  it('filters sources cleanly and excludes demo records when toggled off', () => {
    const withoutDemo = filterSources({ includeDemo: false });
    expect(withoutDemo.every((s) => s.dataKind !== 'illustrative_demo')).toBe(true);

    const none = filterSources({ query: 'zzzz-no-match-999' });
    expect(none).toHaveLength(0);
  });

  it('blocks sensitive data in correction drafts without echoing it', () => {
    const secretPhone = '9876543210';
    const secretAadhaar = '2345 6789 0123';
    const blocked = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      officialUrl: 'https://mahabocw.in/en/',
      summary: `Broken link after calling ${secretPhone} with Aadhaar ${secretAadhaar}`,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.blockedForPrivacy).toBe(true);
    expect(blocked.draft).toBeNull();
    const errorText = blocked.errors.join(' ');
    expect(errorText).not.toContain(secretPhone);
    expect(errorText).not.toContain(secretAadhaar);
  });

  it('builds a valid local unsent correction draft when clean and rejects non-official URLs', () => {
    const badUrl = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Delhi',
      officialUrl: 'https://fake-bocw-scam.example.com/',
      summary: 'Updated official link required for Delhi district offices.',
    });
    expect(badUrl.ok).toBe(false);

    const good = buildCorrectionReportDraft({
      issueType: 'conflicting_guidance',
      geography: 'Maharashtra',
      sourceId: 'mh-waiver-conflict',
      officialUrl: 'https://mahabocw.in/en/help-page/',
      summary: 'Waiver notice needs clarification on annual subscription renewal scope.',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.status).toBe('LOCAL_UNSENT_DRAFT');
    expect(good.draft.officialUrl).toBe('https://mahabocw.in/en/help-page/');
  });

  it('redacts sensitive notes in TXT and JSON exports', () => {
    const raw = {
      jurisdictionId: 'uttar_pradesh',
      notes: 'Called 9876543210, Aadhaar 2345 6789 0123, IFSC SBIN0001234, ref UPBOCW-2026-9988',
      followUpNote: 'name: Rajesh Kumar OTP 482910',
    };
    const txt = buildRedactedExport(raw, 'txt');
    const json = JSON.parse(buildRedactedExport(raw, 'json'));
    for (const output of [txt, JSON.stringify(json)]) {
      expect(output).not.toContain('9876543210');
      expect(output).not.toContain('2345 6789 0123');
      expect(output).not.toContain('SBIN0001234');
      expect(output).not.toContain('482910');
      expect(output).not.toContain('Rajesh Kumar');
    }
    expect(json.redactedAnything).toBe(true);
  });
});
