// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  applyJurisdictionOverride,
  buildCommunityReport,
  buildIntakeDraft,
  checkRolePermission,
  deriveCaseUncertainty,
  diffCaseSnapshots,
  evaluateSourceFreshness,
  exportSafeCsv,
  exportSafeJson,
  filterCases,
  flagCaseAmbiguity,
  getReadinessBlockers,
  moderateCommunityReport,
  resolveCaseAmbiguity,
  restoreVersionAsNewDraft,
  transitionCaseStage,
} from './engine.js';
import {
  INITIAL_CASES,
  INITIAL_COMMUNITY_REPORTS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  STORAGE_KEY,
  clearPlannerState,
  createDefaultPlannerState,
  loadPlannerState,
  savePlannerState,
} from './storage.js';

const REF_DATE = '2026-12-29';

afterEach(() => {
  clearPlannerState();
});

describe('source freshness & uncertainty derivation', () => {
  it('classifies current, aging, stale, conflicting, superseded, and missing sources', () => {
    const dads = OFFICIAL_SOURCES.find((s) => s.id === 'src_cbse_dads_portal');
    const byeLaws = OFFICIAL_SOURCES.find((s) => s.id === 'src_cbse_correction_bye_laws');
    const legacy = OFFICIAL_SOURCES.find((s) => s.id === 'src_cbse_circular_legacy_2018');
    const upmsp = OFFICIAL_SOURCES.find((s) => s.id === 'src_upmsp_portal');
    const missing = OFFICIAL_SOURCES.find((s) => s.id === 'src_tn_dge_missing');

    expect(evaluateSourceFreshness(dads, REF_DATE).status).toBe('current');
    expect(evaluateSourceFreshness(byeLaws, REF_DATE).status).toBe('conflicting_guidance');
    expect(evaluateSourceFreshness(legacy, REF_DATE).status).toBe('superseded_circular');
    expect(evaluateSourceFreshness(upmsp, REF_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness(missing, REF_DATE).status).toBe('missing_source');
  });

  it('derives uncertainty states accurately for conflicting, missing, and legacy cases', () => {
    const cbseCase = INITIAL_CASES.find((c) => c.id === 'case_pec_01');
    const tnLegacy = INITIAL_CASES.find((c) => c.id === 'case_pec_03');
    expect(deriveCaseUncertainty(cbseCase, OFFICIAL_SOURCES, null, REF_DATE).state).toBe(
      'conflicting_or_superseded',
    );
    expect(deriveCaseUncertainty(tnLegacy, OFFICIAL_SOURCES, null, REF_DATE).state).toBe(
      'missing_or_incomplete_rules',
    );
  });
});

describe('governance, RBAC, separation of duties & readiness gates', () => {
  it('never allows any role to issue an official board decision', () => {
    expect(checkRolePermission('source_verifier', 'canIssueOfficialDecision').allowed).toBe(false);
    expect(checkRolePermission('compliance_reviewer', 'canIssueOfficialDecision').allowed).toBe(false);
    expect(checkRolePermission('citizen_applicant', 'canIssueOfficialDecision').allowed).toBe(false);
  });

  it('blocks moving a case with open ambiguities or conflicting sources to packet_ready', () => {
    const cbseCase = INITIAL_CASES.find((c) => c.id === 'case_pec_01');
    const blockers = getReadinessBlockers(cbseCase, OFFICIAL_SOURCES, null, REF_DATE);
    expect(blockers.length).toBeGreaterThanOrEqual(2);

    const moved = transitionCaseStage(
      { ...cbseCase, stage: 'document_gap_check' },
      'packet_ready',
      'compliance_reviewer',
      'Attempt early readiness',
      { sources: OFFICIAL_SOURCES, referenceDate: REF_DATE },
    );
    expect(moved.ok).toBe(false);
    expect(moved.error).toContain('Readiness gate blocked');
  });

  it('enforces separation of duties when resolving ambiguity holds', () => {
    const cbseCase = INITIAL_CASES.find((c) => c.id === 'case_pec_01');
    // Raised by source_verifier -> same role must be blocked
    const selfResolve = resolveCaseAmbiguity(
      cbseCase,
      'amb_pec_01',
      'resolved',
      'Checked current regional circular online',
      'source_verifier',
      REF_DATE,
    );
    expect(selfResolve.ok).toBe(false);
    expect(selfResolve.error).toContain('Separation of duties');

    // Different reviewer role succeeds and appends immutable version snapshot
    const peerResolve = resolveCaseAmbiguity(
      cbseCase,
      'amb_pec_01',
      'resolved',
      'Verified regional office circular supersedes legacy text',
      'compliance_reviewer',
      REF_DATE,
    );
    expect(peerResolve.ok).toBe(true);
    expect(peerResolve.caseRecord.ambiguities[0].status).toBe('resolved');
    expect(peerResolve.caseRecord.versionHistory.length).toBe(
      cbseCase.versionHistory.length + 1,
    );
  });

  it('flags ambiguity and moves a packet_ready case back to ambiguity_hold', () => {
    const cleanCase = {
      ...INITIAL_CASES[1],
      stage: 'packet_ready',
      ambiguities: [],
    };
    const flagged = flagCaseAmbiguity(
      cleanCase,
      {
        type: 'fee_schedule_unverified',
        severity: 'medium',
        summary: 'Divisional fee circular needs fresh check before payment',
      },
      'intake_coordinator',
      REF_DATE,
    );
    expect(flagged.ok).toBe(true);
    expect(flagged.caseRecord.stage).toBe('ambiguity_hold');
  });

  it('supports snapshot diffing and non-destructive restore as draft', () => {
    const cbseCase = INITIAL_CASES[0];
    const diff = diffCaseSnapshots(
      cbseCase.versionHistory[0],
      cbseCase.versionHistory[1],
    );
    expect(diff.some((row) => row.field === 'stage')).toBe(true);

    const restored = restoreVersionAsNewDraft(
      cbseCase,
      1,
      'intake_coordinator',
      REF_DATE,
    );
    expect(restored.ok).toBe(true);
    expect(restored.caseRecord.stage).toBe('intake_draft');
    expect(restored.caseRecord.versionHistory.length).toBe(
      cbseCase.versionHistory.length + 1,
    );
  });
});

describe('intake drafts, community report separation, overrides & safe export', () => {
  it('redacts sensitive data on intake draft creation and blocks credential prompts', () => {
    const blocked = buildIntakeDraft(
      {
        maskedRef: 'PEC-CBSE-2026-09',
        title: 'Reset DigiLocker password help',
        jurisdictionId: 'central_cbse',
      },
      'citizen_applicant',
      REF_DATE,
    );
    expect(blocked.ok).toBe(false);

    const created = buildIntakeDraft(
      {
        maskedRef: 'PEC-CBSE-2026-09',
        title: 'Class 10 duplicate marksheet checklist',
        note: 'Call 9876543210 regarding Roll No: 1234567',
        jurisdictionId: 'central_cbse',
        requestType: 'duplicate_marksheet_certificate',
        documentType: 'secondary_class_10_marksheet',
      },
      'citizen_applicant',
      REF_DATE,
    );
    expect(created.ok).toBe(true);
    expect(created.record.officiallyConfirmed).toBe(false);
    expect(created.record.note).not.toContain('9876543210');
    expect(created.warnings.length).toBeGreaterThan(0);
  });

  it('keeps community reports strictly unverified even after moderation', () => {
    const created = buildCommunityReport(
      {
        jurisdictionId: 'state_mh_msbshse',
        category: 'portal_downtime',
        summary: 'Observed intermittent evening timeouts, contact 9876543210 if needed',
      },
      'citizen_applicant',
      REF_DATE,
    );
    expect(created.ok).toBe(true);
    expect(created.report.isOfficial).toBe(false);
    expect(created.report.officiallyConfirmed).toBe(false);
    expect(created.report.summary).not.toContain('9876543210');

    const moderated = moderateCommunityReport(
      created.report,
      'corroborated_link_submitted',
      'Official notice requested from divisional office',
      'community_moderator',
    );
    expect(moderated.ok).toBe(true);
    expect(moderated.report.isOfficial).toBe(false);
    expect(moderated.report.officiallyConfirmed).toBe(false);
  });

  it('restricts jurisdiction config overrides to source_verifier', () => {
    const denied = applyJurisdictionOverride(
      {},
      'central_cbse',
      { freshnessWindowDays: 60 },
      'citizen_applicant',
    );
    expect(denied.ok).toBe(false);

    const allowed = applyJurisdictionOverride(
      {},
      'central_cbse',
      {
        freshnessWindowDays: 60,
        expectedProcessingMinDays: 10,
        expectedProcessingMaxDays: 35,
      },
      'source_verifier',
    );
    expect(allowed.ok).toBe(true);
    expect(allowed.configOverrides.central_cbse.freshnessWindowDays).toBe(60);
  });

  it('exports safe JSON (separated official vs community) and formula-safe CSV', () => {
    const json = JSON.parse(
      exportSafeJson(INITIAL_CASES, INITIAL_COMMUNITY_REPORTS, {}),
    );
    expect(json.officiallyConfirmed).toBe(false);
    expect(Array.isArray(json.officialPlanningDrafts)).toBe(true);
    expect(Array.isArray(json.unverifiedCommunityReports)).toBe(true);
    json.unverifiedCommunityReports.forEach((r) => expect(r.isOfficial).toBe(false));

    const malicious = [{ ...INITIAL_CASES[0], title: '=HYPERLINK("https://evil.example")' }];
    const csv = exportSafeCsv(malicious, OFFICIAL_SOURCES, {}, REF_DATE);
    expect(csv).toContain('"\'=HYPERLINK');
  });

  it('filters cases by uncertainty state and query', () => {
    const result = filterCases(
      INITIAL_CASES,
      { uncertaintyState: 'missing_or_incomplete_rules' },
      { sources: OFFICIAL_SOURCES, referenceDate: REF_DATE },
    );
    expect(result.map((r) => r.maskedRef)).toEqual(['PEC-TNDG-2026-03']);
  });
});

describe('versioned localStorage persistence & corrupt recovery', () => {
  it('saves, reloads, and recovers cleanly from corrupt JSON', () => {
    const def = createDefaultPlannerState();
    savePlannerState(def);
    const loaded = loadPlannerState();
    expect(loaded.storageMode).toBe('localStorage');
    expect(loaded.state.cases.length).toBe(INITIAL_CASES.length);

    window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
    const recovered = loadPlannerState();
    expect(recovered.recoveredFromCorrupt).toBe(true);
    expect(recovered.state.cases.length).toBe(INITIAL_CASES.length);
  });
});
