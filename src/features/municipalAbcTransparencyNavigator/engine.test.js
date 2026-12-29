import { describe, expect, it } from 'vitest';
import { GUIDE_META, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildEvidenceChecklist,
  buildExportJson,
  buildExportText,
  daysSinceDate,
  estimateFollowUpMilestones,
  evaluateSourceStatus,
  filterOfficialSources,
  resolveAbcRouting,
  summarizeSourceHealth,
} from './engine.js';

describe('freshness and status evaluation', () => {
  it('computes exact UTC day differences and rejects invalid dates', () => {
    expect(daysSinceDate('2026-12-29', '2026-12-29')).toBe(0);
    expect(daysSinceDate('2026-12-19', '2026-12-29')).toBe(10);
    expect(daysSinceDate('not-a-date', '2026-12-29')).toBeNull();
  });

  it('promotes verified records older than 180 days to outdated automatically', () => {
    const stale = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2026-04-01' },
      GUIDE_META.referenceDate
    );
    expect(stale.status).toBe('outdated');
    expect(stale.badge).toBe('[OUTDATED]');
    expect(stale.isStale).toBe(true);

    const fresh = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2026-12-20' },
      GUIDE_META.referenceDate
    );
    expect(fresh.status).toBe('verified');
    expect(fresh.badge).toBe('[VERIFIED]');
    expect(fresh.isStale).toBe(false);
  });

  it('handles missing/malformed records as unavailable', () => {
    expect(evaluateSourceStatus(null).status).toBe('unavailable');
    expect(evaluateSourceStatus(undefined).badge).toBe('[UNAVAILABLE]');
  });
});

describe('jurisdiction routing and branching', () => {
  it('routes verified states accurately with point-of-use provenance', () => {
    const mh = resolveAbcRouting({
      jurisdictionId: 'maharashtra',
      tierId: 'local_body',
      pathwayId: 'verify_authorised_programme',
      concernId: 'missed_coverage',
    });
    expect(mh.freshness.status).toBe('verified');
    expect(mh.provenance.sourceUrl).toBe('https://ahd.maharashtra.gov.in/');
    expect(mh.noLiveIntegration).toBe(true);
    expect(mh.isUrgentRedirect).toBe(false);
  });

  it('flags Delhi as outdated, Uttar Pradesh as conflicting, and Other State as incomplete', () => {
    const dl = resolveAbcRouting({ jurisdictionId: 'delhi' });
    expect(dl.freshness.status).toBe('outdated');
    expect(dl.cautions.some((c) => c.includes('[OUTDATED]'))).toBe(true);

    const up = resolveAbcRouting({ jurisdictionId: 'uttar_pradesh' });
    expect(up.freshness.status).toBe('conflicting');
    expect(up.cautions.some((c) => c.includes('[CONFLICT]'))).toBe(true);

    const other = resolveAbcRouting({ jurisdictionId: 'other_state' });
    expect(other.freshness.status).toBe('incomplete');
    expect(other.cautions.some((c) => c.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('activates urgent safety redirect for relocation/cruelty, sick animal, and bite concerns', () => {
    for (const concernId of [
      'relocation_or_cruelty',
      'post_release_welfare',
      'bite_or_rabies_exposure',
    ]) {
      const result = resolveAbcRouting({ concernId });
      expect(result.isUrgentRedirect).toBe(true);
      expect(result.cautions.length).toBeGreaterThan(0);
    }
  });

  it('adds local-first tip when escalating a service gap directly to central/state tier', () => {
    const routed = resolveAbcRouting({
      pathwayId: 'report_service_gap',
      tierId: 'central',
    });
    expect(routed.cautions.some((c) => c.includes('start with the Local Body'))).toBe(true);
  });

  it('falls back cleanly to default records on unknown IDs', () => {
    const routed = resolveAbcRouting({
      jurisdictionId: 'unknown_id',
      tierId: 'unknown_tier',
      pathwayId: 'unknown_pathway',
      concernId: 'unknown_concern',
    });
    expect(routed.jurisdiction.id).toBe('national_central');
    expect(routed.tier.id).toBe('local_body');
  });
});

describe('adaptive checklists and follow-up milestones', () => {
  it('adds medical-first separation check for bite exposure and operator check for unrecognised agency', () => {
    const biteList = buildEvidenceChecklist('report_service_gap', 'bite_or_rabies_exposure');
    expect(biteList[0].id).toBe('chk-medical-first');

    const opList = buildEvidenceChecklist('verify_authorised_programme', 'unrecognised_operator');
    expect(opList.some((i) => i.id === 'chk-operator-order')).toBe(true);
  });

  it('handles empty, invalid, and valid filing dates for non-binding milestones', () => {
    expect(estimateFollowUpMilestones('').status).toBe('empty');
    expect(estimateFollowUpMilestones('2026-02-30').status).toBe('invalid');
    const ok = estimateFollowUpMilestones('2026-12-01');
    expect(ok.status).toBe('ready');
    expect(ok.nonBinding).toBe(true);
    expect(ok.items.map((i) => i.targetDate)).toEqual([
      '2026-12-08',
      '2026-12-16',
      '2026-12-31',
    ]);
  });
});

describe('source filtering, health summary, exports, and correction draft', () => {
  it('filters sources accurately and summarizes health states', () => {
    const summary = summarizeSourceHealth(OFFICIAL_SOURCES);
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.outdated).toBeGreaterThanOrEqual(2);
    expect(summary.conflicting).toBeGreaterThanOrEqual(2);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
    expect(summary.illustrativeDemo).toBeGreaterThanOrEqual(2);

    const noDemo = filterOfficialSources(OFFICIAL_SOURCES, { includeDemo: false });
    expect(noDemo.every((s) => s.dataKind !== 'illustrative_demo')).toBe(true);

    const empty = filterOfficialSources(OFFICIAL_SOURCES, { query: 'zzzz-no-match-9999' });
    expect(empty).toHaveLength(0);
  });

  it('redacts sensitive data and neutralizes formula prefixes in exports', () => {
    const routing = resolveAbcRouting({ jurisdictionId: 'maharashtra' });
    const checklist = buildEvidenceChecklist('report_service_gap');
    const text = buildExportText({
      routing,
      checklist,
      checkedIds: [checklist[0].id],
      authorityNote: '=HYPERLINK("https://evil.example")',
      notes: 'Contact 9876543210 or feeder@example.com for Ward 4',
    });
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('feeder@example.com');
    expect(text).toContain("'=HYPERLINK");

    const json = JSON.parse(
      buildExportJson({
        routing,
        checklist,
        checkedIds: [],
        notes: 'Aadhaar 1234 5678 9012',
      })
    );
    expect(json.notes).not.toContain('1234 5678 9012');
    expect(json.redactedFields).toContain('notes');
    expect(json.noLiveIntegration).toBe(true);
  });

  it('rejects invalid correction reports and builds local unsent draft on valid input', () => {
    const bad = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'X',
      sourceUrl: 'http://example.com',
      summary: 'short',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const good = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra — Pune',
      sourceUrl: 'https://ahd.maharashtra.gov.in/',
      summary: 'Official circular link needs fresh verification date after update.',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.submissionMode).toBe('local_unsent_draft');
  });
});
