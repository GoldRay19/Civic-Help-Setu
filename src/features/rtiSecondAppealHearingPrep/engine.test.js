import { describe, expect, it } from 'vitest';
import { GUIDE_META, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  buildHearingReadiness,
  estimateTimelineWindow,
  evaluateSourceStatus,
  filterSources,
  getOrderedEscalationSteps,
  resolveAppealPathway,
  summarizeSourceHealth,
  validateDraftPrivacy,
} from './engine.js';

describe('RTI Second Appeal engine (#6948)', () => {
  it('routes Central Government tier to CIC even when a state is selected', () => {
    const res = resolveAppealPathway({
      jurisdictionId: 'maharashtra',
      tierId: 'central',
      pathwayId: 'faa_order_received',
      hearingMode: 'video_conference',
    });
    expect(res.routesToCic).toBe(true);
    expect(res.effectiveCommission).toBe('Central Information Commission (CIC)');
    expect(res.uncertaintyNotices.some((n) => n.includes('[ROUTING NOTE]'))).toBe(true);
  });

  it('routes State, District, and Local Body tiers in Maharashtra to Maharashtra SIC', () => {
    for (const tierId of ['state', 'district', 'local_body']) {
      const res = resolveAppealPathway({
        jurisdictionId: 'maharashtra',
        tierId,
        pathwayId: 'faa_order_received',
      });
      expect(res.routesToCic).toBe(false);
      expect(res.effectiveCommission).toContain('Maharashtra State Information Commission');
      if (tierId === 'local_body') {
        expect(res.uncertaintyNotices.some((n) => n.includes('[UNAVAILABLE RISK]'))).toBe(true);
      }
    }
  });

  it('routes NCT of Delhi (Union Territory) to CIC and surfaces [OUTDATED] notice', () => {
    const res = resolveAppealPathway({
      jurisdictionId: 'delhi_nct',
      tierId: 'state',
      pathwayId: 'faa_no_response',
    });
    expect(res.routesToCic).toBe(true);
    expect(res.effectiveCommission).toBe('Central Information Commission (CIC)');
    expect(res.jurisdiction.isUnionTerritory).toBe(true);
    // Primary source is CIC online (fresh), verify Delhi outdated source itself evaluates outdated.
    const delhiSrc = OFFICIAL_SOURCES.find((s) => s.id === 'src_delhi_rti_outdated');
    const ev = evaluateSourceStatus(delhiSrc, GUIDE_META.referenceDate);
    expect(ev.status).toBe('outdated');
    expect(ev.badge).toBe('[OUTDATED]');
  });

  it('surfaces [CONFLICT] notice for UP and [INCOMPLETE] notice for unlisted states', () => {
    const up = resolveAppealPathway({ jurisdictionId: 'uttar_pradesh', tierId: 'state' });
    expect(up.uncertaintyNotices.some((n) => n.includes('[CONFLICT]'))).toBe(true);

    const other = resolveAppealPathway({ jurisdictionId: 'other_state_ut', tierId: 'state' });
    expect(other.uncertaintyNotices.some((n) => n.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('flags premature second appeal when First Appeal is pending', () => {
    const res = resolveAppealPathway({
      jurisdictionId: 'karnataka',
      tierId: 'state',
      pathwayId: 'first_appeal_pending',
    });
    expect(res.pathway.eligibleForCommission).toBe(false);
    expect(res.uncertaintyNotices.some((n) => n.includes('[PREREQUISITE]'))).toBe(true);
  });

  it('auto-promotes verified records older than 180 days to outdated', () => {
    const sample = {
      ...OFFICIAL_SOURCES[0],
      freshnessState: 'verified',
      lastVerifiedAt: '2026-01-01',
    };
    const ev = evaluateSourceStatus(sample, '2026-12-28');
    expect(ev.isStale).toBe(true);
    expect(ev.status).toBe('outdated');
    expect(ev.badge).toBe('[OUTDATED]');
  });

  it('calculates non-binding 90-day reference window and handles edge dates', () => {
    expect(estimateTimelineWindow('').status).toBe('empty');
    expect(estimateTimelineWindow('2026-02-30').status).toBe('invalid');
    expect(estimateTimelineWindow('2027-01-10', '2026-12-28').status).toBe('future');

    const within = estimateTimelineWindow('2026-12-01', '2026-12-28');
    expect(within.status).toBe('calculated');
    expect(within.referenceDeadlineDate).toBe('2027-03-01');
    expect(within.isPastReferenceWindow).toBe(false);

    const past = estimateTimelineWindow('2026-08-01', '2026-12-28');
    expect(past.status).toBe('calculated');
    expect(past.isPastReferenceWindow).toBe(true);
    expect(past.guidanceNote.toLowerCase()).toContain('condonation-of-delay');
  });

  it('adapts document checklist to pathway and hearing mode', () => {
    const faaOrderVc = buildDocumentChecklist('faa_order_received', 'video_conference');
    expect(faaOrderVc.some((i) => i.id === 'doc_faa_order')).toBe(true);
    expect(faaOrderVc.some((i) => i.id === 'doc_vc_sheet')).toBe(true);

    const noRespWritten = buildDocumentChecklist('faa_no_response', 'written_only');
    expect(noRespWritten.some((i) => i.id === 'doc_faa_non_disposal')).toBe(true);
    expect(noRespWritten.some((i) => i.id === 'doc_written_request')).toBe(true);

    const compliance = buildDocumentChecklist('non_compliance', 'in_person');
    expect(compliance.some((i) => i.id === 'doc_commission_order')).toBe(true);
    expect(compliance.some((i) => i.id === 'doc_in_person_id')).toBe(true);
  });

  it('tracks hearing readiness progress accurately', () => {
    const empty = buildHearingReadiness([]);
    expect(empty.percent).toBe(0);
    expect(empty.statusLabel).toBe('Getting started');

    const half = buildHearingReadiness(['hr_notice', 'hr_opening', 'hr_tabs']);
    expect(half.percent).toBe(50);
    expect(half.statusLabel).toBe('Good progress');

    const full = buildHearingReadiness([
      'hr_notice',
      'hr_opening',
      'hr_tabs',
      'hr_exemptions',
      'hr_relief',
      'hr_notes',
    ]);
    expect(full.percent).toBe(100);
    expect(full.statusLabel).toBe('Ready for hearing day');
  });

  it('orders escalation steps from defect cure through legal aid', () => {
    const steps = getOrderedEscalationSteps();
    expect(steps.map((s) => s.step)).toEqual([1, 2, 3, 4]);
    expect(steps[3].source.sourceUrl).toBe('https://nalsa.gov.in/');
  });

  it('summarizes and filters sources including demo toggle', () => {
    const health = summarizeSourceHealth();
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.verified).toBeGreaterThan(0);
    expect(health.outdated).toBeGreaterThan(0);
    expect(health.conflicting).toBeGreaterThan(0);
    expect(health.unavailable).toBeGreaterThan(0);
    expect(health.incomplete).toBeGreaterThan(0);
    expect(health.demoCount).toBeGreaterThan(0);

    const noDemo = filterSources({ includeDemo: false });
    expect(noDemo.every((s) => s.dataKind === 'official_reference')).toBe(true);

    const search = filterSources({ query: 'maharashtra' });
    expect(search.some((s) => s.id === 'src_sic_mh')).toBe(true);
  });

  it('redacts sensitive data in exports and blocks disallowed uploads', () => {
    const uploadCheck = validateDraftPrivacy({ file: { name: 'id.pdf' } });
    expect(uploadCheck.ok).toBe(false);
    expect(uploadCheck.findings).toContain('disallowed_upload');

    const resolution = resolveAppealPathway({ jurisdictionId: 'central_cic', tierId: 'central' });
    const checklist = buildDocumentChecklist('faa_order_received', 'video_conference');
    const rawNote =
      'Call 9876543210 or email user@example.com, Aadhaar 2345 6789 0123, Ref CIC/DOP&T/A/2026/601234, OTP: 482910';

    const txt = buildExportText({ resolution, checklist, checkedDocIds: ['doc_index'], timeline: null, notes: rawNote });
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('user@example.com');
    expect(txt).not.toContain('2345 6789 0123');
    expect(txt).not.toContain('CIC/DOP&T/A/2026/601234');
    expect(txt).not.toContain('482910');

    const json = buildExportJson({ resolution, checklist, checkedDocIds: ['doc_index'], timeline: null, notes: rawNote });
    expect(json.officialStatus).toBe('local_draft_not_submitted');
    expect(json.notesRedacted).not.toContain('9876543210');
    expect(json.notesRedacted).not.toContain('2345 6789 0123');
  });

  it('validates correction reports and blocks sensitive content without echoing it', () => {
    const bad = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Karnataka',
      officialUrl: 'https://example.com/rti',
      summary: 'Short',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.officialUrl).toBeTruthy();
    expect(bad.errors.summary).toBeTruthy();

    const leaky = buildCorrectionReportDraft({
      issueType: 'authority_change',
      geography: 'Delhi',
      officialUrl: 'https://cic.gov.in/',
      summary: 'My Aadhaar is 2345 6789 0123 and phone 9876543210 for appeal.',
    });
    expect(leaky.ok).toBe(false);
    expect(leaky.errors.summary).not.toContain('2345 6789 0123');
    expect(leaky.errors.summary).not.toContain('9876543210');

    const good = buildCorrectionReportDraft({
      issueType: 'rule_version',
      geography: 'Maharashtra (Pune bench)',
      officialUrl: 'https://sic.maharashtra.gov.in/',
      summary: 'Updated bench timing notification published on the official portal.',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.status).toBe('local_unsent_draft');
  });
});
