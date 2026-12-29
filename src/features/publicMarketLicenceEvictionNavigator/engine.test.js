import { describe, expect, it } from 'vitest';
import {
  assessFeeDispute,
  buildDocumentChecklist,
  buildEscalationLadder,
  buildExportJson,
  buildExportText,
  calculateNoticeTimeline,
  evaluateSourceFreshness,
  filterSources,
  getSourceById,
  resolveMarketPathway,
  validateDraftPrivacy,
} from './engine.js';

describe('publicMarketLicenceEvictionNavigator engine', () => {
  it('routes national baseline with official sources and non-live boundary', () => {
    const pathway = resolveMarketPathway({
      jurisdictionId: 'national_framework',
      marketTypeId: 'street_vending_zone',
      issueTypeId: 'eviction_notice',
      noticeTypeId: 'show_cause',
      asOfDate: '2026-12-29',
    });
    expect(pathway.isLiveStatus).toBe(false);
    expect(pathway.feeStatus).toBe('source_dependent_unverified');
    expect(pathway.fallbackFlags).toEqual([]);
    expect(pathway.sources.length).toBeGreaterThanOrEqual(4);
    expect(pathway.primaryAuthority).toContain('Town Vending Committee');
    expect(pathway.nextSteps.some((s) => s.includes('stamped inward acknowledgement'))).toBe(true);
  });

  it('surfaces conflicting, outdated, incomplete, and unavailable jurisdiction warnings transparently', () => {
    const delhi = resolveMarketPathway({ jurisdictionId: 'delhi_mcd_ndmc', asOfDate: '2026-12-29' });
    expect(delhi.warnings.some((w) => w.includes('CONFLICTING'))).toBe(true);

    const mumbai = resolveMarketPathway({ jurisdictionId: 'maharashtra_mumbai', asOfDate: '2026-12-29' });
    expect(mumbai.warnings.some((w) => w.includes('OUTDATED'))).toBe(true);

    const chennai = resolveMarketPathway({ jurisdictionId: 'tamil_nadu_chennai', asOfDate: '2026-12-29' });
    expect(chennai.warnings.some((w) => w.includes('INCOMPLETE'))).toBe(true);

    const other = resolveMarketPathway({ jurisdictionId: 'other_state_ulb', asOfDate: '2026-12-29' });
    expect(other.warnings.some((w) => w.includes('UNAVAILABLE'))).toBe(true);
  });

  it('falls back safely when invalid jurisdiction/market/issue/notice IDs are supplied', () => {
    const pathway = resolveMarketPathway({
      jurisdictionId: 'unknown_city',
      marketTypeId: 'mystery_market',
      issueTypeId: 'bad_issue',
      noticeTypeId: 'bad_notice',
      asOfDate: '2026-12-29',
    });
    expect(pathway.jurisdiction.id).toBe('national_framework');
    expect(pathway.marketType.id).toBe('municipal_retail');
    expect(pathway.issueType.id).toBe('licence_renewal');
    expect(pathway.noticeType.id).toBe('none');
    expect(pathway.fallbackFlags).toHaveLength(4);
    expect(pathway.warnings.some((w) => w.includes('invalid'))).toBe(true);
  });

  it('adds urgent warning for eviction/sealing order and APMC/Public Premises variations', () => {
    const publicPremises = resolveMarketPathway({
      marketTypeId: 'public_premises_special',
      noticeTypeId: 'eviction_sealing',
      asOfDate: '2026-12-29',
    });
    expect(publicPremises.warnings.some((w) => w.includes('Public Premises'))).toBe(true);
    expect(publicPremises.warnings.some((w) => w.includes('URGENT NOTICE TYPE'))).toBe(true);

    const mandi = resolveMarketPathway({
      marketTypeId: 'wholesale_mandi',
      asOfDate: '2026-12-29',
    });
    expect(mandi.warnings.some((w) => w.includes('APMC'))).toBe(true);
  });

  it('automatically marks verified sources older than 180 days as outdated', () => {
    const src = getSourceById('src_indiacode_street_vendors_2014');
    expect(evaluateSourceFreshness(src, '2026-12-29').effectiveState).toBe('verified');
    const aged = evaluateSourceFreshness(src, '2027-07-15');
    expect(aged.isStaleByAge).toBe(true);
    expect(aged.effectiveState).toBe('outdated');
    expect(evaluateSourceFreshness(null, '2026-12-29').effectiveState).toBe('unavailable');
  });

  it('builds market-specific checklists and tracks mandatory completion', () => {
    const vending = buildDocumentChecklist({
      marketTypeId: 'street_vending_zone',
      issueTypeId: 'eviction_notice',
      checkedDocIds: ['doc_allotment_order', 'doc_tvc_survey_proof'],
    });
    expect(vending.items.some((i) => i.id === 'doc_tvc_survey_proof')).toBe(true);
    expect(vending.items.some((i) => i.id === 'doc_mandi_ledger')).toBe(false);
    expect(vending.completedCount).toBe(2);
    expect(vending.completionPercent).toBeGreaterThan(0);

    const mandi = buildDocumentChecklist({
      marketTypeId: 'wholesale_mandi',
      issueTypeId: 'fee_dispute',
    });
    expect(mandi.items.some((i) => i.id === 'doc_mandi_ledger')).toBe(true);
  });

  it('handles notice timelines across valid, urgent, expired, undated, missing, and invalid inputs', () => {
    expect(
      calculateNoticeTimeline({ noticeTypeId: 'verbal_or_undated', asOfDate: '2026-12-29' }).status
    ).toBe('undated_notice');

    expect(calculateNoticeTimeline({ asOfDate: '2026-12-29' }).status).toBe('missing_dates');

    expect(
      calculateNoticeTimeline({ noticeDate: '2026-12-20', asOfDate: '2026-12-29' }).status
    ).toBe('missing_deadline');

    const urgent = calculateNoticeTimeline({
      noticeDate: '2026-12-20',
      responseDeadlineDate: '2027-01-03',
      asOfDate: '2026-12-29',
    });
    expect(urgent.status).toBe('urgent_window');
    expect(urgent.daysRemainingToDeadline).toBe(5);
    expect(urgent.windowDays).toBe(14);
    expect(urgent.isLiveStatus).toBe(false);

    const expired = calculateNoticeTimeline({
      noticeDate: '2026-12-01',
      responseDeadlineDate: '2026-12-15',
      asOfDate: '2026-12-29',
    });
    expect(expired.status).toBe('expired_deadline');

    const active = calculateNoticeTimeline({
      noticeDate: '2026-12-20',
      responseDeadlineDate: '2027-01-20',
      asOfDate: '2026-12-29',
    });
    expect(active.status).toBe('active_window');

    const invalid = calculateNoticeTimeline({
      noticeDate: '2026-12-25',
      responseDeadlineDate: '2026-12-10',
      asOfDate: '2026-12-29',
    });
    expect(invalid.status).toBe('invalid_input');
    expect(invalid.errors.length).toBeGreaterThan(0);
  });

  it('assesses fee disputes safely without inventing schedules or dividing by zero', () => {
    const invalid = assessFeeDispute({ previousFee: 'Rs 1000', demandedFee: '-5' });
    expect(invalid.status).toBe('invalid_input');
    expect(invalid.errors.length).toBe(2);

    const insufficient = assessFeeDispute({ previousFee: '1000', demandedFee: '' });
    expect(insufficient.status).toBe('insufficient_inputs');

    const highPriority = assessFeeDispute({
      previousFee: '1000',
      demandedFee: '2500',
      hasCircularCitation: 'no',
      jurisdictionId: 'other_state_ulb',
    });
    expect(highPriority.status).toBe('dispute_priority_high');
    expect(highPriority.difference).toBe(1500);
    expect(highPriority.percentChange).toBe(150);
    expect(highPriority.isVerifiedAgainstOfficialSchedule).toBe(false);
    expect(highPriority.flags).toContain('missing_circular_citation');
    expect(highPriority.flags).toContain('jurisdiction_source_unavailable');

    const zeroBase = assessFeeDispute({ previousFee: '0', demandedFee: '500' });
    expect(zeroBase.percentChange).toBeNull();
    expect(zeroBase.flags).toContain('zero_baseline_percent_unavailable');

    const equal = assessFeeDispute({ previousFee: '500', demandedFee: '500' });
    expect(equal.status).toBe('unchanged_amount');

    const lower = assessFeeDispute({ previousFee: '1000', demandedFee: '800' });
    expect(lower.status).toBe('decrease_detected');
  });

  it('builds market-specific escalation ladders with jurisdiction RTI portal', () => {
    const publicPremisesLadder = buildEscalationLadder({
      marketTypeId: 'public_premises_special',
      jurisdictionId: 'maharashtra_mumbai',
    });
    expect(publicPremisesLadder.some((s) => s.id === 'esc_estate_officer_district_judge')).toBe(true);
    expect(publicPremisesLadder.some((s) => s.id === 'esc_committee_appellate')).toBe(false);
    const rtiStep = publicPremisesLadder.find((s) => s.id === 'esc_records_rti');
    expect(rtiStep.source.id).toBe('src_rti_maharashtra');
  });

  it('filters sources accurately and returns empty array for unmatched queries', () => {
    const outdated = filterSources({ freshness: 'outdated', asOfDate: '2026-12-29' });
    expect(outdated.some((s) => s.id === 'src_mcgm_portal')).toBe(true);
    expect(filterSources({ query: 'nonexistent-xyz-token' })).toEqual([]);
    expect(filterSources({ category: 'legal_aid' }).every((s) => s.category === 'legal_aid')).toBe(true);
  });

  it('redacts sensitive identifiers in notes and exports', () => {
    const privacy = validateDraftPrivacy({ notes: 'Stall no: AB-42 phone 9876543210' });
    expect(privacy.clean).toBe(false);

    const pathway = resolveMarketPathway({ asOfDate: '2026-12-29' });
    const checklist = buildDocumentChecklist({});
    const timeline = calculateNoticeTimeline({ asOfDate: '2026-12-29' });
    const feeAssessment = assessFeeDispute({});
    const secretNote = 'Allottee: Ramesh Kumar, Stall No: M-109, phone 9876543210';

    const txt = buildExportText({ pathway, checklist, noticeTimeline: timeline, feeAssessment, notes: secretNote });
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('M-109');
    expect(txt).toContain('independent information and navigation aid only');
    expect(txt).toContain('Live status = false');

    const json = buildExportJson({ pathway, checklist, noticeTimeline: timeline, feeAssessment, notes: secretNote });
    expect(json.isLiveStatus).toBe(false);
    expect(json.redactedNotes).not.toContain('9876543210');
    expect(json.redactedNotes).not.toContain('Ramesh Kumar');
    expect(json.officialSources.length).toBeGreaterThan(0);
  });
});
