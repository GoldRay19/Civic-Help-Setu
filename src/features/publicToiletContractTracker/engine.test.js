import { describe, expect, it } from 'vitest';
import {
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildEvidenceChecklist,
  buildExportJson,
  buildExportText,
  buildFollowUpMilestones,
  computeSourceHealth,
  createFollowUpEntry,
  evaluateSourceStatus,
  filterFollowUpHistory,
  filterOfficialSources,
  resolveComplaintRouting,
  summarizeContractDisclosures,
} from './engine.js';
import { validateSourceRecord } from './schema.js';

describe('publicToiletContractTracker catalog & freshness', () => {
  it('validates every official source record strictly', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(15);
    for (const src of OFFICIAL_SOURCES) {
      const res = validateSourceRecord(src);
      expect(res.errors, `source ${src.id}`).toEqual([]);
      expect(res.valid).toBe(true);
    }
  });

  it('auto-promotes verified records older than 180 days to outdated', () => {
    const res = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2026-04-10' },
      GUIDE_META.referenceDate
    );
    expect(res.effectiveState).toBe('outdated');
    expect(res.badge).toBe('[OUTDATED]');
    expect(res.ageDays).toBeGreaterThan(180);
  });

  it('flags future verified dates as conflicting', () => {
    const res = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2027-01-15' },
      GUIDE_META.referenceDate
    );
    expect(res.effectiveState).toBe('conflicting');
    expect(res.badge).toBe('[CONFLICT]');
  });

  it('computes honest source health counts including outdated, conflicting, and demo records', () => {
    const health = computeSourceHealth(OFFICIAL_SOURCES, GUIDE_META.referenceDate);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.illustrativeDemo).toBeGreaterThanOrEqual(1);
    expect(health.officialReference + health.illustrativeDemo).toBe(health.total);
  });

  it('filters official sources by query, tier, freshness, and dataKind', () => {
    expect(filterOfficialSources(OFFICIAL_SOURCES, { query: 'NDMC' }).length).toBeGreaterThanOrEqual(1);
    expect(filterOfficialSources(OFFICIAL_SOURCES, { freshness: 'outdated' }).length).toBeGreaterThanOrEqual(1);
    expect(filterOfficialSources(OFFICIAL_SOURCES, { dataKind: 'illustrative_demo' }).length).toBeGreaterThanOrEqual(1);
    expect(filterOfficialSources(OFFICIAL_SOURCES, { tier: 'city', query: 'nonexistent-xyz' })).toHaveLength(0);
  });
});

describe('jurisdiction variations and branching routing', () => {
  it('routes all listed city profiles cleanly without inventing live status', () => {
    for (const profile of JURISDICTION_PROFILES) {
      const routing = resolveComplaintRouting({ jurisdictionId: profile.id });
      expect(routing.isLiveStatusIntegrated).toBe(false);
      expect(routing.primaryPortalUrl).toMatch(/^https:\/\//);
    }
  });

  it('distinguishes Delhi MCD vs NDMC jurisdictions', () => {
    const mcd = resolveComplaintRouting({ jurisdictionId: 'delhi_mcd' });
    const ndmc = resolveComplaintRouting({ jurisdictionId: 'delhi_ndmc' });
    expect(mcd.primaryPortalUrl).toContain('mcdonline.nic.in');
    expect(ndmc.primaryPortalUrl).toContain('ndmc.gov.in');
    expect(mcd.jurisdiction.boundaryWarning).toContain('NDMC');
  });

  it('flags agency mismatch for transit/railway/other-agency toilets', () => {
    const routing = resolveComplaintRouting({
      jurisdictionId: 'mumbai_bmc',
      ownershipId: 'transit_or_agency',
      categoryId: 'unusable_facility',
    });
    expect(routing.agencyMismatch).toBe(true);
    expect(routing.primaryPortalUrl).toContain('indianrailways.gov.in');
    expect(routing.warnings.some((w) => w.includes('transit-campus'))).toBe(true);
  });

  it('handles outdated, conflicting, and incomplete jurisdiction profiles transparently', () => {
    const ghmc = resolveComplaintRouting({ jurisdictionId: 'hyderabad_ghmc' });
    const gcc = resolveComplaintRouting({ jurisdictionId: 'chennai_gcc' });
    const other = resolveComplaintRouting({ jurisdictionId: 'other_city' });

    expect(ghmc.freshness.effectiveState).toBe('outdated');
    expect(ghmc.warnings.some((w) => w.includes('[OUTDATED]'))).toBe(true);
    expect(gcc.freshness.effectiveState).toBe('conflicting');
    expect(gcc.warnings.some((w) => w.includes('[CONFLICT]'))).toBe(true);
    expect(other.freshness.effectiveState).toBe('incomplete');
    expect(other.warnings.some((w) => w.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('surfaces PPP contract ownership and fee/accessibility warnings', () => {
    const pppFee = resolveComplaintRouting({
      jurisdictionId: 'bengaluru_bbmp',
      ownershipId: 'ppp_contracted',
      categoryId: 'unclear_user_charge',
      tierId: 'operator',
    });
    expect(pppFee.primaryAuthority).toContain('Contract-Owning ULB');
    expect(pppFee.warnings.some((w) => w.includes('never invents fee rupee amounts'))).toBe(true);
    expect(pppFee.linkedSources.some((s) => s.id === 'src_rtionline')).toBe(true);

    const acc = resolveComplaintRouting({
      jurisdictionId: 'pune_pmc',
      categoryId: 'accessibility_failure',
    });
    expect(acc.linkedSources.some((s) => s.id === 'src_depwd')).toBe(true);
    expect(acc.linkedSources.some((s) => s.id === 'src_indiacode_rpwd')).toBe(true);
  });

  it('adapts evidence checklist by complaint category and ownership', () => {
    const feeList = buildEvidenceChecklist({ categoryId: 'unclear_user_charge' });
    expect(feeList.some((i) => i.id === 'rate_chart_photo')).toBe(true);
    expect(feeList.some((i) => i.id === 'accessibility_photo')).toBe(false);

    const accList = buildEvidenceChecklist({ categoryId: 'accessibility_failure' });
    expect(accList.some((i) => i.id === 'accessibility_photo')).toBe(true);

    const pppWater = buildEvidenceChecklist({
      categoryId: 'water_sanitation_gap',
      ownershipId: 'ppp_contracted',
    });
    expect(pppWater.some((i) => i.id === 'operator_board_photo')).toBe(true);
  });

  it('summarizes contract disclosure gaps accurately', () => {
    const res = summarizeContractDisclosures({
      operator_name: 'present',
      fee_schedule: 'missing',
      contract_validity: 'unavailable',
      unknown_key: 'invalid',
      cleaning_roster: 'bogus_state',
    });
    expect(res.counts.present).toBe(1);
    expect(res.counts.missing).toBe(1);
    expect(res.counts.unavailable).toBe(1);
    expect(res.counts.unchecked).toBe(3);
    expect(res.hasTransparencyGaps).toBe(true);
  });
});

describe('follow-up milestones, history, exports, and correction draft', () => {
  it('computes non-binding follow-up milestones only for valid ISO dates', () => {
    expect(buildFollowUpMilestones('')).toEqual([]);
    expect(buildFollowUpMilestones('2026-02-30')).toEqual([]);
    const ms = buildFollowUpMilestones('2026-12-01');
    expect(ms).toHaveLength(3);
    expect(ms[0].targetDate).toBe('2026-12-03');
    expect(ms[1].targetDate).toBe('2026-12-08');
    expect(ms[2].targetDate).toBe('2026-12-16');
  });

  it('creates, rejects invalid, and filters local follow-up entries', () => {
    const bad = createFollowUpEntry({
      actionDate: 'bad-date',
      statusId: 'unknown',
      categoryId: 'unusable_facility',
      jurisdictionId: 'delhi_mcd',
      facilityLabel: 'x',
      note: 'short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const ok1 = createFollowUpEntry({
      actionDate: '2026-12-20',
      statusId: 'submitted_official',
      categoryId: 'water_sanitation_gap',
      jurisdictionId: 'delhi_mcd',
      facilityLabel: 'Central Market Gate Ward 5',
      channelNote: 'Official portal',
      note: 'Reported dry taps and broken flush tank inside block.',
    });
    const ok2 = createFollowUpEntry({
      actionDate: '2026-12-25',
      statusId: 'escalated',
      categoryId: 'unclear_user_charge',
      jurisdictionId: 'mumbai_bmc',
      facilityLabel: 'Station Approach East Road',
      note: 'No rate chart displayed; requested official copy.',
    });
    expect(ok1.valid).toBe(true);
    expect(ok1.entry.isOfficialLiveStatus).toBe(false);
    expect(ok2.valid).toBe(true);

    const sorted = filterFollowUpHistory([ok1.entry, ok2.entry]);
    expect(sorted[0].actionDate).toBe('2026-12-25');

    const onlyEsc = filterFollowUpHistory([ok1.entry, ok2.entry], { statusId: 'escalated' });
    expect(onlyEsc).toHaveLength(1);
    expect(onlyEsc[0].categoryId).toBe('unclear_user_charge');
  });

  it('builds redacted text and JSON exports with non-live disclaimer', () => {
    const txt = buildExportText({
      jurisdictionId: 'pune_pmc',
      ownershipId: 'ppp_contracted',
      categoryId: 'unclear_user_charge',
      followUpHistory: [
        {
          id: 'fu_1',
          actionDate: '2026-12-20',
          statusId: 'submitted_official',
          categoryId: 'unclear_user_charge',
          jurisdictionId: 'pune_pmc',
          facilityLabel: 'Bus Stand Gate Ward 4',
          note: 'Call me 9876543210 or mail citizen@example.com about missing board',
        },
      ],
    });
    expect(txt).toContain('PMC');
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('citizen@example.com');

    const parsed = JSON.parse(
      buildExportJson({
        jurisdictionId: 'pune_pmc',
        followUpHistory: [
          {
            id: 'fu_1',
            actionDate: '2026-12-20',
            statusId: 'drafted',
            note: 'Aadhaar 1234 5678 9012 and ticket no: MCD-998877',
          },
        ],
      })
    );
    expect(parsed.isOfficialLiveStatus).toBe(false);
    expect(JSON.stringify(parsed)).not.toContain('1234 5678 9012');
    expect(JSON.stringify(parsed)).not.toContain('MCD-998877');
  });

  it('builds local unsent correction report drafts cleanly', () => {
    const res = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Hyderabad, Telangana',
      sourceUrl: 'https://www.ghmc.gov.in/',
      summary: 'Updated sanitation grievance menu link verified on official municipal portal.',
    });
    expect(res.valid).toBe(true);
    expect(res.draft.status).toBe('local_unsent_draft');
    expect(res.draft.transmission).toBe('none_local_only');
  });
});
