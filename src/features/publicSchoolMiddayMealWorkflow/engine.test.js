import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, WORKFLOW_META } from './catalog.js';
import {
  buildAdaptiveChecklist,
  buildExportJson,
  buildExportText,
  evaluateSourceStatus,
  filterSources,
  resolveWorkflowRoute,
  summarizeSourceHealth,
} from './engine.js';

describe('evaluateSourceStatus', () => {
  it('flags verified record past freshness window as outdated', () => {
    const outdatedRecord = OFFICIAL_SOURCES.find((s) => s.id === 'SRC-INDIACODE-012');
    const result = evaluateSourceStatus(outdatedRecord, WORKFLOW_META.referenceDate);
    expect(result.status).toBe('outdated');
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('flags future-dated lastVerifiedAt as conflicting', () => {
    const future = {
      ...OFFICIAL_SOURCES[0],
      lastVerifiedAt: '2027-01-15',
    };
    const result = evaluateSourceStatus(future, '2026-12-29');
    expect(result.status).toBe('conflicting');
  });

  it('flags missing or invalid date as incomplete', () => {
    const result = evaluateSourceStatus({ lastVerifiedAt: '2026-02-30' }, '2026-12-29');
    expect(result.status).toBe('incomplete');
    expect(result.ageDays).toBeNull();
  });

  it('preserves illustrative_demo as unavailable and unsupported as unsupported', () => {
    const demo = OFFICIAL_SOURCES.find((s) => s.id === 'DEMO-LIVE-FEED');
    const ncpcr = OFFICIAL_SOURCES.find((s) => s.id === 'SRC-NCPCR-008');
    expect(evaluateSourceStatus(demo, WORKFLOW_META.referenceDate).status).toBe('unavailable');
    expect(evaluateSourceStatus(ncpcr, WORKFLOW_META.referenceDate).status).toBe('unsupported');
  });

  it('handles null/missing record safely', () => {
    expect(evaluateSourceStatus(null).status).toBe('incomplete');
  });
});

describe('resolveWorkflowRoute branching and jurisdiction variations', () => {
  it('routes Delhi meal quality concern with verified state portals and no live feed claim', () => {
    const route = resolveWorkflowRoute({
      stateId: 'delhi',
      schoolType: 'government',
      concernId: 'meal_quality',
    });
    expect(route.jurisdiction.state).toBe('Delhi');
    expect(route.jurisdiction.portalStatus).toBe('verified');
    expect(route.linkedSources.some((s) => s.id === 'SRC-DL-PGMS-002')).toBe(true);
    expect(route.noLiveStatusNotice).toContain('unavailable');
  });

  it('adds emergency 112/108 warning when suspectedIllness is enabled', () => {
    const route = resolveWorkflowRoute({
      stateId: 'uttar_pradesh',
      concernId: 'hygiene_safety',
      suspectedIllness: true,
    });
    expect(route.warnings.some((w) => w.code === 'acute_illness_priority')).toBe(true);
    expect(route.linkedSources.some((s) => s.id === 'SRC-FOSCOS-005')).toBe(true);
    expect(route.linkedSources.some((s) => s.id === 'SRC-MUN-010')).toBe(true);
  });

  it('adds private unaided scope boundary warning', () => {
    const route = resolveWorkflowRoute({
      stateId: 'maharashtra',
      schoolType: 'private_unaided',
      concernId: 'irregular_provision',
    });
    expect(route.warnings.some((w) => w.code === 'private_unaided_scope')).toBe(true);
    expect(route.feeGuidance).toContain('private schools');
  });

  it('surfaces partial caveat for Himachal Pradesh and West Bengal', () => {
    const hp = resolveWorkflowRoute({ stateId: 'himachal_pradesh' });
    const wb = resolveWorkflowRoute({ stateId: 'west_bengal' });
    expect(hp.warnings.some((w) => w.code === 'state_portal_caveat')).toBe(true);
    expect(wb.warnings.some((w) => w.code === 'state_portal_caveat')).toBe(true);
  });

  it('surfaces conflicting scheme circular note for Tamil Nadu', () => {
    const tn = resolveWorkflowRoute({ stateId: 'tamil_nadu' });
    expect(tn.warnings.some((w) => w.code === 'jurisdiction_scope_conflict')).toBe(true);
    expect(tn.jurisdiction.portalStatus).toBe('conflicting');
  });

  it('falls back cleanly to unlisted State/UT without inventing URLs', () => {
    const route = resolveWorkflowRoute({ stateId: 'unknown_state_xyz' });
    expect(route.jurisdiction.id).toBe('unlisted');
    expect(route.warnings.some((w) => w.code === 'unlisted_state_fallback')).toBe(true);
    expect(route.linkedSources.some((s) => s.id === 'SRC-INDIA-FALLBACK')).toBe(true);
  });

  it('adds child-rights note and NCPCR link for inclusion barriers and retaliation tips when flagged', () => {
    const route = resolveWorkflowRoute({
      stateId: 'delhi',
      concernId: 'inclusion_barriers',
      retaliationConcern: true,
    });
    expect(route.warnings.some((w) => w.code === 'inclusion_child_rights_note')).toBe(true);
    expect(route.warnings.some((w) => w.code === 'retaliation_protection')).toBe(true);
    expect(route.linkedSources.some((s) => s.id === 'SRC-NCPCR-008')).toBe(true);
  });
});

describe('checklist, filtering, source health, and exports', () => {
  it('sorts recommended evidence items first for inclusion barriers', () => {
    const list = buildAdaptiveChecklist('inclusion_barriers');
    expect(list[0].recommended).toBe(true);
    expect(list.some((i) => i.id === 'chk_inclusion_pattern' && i.recommended)).toBe(true);
  });

  it('filters sources by query, tier, and status and returns empty array when unmatched', () => {
    const fssai = filterSources(OFFICIAL_SOURCES, { query: 'FSSAI', tier: 'central' });
    expect(fssai.length).toBeGreaterThanOrEqual(2);
    expect(filterSources(OFFICIAL_SOURCES, { query: 'no-such-portal-999' })).toEqual([]);
    const outdated = filterSources(OFFICIAL_SOURCES, { status: 'outdated' });
    expect(outdated.some((s) => s.id === 'SRC-INDIACODE-012')).toBe(true);
  });

  it('summarizes health across all status categories', () => {
    const summary = summarizeSourceHealth(OFFICIAL_SOURCES, WORKFLOW_META.referenceDate);
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.verified).toBeGreaterThan(0);
    expect(summary.partial).toBeGreaterThan(0);
    expect(summary.outdated).toBeGreaterThanOrEqual(1);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.incomplete).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
    expect(summary.unsupported).toBeGreaterThanOrEqual(1);
  });

  it('redacts child identifiers and masks grievance refs in .txt and .json exports', () => {
    const draft = {
      stateId: 'delhi',
      districtLabel: 'East Block, contact 9876543210',
      schoolType: 'government',
      concernId: 'meal_quality',
      observedDate: '2026-12-20',
      mealSession: 'Midday Meal (Noon)',
      suspectedIllness: false,
      retaliationConcern: true,
      referenceCode: 'PGMS-2026-8472',
      summary: 'Student: Aarav Roll No 12345 Aadhaar 2345 6789 0123 email test@example.com',
      checkedIds: ['chk_date_session'],
    };
    const route = resolveWorkflowRoute(draft);
    const txt = buildExportText({ draft, route });
    const json = JSON.parse(buildExportJson({ draft, route }));

    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('Aarav');
    expect(txt).not.toContain('12345');
    expect(txt).not.toContain('2345 6789 0123');
    expect(txt).not.toContain('test@example.com');
    expect(txt).not.toContain('PGMS-2026-8472');
    expect(txt).toContain('8472');
    expect(json.liveStatusConnected).toBe(false);
    expect(json.redactedSummary).toContain('[REDACTED_');
    expect(json.maskedReference.endsWith('8472')).toBe(true);
  });
});
