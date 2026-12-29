import { describe, expect, it } from 'vitest';
import { INITIAL_VERSION_HISTORY, OFFICIAL_SOURCE_MAP, PRACTICE_CASES } from './catalog.js';
import {
  applyJurisdictionOverride,
  buildSafeExportSummary,
  evaluateSourceFreshness,
  evaluateStageTransition,
  evaluateWorkspace,
  resolveJurisdictionConfig,
  updateAmbiguityStatus,
} from './engine.js';

const REF_DATE = '2026-12-29';

describe('source provenance freshness', () => {
  it('classifies fresh, aging, stale, conflict, and invalid URLs accurately', () => {
    expect(
      evaluateSourceFreshness(OFFICIAL_SOURCE_MAP.src_naps_portal, REF_DATE).status
    ).toBe('fresh');
    expect(
      evaluateSourceFreshness(OFFICIAL_SOURCE_MAP.src_ka_rdsde, REF_DATE).status
    ).toBe('stale_conflict');
    expect(
      evaluateSourceFreshness(OFFICIAL_SOURCE_MAP.src_dgfasli_safety, REF_DATE).status
    ).toBe('conflict');
    expect(
      evaluateSourceFreshness(
        {
          id: 'bad',
          url: 'http://insecure.example.com',
          lastVerifiedDate: REF_DATE,
          freshnessWindowDays: 90,
        },
        REF_DATE
      ).status
    ).toBe('invalid_url');
  });
});

describe('jurisdiction resolution and steward overrides', () => {
  it('falls back to Central baseline when an unconfigured state code is provided', () => {
    const res = resolveJurisdictionConfig('ZZ');
    expect(res.fallbackUsed).toBe(true);
    expect(res.config.id).toBe('IN');
  });

  it('blocks non-steward roles from modifying config and logs steward updates to version history', () => {
    const denied = applyJurisdictionOverride({
      roleId: 'case_reviewer',
      jurisdictionId: 'MH',
      patch: { configVersion: '1.3.0', internalResponseIndicativeDays: 5 },
      versionHistory: [...INITIAL_VERSION_HISTORY],
    });
    expect(denied.ok).toBe(false);

    const applied = applyJurisdictionOverride({
      roleId: 'source_steward',
      jurisdictionId: 'MH',
      patch: {
        configVersion: '1.3.0',
        effectiveFrom: '2026-12-29',
        internalResponseIndicativeDays: 5,
        externalFollowupIndicativeDays: 18,
        escalationThresholdDays: 35,
      },
      versionHistory: [...INITIAL_VERSION_HISTORY],
    });
    expect(applied.ok).toBe(true);
    expect(applied.overrides.MH.configVersion).toBe('1.3.0');
    expect(applied.versionHistory.length).toBe(INITIAL_VERSION_HISTORY.length + 1);
    expect(applied.entry.diffSummary).toContain('internalResponseIndicativeDays');
  });
});

describe('authority routing & ambiguity triage', () => {
  it('routes mines/quarries to DGMS overriding state Factory Inspectorate and triggers blocking ambiguity', () => {
    const mineCase = PRACTICE_CASES.find((c) => c.id === 'case_mine_conflict_wb');
    const ev = evaluateWorkspace({
      caseInput: mineCase.data,
      referenceDate: REF_DATE,
    });
    expect(ev.safety.requiresEmergencyBanner).toBe(true);
    expect(ev.authorities.nodes.some((n) => n.id === 'auth_emergency_112')).toBe(true);
    expect(ev.authorities.nodes.some((n) => n.id === 'auth_dgms')).toBe(true);
    expect(ev.authorities.nodes.some((n) => n.id === 'auth_state_dish')).toBe(false);
    expect(ev.authorities.nodes.some((n) => n.id === 'auth_nats_board')).toBe(true);
    expect(ev.ambiguities.blockingOpenCount).toBeGreaterThanOrEqual(2);
    expect(ev.ambiguities.canProceedToOfficialHandoff).toBe(false);
  });

  it('routes harassment cases to SHe-Box confidential channel separately', () => {
    const poshCase = PRACTICE_CASES.find((c) => c.id === 'case_harassment_dl');
    const ev = evaluateWorkspace({
      caseInput: poshCase.data,
      referenceDate: REF_DATE,
    });
    expect(ev.authorities.nodes.some((n) => n.id === 'auth_shebox')).toBe(true);
    expect(ev.authorities.edges.some((e) => e.to === 'auth_shebox')).toBe(true);
    expect(ev.safety.urgency).toBe('critical');
  });

  it('blocks official handoff until boundary confirmed and blocking ambiguities resolved by reviewer', () => {
    const mineCase = PRACTICE_CASES.find((c) => c.id === 'case_mine_conflict_wb');
    const ev = evaluateWorkspace({
      caseInput: { ...mineCase.data, guidanceBoundaryConfirmed: true },
      roleId: 'case_reviewer',
      currentStageId: 'ambiguity_review',
      referenceDate: REF_DATE,
    });

    const blocked = evaluateStageTransition({
      currentStageId: 'ambiguity_review',
      targetStageId: 'official_handoff',
      roleId: 'case_reviewer',
      ambiguitySummary: ev.ambiguities,
      guidanceBoundaryConfirmed: true,
    });
    expect(blocked.allowed).toBe(false);

    // Resolve all blocking ambiguities
    let currentAmbs = ev.ambiguities.items;
    let history = [...INITIAL_VERSION_HISTORY];
    for (const item of currentAmbs.filter((a) => a.severity === 'blocking')) {
      const updated = updateAmbiguityStatus({
        ambiguities: currentAmbs,
        itemId: item.id,
        roleId: 'case_reviewer',
        action: 'resolve',
        rationale: 'Verified DGMS mines routing and interim Labour Dept protection.',
        jurisdictionId: 'WB',
        versionHistory: history,
      });
      expect(updated.ok).toBe(true);
      currentAmbs = updated.ambiguities;
      history = updated.versionHistory;
    }

    const evAfter = evaluateWorkspace({
      caseInput: { ...mineCase.data, guidanceBoundaryConfirmed: true },
      roleId: 'case_reviewer',
      currentStageId: 'ambiguity_review',
      existingAmbiguities: currentAmbs,
      referenceDate: REF_DATE,
    });
    expect(evAfter.ambiguities.blockingOpenCount).toBe(0);

    const allowed = evaluateStageTransition({
      currentStageId: 'ambiguity_review',
      targetStageId: 'official_handoff',
      roleId: 'case_reviewer',
      ambiguitySummary: evAfter.ambiguities,
      guidanceBoundaryConfirmed: true,
    });
    expect(allowed.allowed).toBe(true);

    // Apprentice role still cannot clear ambiguity_review gate
    const apprenticeDenied = evaluateStageTransition({
      currentStageId: 'ambiguity_review',
      targetStageId: 'official_handoff',
      roleId: 'apprentice_reporter',
      ambiguitySummary: evAfter.ambiguities,
      guidanceBoundaryConfirmed: true,
    });
    expect(apprenticeDenied.allowed).toBe(false);
  });

  it('produces a redacted, safety-audited export summary with zero sensitive values', () => {
    const ev = evaluateWorkspace({
      caseInput: {
        ...PRACTICE_CASES[0].data,
        notes: 'Do not keep phone 9876543210 or email secret@example.com or Aadhaar 2345 6789 0123',
      },
      referenceDate: REF_DATE,
    });
    const { payload, safetyAudit } = buildSafeExportSummary({
      evaluation: ev,
      checkedItemIds: ['ev_contract_copy'],
      versionHistory: [...INITIAL_VERSION_HISTORY],
    });
    const serialized = JSON.stringify(payload);
    expect(safetyAudit.safe).toBe(true);
    expect(serialized).not.toContain('9876543210');
    expect(serialized).not.toContain('secret@example.com');
    expect(serialized).not.toContain('2345 6789 0123');
    expect(payload.boundaryNotice).toContain('NOT AN OFFICIAL COMPLAINT');
  });
});
