import { describe, expect, it } from 'vitest';
import {
  DEMO_ASSET_REPORTS,
  GUIDE_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildEvidenceChecklist,
  buildExportJson,
  buildExportText,
  createLocalTrackingEntry,
  evaluateFollowUpMilestones,
  evaluateSourceStatus,
  filterSources,
  getEscalationLadderWithSources,
  groupPotentialDuplicates,
  resolveAgencyRouting,
  summarizeLocalStatusTracker,
  summarizeSourceHealth,
} from './engine.js';
import { validateSourceRecord } from './schema.js';

describe('catalog & freshness evaluation', () => {
  it('validates every catalog source record against strict schema rules', () => {
    for (const src of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(src);
      expect(check.valid, `${src.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('auto-promotes verified records older than 180 days to [OUTDATED]', () => {
    const staleDemo = OFFICIAL_SOURCES.find((s) => s.id === 'src-demo-outdated');
    const result = evaluateSourceStatus(staleDemo, GUIDE_META.referenceDate, 180);
    expect(result.effectiveState).toBe('outdated');
    expect(result.badge).toBe('[OUTDATED]');
    expect(result.isStale).toBe(true);
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('handles missing/invalid source records transparently as [UNAVAILABLE]', () => {
    expect(evaluateSourceStatus(null).effectiveState).toBe('unavailable');
    expect(evaluateSourceStatus(null).badge).toBe('[UNAVAILABLE]');
    expect(evaluateSourceStatus({ freshnessState: 'verified', lastVerifiedAt: 'bad' }).effectiveState).toBe('incomplete');
  });

  it('preserves explicit conflicting and unavailable states', () => {
    const conflictSrc = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-jansunwai');
    const unavailSrc = OFFICIAL_SOURCES.find((s) => s.id === 'src-demo-unavailable');
    expect(evaluateSourceStatus(conflictSrc).badge).toBe('[CONFLICT]');
    expect(evaluateSourceStatus(unavailSrc).badge).toBe('[UNAVAILABLE]');
  });

  it('summarizes source health and filters accurately', () => {
    const health = summarizeSourceHealth();
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.officialCount).toBeGreaterThan(10);
    expect(health.demoCount).toBeGreaterThanOrEqual(3);
    expect(health.conflicting).toBeGreaterThanOrEqual(2);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);

    const chennai = filterSources({ query: 'Chennai' });
    expect(chennai.length).toBeGreaterThanOrEqual(3);
    expect(filterSources({ query: 'zzzz-nonexistent-city' })).toEqual([]);
  });
});

describe('resolveAgencyRouting branching & jurisdiction variations', () => {
  it('routes municipal outages in Chennai to GCC with verified provenance and no live status', () => {
    const res = resolveAgencyRouting({
      jurisdictionId: 'tn_chennai',
      issueCategoryId: 'dark_street',
      ownershipId: 'municipal_ulb',
      priorFailures: 0,
    });
    expect(res.primaryAgency).toContain('Greater Chennai Corporation');
    expect(res.primaryPortalUrl).toContain('chennaicorporation.gov.in');
    expect(res.emergencySafetyAlert).toBe(false);
    expect(res.isLiveStatus).toBe(false);
    expect(res.provenance.sourceUrl).toMatch(/^https:\/\//);
    expect(res.provenance.lastVerifiedAt).toBe('2026-12-25');
  });

  it('triggers urgent life-safety isolation alert for exposed wiring, leaning poles, and waterlogged shock risk', () => {
    for (const id of ['exposed_wiring', 'hazardous_pole', 'waterlogged_pole_shock_risk']) {
      const res = resolveAgencyRouting({
        jurisdictionId: 'mh_mumbai',
        issueCategoryId: id,
        ownershipId: 'municipal_ulb',
      });
      expect(res.emergencySafetyAlert).toBe(true);
      expect(res.routingNotes.some((n) => n.includes('[URGENT_SAFETY]'))).toBe(true);
      expect(res.recommendedSteps.some((s) => s.includes('112'))).toBe(true);
    }
  });

  it('branches correctly for NHAI, State Highway, DISCOM, private/railway, and unknown ownership', () => {
    const nhai = resolveAgencyRouting({ jurisdictionId: 'ka_bengaluru', ownershipId: 'nhai_highway' });
    expect(nhai.primaryPortalUrl).toBe('https://nhai.gov.in/');

    const pwd = resolveAgencyRouting({ jurisdictionId: 'ka_bengaluru', ownershipId: 'state_highway' });
    expect(pwd.primaryAgency).toContain('PWD');

    const discom = resolveAgencyRouting({ jurisdictionId: 'dl_delhi', ownershipId: 'discom_feeder' });
    expect(discom.primaryAgency).toContain('DISCOM');
    expect(discom.helplineNote).toContain('1912');

    const priv = resolveAgencyRouting({ jurisdictionId: 'wb_kolkata', ownershipId: 'cantonment_railway_private' });
    expect(priv.routingNotes.some((n) => n.toLowerCase().includes('private'))).toBe(true);

    const unknown = resolveAgencyRouting({ jurisdictionId: 'tn_chennai', ownershipId: 'unknown' });
    expect(unknown.primaryAgency).toContain('Confirm ownership');
  });

  it('flags conflicting and incomplete jurisdictions transparently without substituting another city', () => {
    const up = resolveAgencyRouting({ jurisdictionId: 'up_state', ownershipId: 'municipal_ulb' });
    expect(up.jurisdictionBadge).toBe('[CONFLICT]');
    expect(up.routingNotes.some((n) => n.includes('[CONFLICT]'))).toBe(true);

    const other = resolveAgencyRouting({ jurisdictionId: 'other_state_ut', ownershipId: 'municipal_ulb' });
    expect(other.jurisdictionBadge).toBe('[INCOMPLETE]');
    expect(other.routingNotes.some((n) => n.includes('[INCOMPLETE]'))).toBe(true);
    expect(other.primaryPortalUrl).toBe('https://www.india.gov.in/official-website-states-and-union-territories');
  });

  it('flags repeated outages via category or prior failure count >= 2', () => {
    const byCount = resolveAgencyRouting({
      jurisdictionId: 'dl_delhi',
      issueCategoryId: 'single_pole_outage',
      priorFailures: 3,
    });
    expect(byCount.repeatEscalationFlag).toBe(true);

    const byInvalidCount = resolveAgencyRouting({
      jurisdictionId: 'dl_delhi',
      issueCategoryId: 'single_pole_outage',
      priorFailures: -5,
    });
    expect(byInvalidCount.priorFailures).toBe(0);
    expect(byInvalidCount.repeatEscalationFlag).toBe(false);
  });

  it('falls back safely when given an unknown jurisdictionId', () => {
    const res = resolveAgencyRouting({ jurisdictionId: 'not-real-city' });
    expect(res.jurisdiction.id).toBe('other_state_ut');
    expect(res.jurisdictionBadge).toBe('[INCOMPLETE]');
  });
});

describe('duplicate grouping, evidence checklist & tracking', () => {
  it('groups exact normalized public asset references with high confidence', () => {
    const result = groupPotentialDuplicates({
      candidate: {
        assetRef: 'demo pole 12-04',
        issueCategoryId: 'single_pole_outage',
      },
      existingReports: DEMO_ASSET_REPORTS,
      jurisdictionId: 'tn_chennai',
    });
    expect(result.hasPotentialDuplicate).toBe(true);
    expect(result.matches.length).toBe(2);
    expect(result.matches[0].matchType).toBe('exact_asset_ref');
    expect(result.matches[0].confidence).toBe('high');
  });

  it('groups corridor token similarity in the same ward and issue family', () => {
    const result = groupPotentialDuplicates({
      candidate: {
        ward: 'ward-12',
        corridor: 'Market Link bus stop',
        issueCategoryId: 'dark_street',
      },
      existingReports: DEMO_ASSET_REPORTS,
      jurisdictionId: 'tn_chennai',
    });
    expect(result.hasPotentialDuplicate).toBe(true);
    expect(result.matches.some((m) => m.matchType === 'corridor_similarity')).toBe(true);
  });

  it('does not cross-match unrelated issue families or different wards', () => {
    const wrongFamily = groupPotentialDuplicates({
      candidate: {
        ward: 'ward-12',
        corridor: 'Market Link bus stop',
        issueCategoryId: 'exposed_wiring',
      },
      existingReports: DEMO_ASSET_REPORTS,
      jurisdictionId: 'tn_chennai',
    });
    expect(wrongFamily.hasPotentialDuplicate).toBe(false);

    const wrongWard = groupPotentialDuplicates({
      candidate: {
        ward: 'ward-99',
        corridor: 'Market Link bus stop',
        issueCategoryId: 'dark_street',
      },
      existingReports: DEMO_ASSET_REPORTS,
      jurisdictionId: 'tn_chennai',
    });
    expect(wrongWard.hasPotentialDuplicate).toBe(false);
  });

  it('handles empty or malformed report lists without throwing', () => {
    expect(groupPotentialDuplicates({ existingReports: null }).totalScanned).toBe(0);
    expect(groupPotentialDuplicates({ candidate: {}, existingReports: [] }).matches).toEqual([]);
  });

  it('builds adaptive evidence checklists for hazards, repeated outages, and highways', () => {
    const hazardList = buildEvidenceChecklist({ issueCategoryId: 'exposed_wiring' });
    expect(hazardList.some((i) => i.id === 'ev-hazard-boundary')).toBe(true);

    const repeatHighway = buildEvidenceChecklist({
      issueCategoryId: 'single_pole_outage',
      ownershipId: 'nhai_highway',
      priorFailures: 2,
    });
    expect(repeatHighway.some((i) => i.id === 'ev-prior-dates')).toBe(true);
    expect(repeatHighway.some((i) => i.id === 'ev-road-ownership-clue')).toBe(true);
  });

  it('generates non-binding follow-up milestones and rejects invalid dates', () => {
    expect(evaluateFollowUpMilestones({ observedDate: '2026-02-30' }).valid).toBe(false);
    const hazard = evaluateFollowUpMilestones({
      observedDate: '2026-12-29',
      issueCategoryId: 'exposed_wiring',
    });
    expect(hazard.valid).toBe(true);
    expect(hazard.isBindingSla).toBe(false);
    expect(hazard.isLiveStatus).toBe(false);
    expect(hazard.milestones[0].label).toContain('112');
  });

  it('creates validated local tracker entries and summarizes counts', () => {
    const bad = createLocalTrackingEntry({ issueCategoryId: 'bad', corridor: 'hi' });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(0);

    const good = createLocalTrackingEntry({
      jurisdictionId: 'tn_chennai',
      issueCategoryId: 'repeated_outage',
      ownershipId: 'municipal_ulb',
      assetRef: 'W12-P04',
      corridor: 'Market cross road',
      priorFailures: 2,
      statusId: 'draft_prepared',
    });
    expect(good.ok).toBe(true);
    expect(good.entry.isLiveStatus).toBe(false);

    const summary = summarizeLocalStatusTracker([good.entry]);
    expect(summary.total).toBe(1);
    expect(summary.repeatedCount).toBe(1);
    expect(summary.countsByStatus.draft_prepared).toBe(1);
  });

  it('redacts sensitive data in exported text and JSON summaries and correction drafts', () => {
    const routing = resolveAgencyRouting({ jurisdictionId: 'tn_chennai' });
    const txt = buildExportText({
      routing,
      notes: 'Call me at 9876543210 or email test@example.com ticket: ABC-1234',
    });
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('test@example.com');
    expect(txt).toContain('Independent informational guide only');

    const json = JSON.parse(
      buildExportJson({
        jurisdictionId: 'tn_chennai',
        notes: 'Aadhaar 2345 6789 0123',
      })
    );
    expect(json.notes).not.toContain('2345 6789 0123');
    expect(json.isLiveStatus).toBe(false);

    const ladder = getEscalationLadderWithSources();
    expect(ladder.length).toBe(5);
    expect(ladder[0].channel).toContain('112');

    const corrBad = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Chennai',
      summary: 'Too short',
    });
    expect(corrBad.ok).toBe(false);

    const corrGood = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Chennai',
      sourceUrl: 'https://www.chennaicorporation.gov.in/gcc/complaints/',
      summary: 'GCC complaints directory updated its streetlight subcategory link.',
    });
    expect(corrGood.ok).toBe(true);
    expect(corrGood.draft.submitted).toBe(false);
  });
});
