import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, SAMPLE_SCENARIOS } from './catalog.js';
import {
  addRectificationItem,
  buildBriefText,
  buildExportCsv,
  buildExportJsonBundle,
  buildFireNocPlan,
  computeChecklistSummary,
  createReferenceNote,
  evaluateEmergencyTriage,
  evaluateSourceFreshness,
  filterOfficialSources,
} from './engine.js';
import { LIVE_INTEGRATION, RESPONSIBILITY_ROLES } from './schema.js';

describe('publicFireNocEvidencePlanner engine', () => {
  it('flags active emergency hazards immediately', () => {
    expect(evaluateEmergencyTriage([]).isEmergency).toBe(false);
    const active = evaluateEmergencyTriage(['smoke_or_fire']);
    expect(active.isEmergency).toBe(true);
    expect(active.contacts.map((c) => c.number)).toEqual(['101', '112']);
  });

  it('computes freshness accurately for verified, stale, future, conflicting, and unavailable sources', () => {
    const stale = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-bis-nbc'),
      '2026-12-30'
    );
    expect(stale.state).toBe('outdated');
    expect(stale.isStale).toBe(true);
    expect(stale.badge).toBe('[OUTDATED]');

    const verified = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-delhi-dfs'),
      '2026-12-30'
    );
    expect(verified.state).toBe('verified_current');
    expect(verified.badge).toBe('[VERIFIED]');

    // Automatically turns stale when reference date advances >180 days
    const futureRef = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-delhi-dfs'),
      '2027-08-01'
    );
    expect(futureRef.state).toBe('outdated');
    expect(futureRef.isStale).toBe(true);

    const unavailable = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-unlisted-unavailable'),
      '2026-12-30'
    );
    expect(unavailable.state).toBe('unavailable');
    expect(unavailable.isUnavailable).toBe(true);
    expect(unavailable.cleanUrl).toBe('');

    const conflicting = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-sample-conflict'),
      '2026-12-30'
    );
    expect(conflicting.state).toBe('conflicting');
  });

  it('tailors official forms, role boundaries, and evidence items by state, occupancy, and workflow', () => {
    const mhRenewal = buildFireNocPlan(
      {
        stateId: 'maharashtra',
        districtScopeId: 'municipal_ulb',
        workflowId: 'renewal',
        occupancyId: 'residential',
        heightBandId: 'above_18_3m',
        lastNocExpiryDate: '2027-01-20',
      },
      { referenceDate: '2026-12-30' }
    );
    expect(mhRenewal.liveIntegration).toBe(LIVE_INTEGRATION);
    expect(mhRenewal.officialFormLabel).toContain('Form B');
    expect(mhRenewal.checklistItems.some((item) => item.id === 'ev-mh-form-b')).toBe(true);
    expect(mhRenewal.expiryStatus?.kind).toBe('upcoming_window');
    expect(mhRenewal.roleBoundaries.map((r) => r.id)).toEqual([
      RESPONSIBILITY_ROLES.OWNER_PREPARATION,
      RESPONSIBILITY_ROLES.LICENSED_PROFESSIONAL,
      RESPONSIBILITY_ROLES.COMPETENT_AUTHORITY,
    ]);

    const tnMsb = buildFireNocPlan(
      {
        stateId: 'tamil_nadu',
        districtScopeId: 'dev_authority',
        workflowId: 'provisional_noc',
        occupancyId: 'hazardous',
        heightBandId: 'above_18_3m',
      },
      { referenceDate: '2026-12-30' }
    );
    expect(tnMsb.checklistItems.some((item) => item.id === 'ev-tn-msb-panel')).toBe(true);
    expect(tnMsb.checklistItems.some((item) => item.id === 'ev-parallel-consents')).toBe(true);

    const unlisted = buildFireNocPlan(SAMPLE_SCENARIOS[2].inputs, {
      referenceDate: '2026-12-30',
    });
    expect(unlisted.primarySource.freshness.isUnavailable).toBe(true);
    expect(unlisted.uncertaintyWarnings.some((w) => w.includes('No verified HTTPS'))).toBe(true);
    expect(unlisted.uncertaintyWarnings.some((w) => w.includes('Height threshold overlap'))).toBe(true);
  });

  it('tracks checklist summary, rectification drafts, redacted notes, filters, and exports', () => {
    const plan = buildFireNocPlan(
      {
        stateId: 'delhi_nct',
        districtScopeId: 'municipal_ulb',
        workflowId: 'rectification',
        occupancyId: 'institutional',
        heightBandId: '9m_to_15m',
        lastNocExpiryDate: '2026-11-15',
      },
      { referenceDate: '2026-12-30' }
    );
    expect(plan.expiryStatus?.kind).toBe('past_date');

    const statusMap = { [plan.checklistItems[0].id]: 'ready' };
    const summary = computeChecklistSummary(plan.checklistItems, statusMap);
    expect(summary.ready).toBe(1);
    expect(summary.readyPct).toBeGreaterThan(0);

    const badRect = addRectificationItem([], { deficiencyTitle: 'x', actionPlan: 'y' });
    expect(badRect.ok).toBe(false);

    const goodRect = addRectificationItem([], {
      memoPoint: '=Point 1',
      deficiencyTitle: 'Blocked stair landing call 9876543210',
      actionPlan: 'Clear landing obstructions and capture dated photo for officer inspection.',
      ownerRole: RESPONSIBILITY_ROLES.OWNER_PREPARATION,
      dueDate: '2027-01-15',
      status: 'open',
    });
    expect(goodRect.ok).toBe(true);
    expect(goodRect.item.deficiencyTitle).not.toContain('9876543210');

    const noteRes = createReferenceNote({
      buildingLabel: 'Clinic Block',
      trackingRef: 'DFS/2026/9876',
      noteText: 'Follow up with CFO office email test@example.com regarding reinspection.',
    });
    expect(noteRes.ok).toBe(true);
    expect(noteRes.note.maskedTrackingRef).toBe('••••-9876');
    expect(noteRes.note.noteText).not.toContain('test@example.com');

    expect(filterOfficialSources(OFFICIAL_SOURCES, { freshnessFilter: 'unavailable' }).length).toBe(1);
    expect(filterOfficialSources(OFFICIAL_SOURCES, { freshnessFilter: 'sample' }).length).toBe(1);
    expect(filterOfficialSources(OFFICIAL_SOURCES, { query: 'no-such-state-xyz' }).length).toBe(0);

    const brief = buildBriefText(plan, statusMap, goodRect.nextItems, noteRes.nextNotes);
    expect(brief).toContain('NO (Offline Guidance Only)');
    expect(brief).not.toContain('9876543210');

    const csv = buildExportCsv(plan, statusMap, goodRect.nextItems);
    expect(csv).toContain('"\'=Point 1:');

    const bundle = JSON.parse(buildExportJsonBundle(plan, statusMap, goodRect.nextItems, noteRes.nextNotes));
    expect(bundle.liveIntegration).toBe(false);
    expect(bundle.schema).toBe('public-fire-noc-evidence-planner');
  });
});
