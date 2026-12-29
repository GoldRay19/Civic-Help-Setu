import { describe, expect, it } from 'vitest';
import {
  appendRevisionEntry,
  buildCorrectionReportDraft,
  buildReadinessChecklist,
  buildRedactedExportObject,
  buildRedactedTextExport,
  createAmbiguityFlag,
  diffDaysUtc,
  evaluateConfidentialityOverview,
  evaluateFreshness,
  evaluateJurisdictionContext,
  filterOfficialSources,
  routeSupportPathways,
  transitionAmbiguityStatus,
} from './engine.js';
import {
  STORAGE_KEY,
  loadSavedState,
  purgeSavedState,
  saveStateWithConsent,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    size: () => map.size,
  };
}

describe('freshness and jurisdiction evaluation', () => {
  it('promotes verified records older than 180 days to outdated and handles edge dates', () => {
    expect(diffDaysUtc('2026-06-29', '2026-12-26')).toBe(180);
    expect(
      evaluateFreshness({ freshnessState: 'verified', lastVerifiedAt: '2026-07-02' }, '2026-12-29').status,
    ).toBe('verified');
    expect(
      evaluateFreshness({ freshnessState: 'verified', lastVerifiedAt: '2026-07-01' }, '2026-12-29').status,
    ).toBe('outdated');
    expect(
      evaluateFreshness({ freshnessState: 'verified', lastVerifiedAt: '2027-02-01' }, '2026-12-29').status,
    ).toBe('incomplete');
    expect(
      evaluateFreshness({ freshnessState: 'verified', lastVerifiedAt: 'bad-date' }, '2026-12-29').status,
    ).toBe('incomplete');
    expect(
      evaluateFreshness({ freshnessState: 'unavailable', lastVerifiedAt: '2026-12-01' }, '2026-12-29').status,
    ).toBe('unavailable');
  });

  it('flags delhi as outdated, uttar_pradesh as conflicting, and other_state_ut as incomplete', () => {
    expect(evaluateJurisdictionContext('delhi', '2026-12-29').freshness.status).toBe('outdated');
    expect(evaluateJurisdictionContext('uttar_pradesh', '2026-12-29').freshness.status).toBe('conflicting');
    expect(evaluateJurisdictionContext('other_state_ut', '2026-12-29').freshness.status).toBe('incomplete');
    expect(evaluateJurisdictionContext('maharashtra', '2026-12-29').freshness.status).toBe('verified');
  });
});

describe('routing, confidentiality, and readiness checklist', () => {
  it('routes emergency danger with 112 and 181 prioritized and banner required', () => {
    const res = routeSupportPathways({
      jurisdictionId: 'maharashtra',
      domain: 'emergency_safety',
      locationNexus: 'transit_cross_state',
      urgency: 'immediate_danger',
    });
    expect(res.emergencyBannerRequired).toBe(true);
    expect(res.pathways[0].id).toBe('path-112-erss');
    expect(res.pathways.some((p) => p.id === 'path-181-osc')).toBe(true);
  });

  it('routes workplace harassment to PoSH ICC/LCC and online abuse to cybercrime 1930', () => {
    const workplace = routeSupportPathways({
      jurisdictionId: 'karnataka',
      domain: 'workplace_harassment',
      locationNexus: 'workplace_campus',
      urgency: 'planning_support',
    });
    expect(workplace.pathways[0].id).toBe('path-posh-icc-lcc');

    const cyber = routeSupportPathways({
      jurisdictionId: 'national',
      domain: 'cyber_harassment',
      locationNexus: 'online_remote',
      urgency: 'planning_support',
    });
    expect(cyber.pathways[0].id).toBe('path-cyber-1930');
  });

  it('evaluates confidentiality overview with uncertainty warnings for conflicting jurisdictions', () => {
    const conf = evaluateConfidentialityOverview({
      domain: 'domestic_violence',
      jurisdictionId: 'uttar_pradesh',
    });
    expect(conf.jurisdictionFreshness.status).toBe('conflicting');
    expect(conf.rules.every((r) => r.jurisdictionUncertainty)).toBe(true);
    expect(conf.rules.some((r) => r.statutoryExceptions.length > 0)).toBe(true);
  });

  it('computes readiness checklist summary accurately', () => {
    const checklist = buildReadinessChecklist('workplace_harassment', {
      'chk-safe-device': 'ready_offline',
      'chk-helpline-offline': 'ask_authority',
      'chk-jurisdiction-name': 'not_applicable',
    });
    expect(checklist.summary.completed).toBe(1);
    expect(checklist.summary.needAuthority).toBe(1);
    expect(checklist.summary.applicable).toBe(checklist.summary.total - 1);
  });
});

describe('ambiguity review triage, revisions, sources, and exports', () => {
  it('enforces role guard and state machine transitions with officialDecisionEffect none', () => {
    const blockedAuthority = createAmbiguityFlag(
      {
        jurisdictionId: 'delhi',
        category: 'outdated_circular',
        severity: 'high',
        summary: 'District Protection Officer notice date is stale.',
      },
      'statutory_authority',
    );
    expect(blockedAuthority.ok).toBe(false);

    const created = createAmbiguityFlag(
      {
        jurisdictionId: 'delhi',
        category: 'outdated_circular',
        severity: 'high',
        summary: 'District Protection Officer notice date is stale.',
      },
      'citizen_seeker',
    );
    expect(created.ok).toBe(true);
    expect(created.entry.officialDecisionEffect).toBe('none');

    const citizenBlocked = transitionAmbiguityStatus({
      entry: created.entry,
      nextStatus: 'needs_authority_confirmation',
      actorRoleId: 'citizen_seeker',
    });
    expect(citizenBlocked.ok).toBe(false);

    const needsRationale = transitionAmbiguityStatus({
      entry: created.entry,
      nextStatus: 'resolved_informational',
      reviewerNote: 'ok',
      actorRoleId: 'reviewer_triage',
    });
    expect(needsRationale.ok).toBe(false);

    const triaged = transitionAmbiguityStatus({
      entry: created.entry,
      nextStatus: 'needs_authority_confirmation',
      reviewerNote: 'Verify updated notice on official Delhi WCD portal.',
      actorRoleId: 'reviewer_triage',
    });
    expect(triaged.ok).toBe(true);
    expect(triaged.entry.status).toBe('needs_authority_confirmation');
    expect(triaged.entry.officialDecisionEffect).toBe('none');

    const invalidJump = transitionAmbiguityStatus({
      entry: created.entry,
      nextStatus: 'reopened',
      actorRoleId: 'reviewer_triage',
    });
    expect(invalidJump.ok).toBe(false);
  });

  it('maintains append-only revision log and filters official sources including unavailable demo fixture', () => {
    const log1 = appendRevisionEntry([], {
      actorRoleId: 'citizen_seeker',
      actionType: 'jurisdiction_changed',
      summary: 'Selected Maharashtra.',
    });
    const log2 = appendRevisionEntry(log1, {
      actorRoleId: 'reviewer_triage',
      actionType: 'ambiguity_triaged',
      summary: 'Moved flag to needs_authority_confirmation.',
    });
    expect(log2).toHaveLength(2);
    expect(log2[0].revision).toBe('local-r2');
    expect(log2[1].revision).toBe('local-r1');

    const filtered = filterOfficialSources({ freshness: 'unavailable', dataKind: 'illustrative_demo' });
    expect(filtered.items).toHaveLength(1);
    expect(filtered.health.outdated).toBeGreaterThanOrEqual(1);
    expect(filtered.health.conflicting).toBeGreaterThanOrEqual(1);
  });

  it('generates unsent correction drafts and redacted text/JSON exports', () => {
    const draft = buildCorrectionReportDraft(
      {
        jurisdictionId: 'uttar_pradesh',
        issueType: 'jurisdiction_conflict',
        suggestedUrl: 'https://wcd.gov.in/',
        details: 'District desk notice conflicts with central Mission Shakti mapping.',
      },
      'support_facilitator',
    );
    expect(draft.ok).toBe(true);
    expect(draft.draft.transmitted).toBe(false);
    expect(draft.draft.officialDecisionEffect).toBe('none');

    const jsonExport = buildRedactedExportObject({
      jurisdictionId: 'uttar_pradesh',
      domain: 'domestic_violence',
      locationNexus: 'current_residence',
      urgency: 'planning_support',
    });
    expect(jsonExport.submittedToGovernment).toBe(false);
    expect(jsonExport.officialDecisionEffect).toBe('none');

    const textExport = buildRedactedTextExport({
      jurisdictionId: 'delhi',
      domain: 'all',
      locationNexus: 'unsure_location',
      urgency: 'planning_support',
    });
    expect(textExport).toContain('[INFO ONLY]');
    expect(textExport).toContain('[OUTDATED]');
  });
});

describe('consent-gated storage and failure recovery', () => {
  it('writes zero bytes without consent, saves redacted data with consent, and purges cleanly', () => {
    const store = createMemoryStorage();
    const blocked = saveStateWithConsent(
      { consentGiven: false, privacyMode: 'session_only', jurisdictionId: 'maharashtra' },
      store,
    );
    expect(blocked.ok).toBe(false);
    expect(store.size()).toBe(0);

    const saved = saveStateWithConsent(
      {
        consentGiven: true,
        privacyMode: 'consent_saved',
        jurisdictionId: 'karnataka',
        password: 'must-be-stripped',
        ambiguities: [{ summary: 'Call 9876543210 for desk', severity: 'low', status: 'open' }],
      },
      store,
    );
    expect(saved.ok).toBe(true);
    expect(store.size()).toBe(1);

    const loaded = loadSavedState(store);
    expect(loaded.ok).toBe(true);
    expect(loaded.persisted).toBe(true);
    expect(loaded.state.jurisdictionId).toBe('karnataka');
    expect(JSON.stringify(loaded.state)).not.toContain('must-be-stripped');
    expect(JSON.stringify(loaded.state)).not.toContain('9876543210');

    const purged = purgeSavedState(store);
    expect(purged.ok).toBe(true);
    expect(store.size()).toBe(0);
  });

  it('recovers safely from corrupted storage payloads', () => {
    const store = createMemoryStorage();
    store.setItem(STORAGE_KEY, '{not-valid-json');
    const loaded = loadSavedState(store);
    expect(loaded.ok).toBe(false);
    expect(loaded.persisted).toBe(false);
    expect(loaded.state.jurisdictionId).toBe('national');
  });
});
