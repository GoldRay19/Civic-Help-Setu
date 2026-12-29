import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildRedactedSummary,
  estimateNonBindingDeadline,
  evaluateSourceStatus,
  filterOfficialSources,
  getEscalationRoutes,
  getProcessStagesWithProvenance,
  resolveAuthorityPathway,
  summarizeDataHealth,
  validateEnquiryDraft,
} from './engine.js';

describe('freshness and data health (#6949)', () => {
  it('promotes verified records older than 180 days to outdated', () => {
    const stale = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2026-04-01' },
      '2026-12-28',
    );
    expect(stale.effectiveState).toBe('outdated');
    expect(stale.badgeLabel).toBe('[OUTDATED]');
    expect(stale.isStale).toBe(true);

    const fresh = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2026-12-15' },
      '2026-12-28',
    );
    expect(fresh.effectiveState).toBe('verified');
    expect(fresh.badgeLabel).toBe('[VERIFIED]');
  });

  it('summarizes all five source states including illustrative edge cases', () => {
    const health = summarizeDataHealth(OFFICIAL_SOURCES, '2026-12-28');
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.verified).toBeGreaterThan(0);
    expect(health.outdated).toBeGreaterThan(0);
    expect(health.conflicting).toBeGreaterThan(0);
    expect(health.unavailable).toBeGreaterThan(0);
    expect(health.incomplete).toBeGreaterThan(0);
    expect(health.illustrativeDemo).toBeGreaterThan(0);
  });
});

describe('jurisdiction routing (#6949)', () => {
  it('distinguishes central Citizen Charter / CPGRAMS from state statutory RTPS', () => {
    const central = resolveAuthorityPathway({
      stateId: 'maharashtra',
      tierId: 'central',
      serviceCategory: 'central_ministry_service',
    });
    expect(central.isStatutoryLikely).toBe(false);
    expect(central.provenance.sourceUrl).toBe('https://pgportal.gov.in/');
    expect(central.uncertaintyFlags.some((f) => f.includes('Central/Union'))).toBe(true);

    const state = resolveAuthorityPathway({
      stateId: 'maharashtra',
      tierId: 'state',
      serviceCategory: 'revenue_certificates',
    });
    expect(state.isStatutoryLikely).toBe(true);
    expect(state.provenance.authority).toContain('Maharashtra');
    expect(state.provenance.sourceUrl).toBe('https://aaplesarkar.mahaonline.gov.in/');
  });

  it('flags local-body, outdated Delhi, and incomplete other-state selections', () => {
    const localBody = resolveAuthorityPathway({
      stateId: 'karnataka',
      tierId: 'local_body',
      serviceCategory: 'civic_records_licences',
    });
    expect(localBody.uncertaintyFlags.some((f) => f.includes('Local-body'))).toBe(true);

    const delhi = resolveAuthorityPathway({
      stateId: 'delhi',
      tierId: 'state',
      serviceCategory: 'revenue_certificates',
    });
    expect(delhi.freshness.badgeLabel).toBe('[OUTDATED]');
    expect(delhi.provenance.dataKind).toBe('illustrative_demo');

    const other = resolveAuthorityPathway({
      stateId: 'other_state_ut',
      tierId: 'state',
      serviceCategory: 'unverified_or_other',
    });
    expect(other.isStatutoryLikely).toBe(false);
    expect(other.freshness.badgeLabel).toBe('[INCOMPLETE]');
  });

  it('routes Bihar appeals to rtpsappeal.bihar.gov.in and central routes to CPGRAMS/RTI', () => {
    const bihar = resolveAuthorityPathway({ stateId: 'bihar', tierId: 'district' });
    const biharRoutes = getEscalationRoutes(bihar);
    expect(biharRoutes[1].officialUrl).toBe('https://rtpsappeal.bihar.gov.in/');

    const central = resolveAuthorityPathway({ stateId: 'national_generic', tierId: 'central' });
    const centralRoutes = getEscalationRoutes(central);
    expect(centralRoutes.some((r) => r.officialUrl === 'https://pgportal.gov.in/')).toBe(true);
    expect(centralRoutes.some((r) => r.officialUrl === 'https://rtionline.gov.in/')).toBe(true);
  });
});

describe('deadline estimator, checklists, exports, and corrections (#6949)', () => {
  it('handles empty, invalid, within-window, and overdue calendar estimates', () => {
    expect(estimateNonBindingDeadline().status).toBe('empty');
    expect(estimateNonBindingDeadline({ submissionDate: 'bad', notifiedDays: '15' }).status).toBe('invalid');
    expect(estimateNonBindingDeadline({ submissionDate: '2026-12-01', notifiedDays: '0' }).status).toBe('invalid');

    const overdue = estimateNonBindingDeadline({
      submissionDate: '2026-12-01',
      notifiedDays: '15',
      referenceDate: '2026-12-28',
    });
    expect(overdue.status).toBe('estimated');
    expect(overdue.estimatedCalendarDate).toBe('2026-12-16');
    expect(overdue.phase).toBe('past_calendar_estimate');
    expect(overdue.daysPastEstimate).toBe(12);
    expect(overdue.disclaimer).toContain('Non-binding');

    const within = estimateNonBindingDeadline({
      submissionDate: '2026-12-20',
      notifiedDays: '15',
      referenceDate: '2026-12-28',
    });
    expect(within.phase).toBe('within_calendar_estimate');
  });

  it('tailors document checklist and attaches provenance to process stages', () => {
    const overdueDocs = buildDocumentChecklist('overdue_no_order');
    const secondAppealDocs = buildDocumentChecklist('first_appeal_pending');
    expect(overdueDocs.some((d) => d.id === 'doc-ack-slip')).toBe(true);
    expect(secondAppealDocs.some((d) => d.id === 'doc-prior-appeal')).toBe(true);

    const pathway = resolveAuthorityPathway({ stateId: 'assam', tierId: 'state' });
    const stages = getProcessStagesWithProvenance(pathway);
    expect(stages.length).toBeGreaterThanOrEqual(5);
    expect(stages[0].ruleVersion).toBe(pathway.provenance.ruleVersion);
  });

  it('filters official sources and builds redacted export summaries', () => {
    const conflicts = filterOfficialSources(OFFICIAL_SOURCES, { stateFilter: 'conflicting' });
    expect(conflicts.length).toBe(1);

    const pathway = resolveAuthorityPathway({ stateId: 'maharashtra', tierId: 'state' });
    const checklist = buildDocumentChecklist('overdue_no_order');
    const summary = buildRedactedSummary({
      pathway,
      checklist,
      checkedDocIds: ['doc-ack-slip'],
      serviceNote: 'Income certificate',
      notes: 'Contact 9876543210 ref RTPS-20261111',
    });
    expect(summary.text).toContain('LOCAL DRAFT');
    expect(summary.text).not.toContain('9876543210');
    expect(summary.text).not.toContain('RTPS-20261111');
    expect(JSON.parse(summary.json).officialStatus).toBe('local_draft_not_submitted');
  });

  it('validates enquiry notes and blocks personal data in correction reports', () => {
    expect(validateEnquiryDraft({ notes: 'safe question' }).valid).toBe(true);
    expect(validateEnquiryDraft({ notes: 'my OTP: 123456' }).valid).toBe(false);

    const blocked = buildCorrectionReportDraft({
      issueType: 'rule_version',
      geography: 'Bihar',
      officialUrl: 'https://serviceonline.bihar.gov.in/',
      summary: 'Applicant phone 9876543210 delayed certificate past deadline.',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.sensitiveIssues.length).toBeGreaterThan(0);

    const ok = buildCorrectionReportDraft({
      issueType: 'rule_version',
      geography: 'Maharashtra — State Schedule',
      officialUrl: 'https://aaplesarkar.mahaonline.gov.in/',
      summary: 'Updated Gazette rule version reference for municipal certificates.',
    });
    expect(ok.ok).toBe(true);
    expect(ok.draft.status).toBe('local_unsent_draft');
  });
});
