import { describe, expect, it, beforeEach, vi } from 'vitest';
import {
  CATALOG_METADATA,
  SOURCE_REGISTRY,
} from './catalog.js';
import {
  filterSources,
  filterStatuses,
  getAllChecklistItemIds,
  getAllEnrichedSources,
  getAllProcessStageIds,
  getApplicableChecklistGroups,
  resolveJurisdictionPlan,
} from './engine.js';
import {
  buildJsonDraftPayload,
  buildPlainTextSummary,
  buildSanitizedCorrectionPreview,
  detectSensitiveData,
  validateCaseLabel,
  validateCorrectionDraft,
  validatePrivateNote,
} from './privacy.js';
import {
  computeFreshness,
  DEFAULT_WORKFLOW,
  isOfficialAuthorityUrl,
  MAX_DRAFT_BYTES,
  parseIsoDate,
  summarizeFreshness,
  validateDraftImport,
} from './schema.js';
import {
  clearGuideState,
  loadGuideState,
  saveGuideState,
  STORAGE_KEY,
} from './storage.js';

describe('schema: official URL allow-list and date/freshness checks', () => {
  it('accepts only HTTPS .gov.in/.nic.in URLs and rejects lookalikes, HTTP, credentials, and scripts', () => {
    expect(isOfficialAuthorityUrl('https://cgwa-bhuneer.mowr.gov.in/')).toBe(true);
    expect(isOfficialAuthorityUrl('https://www.bwssb.karnataka.gov.in')).toBe(true);
    expect(isOfficialAuthorityUrl('https://example.nic.in/notice.pdf')).toBe(true);

    expect(isOfficialAuthorityUrl('http://cgwb.gov.in/')).toBe(false);
    expect(isOfficialAuthorityUrl('https://evil-gov.in/')).toBe(false);
    expect(isOfficialAuthorityUrl('https://cgwb.gov.in.evil.com/')).toBe(false);
    expect(isOfficialAuthorityUrl('https://user:pass@cgwb.gov.in/')).toBe(false);
    expect(isOfficialAuthorityUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialAuthorityUrl('https://cgwb.gov.in/ path')).toBe(false);
    expect(isOfficialAuthorityUrl(null)).toBe(false);
  });

  it('ensures every non-null catalog URL passes strict official-domain validation', () => {
    for (const src of SOURCE_REGISTRY) {
      if (src.url !== null) {
        expect(isOfficialAuthorityUrl(src.url), `Invalid URL in ${src.id}: ${src.url}`).toBe(true);
      } else {
        expect(src.availability).toBe('unavailable');
      }
    }
  });

  it('rejects malformed or rolled-over calendar dates', () => {
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2025-02-29')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('2026-04-31')).toBeNull();
    expect(parseIsoDate('23-12-2026')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
  });

  it('classifies verified, aging, stale, expired, and unverified freshness accurately', () => {
    const ref = '2026-12-30';
    expect(computeFreshness({ lastVerified: '2026-12-20' }, ref).status).toBe('verified');
    expect(computeFreshness({ lastVerified: '2026-09-01' }, ref).status).toBe('aging');
    expect(computeFreshness({ lastVerified: '2025-11-10' }, ref).status).toBe('stale');
    expect(computeFreshness({ lastVerified: '2025-11-10' }, ref).isOutdated).toBe(true);
    expect(computeFreshness({ lastVerified: '2026-12-20', validTo: '2026-06-30' }, ref).status).toBe(
      'expired',
    );
    expect(computeFreshness({ lastVerified: null }, ref).status).toBe('unverified');
    expect(computeFreshness({ lastVerified: '2027-01-15' }, ref).status).toBe('unverified');

    const summary = summarizeFreshness(SOURCE_REGISTRY, ref);
    expect(summary.stale).toBeGreaterThanOrEqual(1);
    expect(summary.unverified).toBeGreaterThanOrEqual(1);
  });
});

describe('engine: multi-tier jurisdiction variations and edge cases', () => {
  const ref = '2026-12-30';

  it('resolves all 4 tiers for Karnataka Bengaluru Urban (KGWA + DSC + BWSSB)', () => {
    const plan = resolveJurisdictionPlan(DEFAULT_WORKFLOW, { referenceDate: ref });
    expect(plan.isIncomplete).toBe(false);
    expect(plan.tierAssignments.map((s) => s.tier)).toEqual([
      'central',
      'state',
      'district',
      'local',
    ]);
    expect(plan.tierAssignments.find((s) => s.tier === 'state').id).toBe('state-ka-kgwa');
    expect(plan.tierAssignments.find((s) => s.tier === 'local').id).toBe('local-ka-bwssb');
  });

  it('surfaces overlap conflict alerts for Maharashtra (CGWA + GSDA)', () => {
    const plan = resolveJurisdictionPlan(
      {
        ...DEFAULT_WORKFLOW,
        stateCode: 'MH',
        districtId: 'mh-pune',
      },
      { referenceDate: ref },
    );
    expect(plan.alerts.some((a) => a.kind === 'conflict')).toBe(true);
    expect(plan.pairedCentralSources.map((s) => s.id)).toEqual([
      'central-cgwa-so-3289',
      'central-cgwa-so-1509',
    ]);
  });

  it('surfaces stale warning for Rajasthan and unavailable local bylaw warning for Gujarat', () => {
    const rjPlan = resolveJurisdictionPlan(
      { ...DEFAULT_WORKFLOW, stateCode: 'RJ', districtId: 'rj-jaipur' },
      { referenceDate: ref },
    );
    expect(rjPlan.alerts.some((a) => a.kind === 'outdated')).toBe(true);

    const gjPlan = resolveJurisdictionPlan(
      { ...DEFAULT_WORKFLOW, stateCode: 'GJ', districtId: 'gj-ahmedabad' },
      { referenceDate: ref },
    );
    expect(gjPlan.alerts.some((a) => a.kind === 'unavailable')).toBe(true);
  });

  it('handles rural Gram Panchayat, NCT Delhi strict note, OTHER state fallback, and incomplete inputs', () => {
    const ruralPlan = resolveJurisdictionPlan(
      { ...DEFAULT_WORKFLOW, localAreaType: 'rural_gram_panchayat' },
      { referenceDate: ref },
    );
    expect(ruralPlan.tierAssignments.find((s) => s.tier === 'local').id).toBe(
      'local-rural-gram-panchayat',
    );
    expect(ruralPlan.alerts.some((a) => a.kind === 'unavailable')).toBe(true);

    const dlPlan = resolveJurisdictionPlan(
      { ...DEFAULT_WORKFLOW, stateCode: 'DL', districtId: 'dl-south-delhi' },
      { referenceDate: ref },
    );
    expect(dlPlan.summaryNote).toContain('Delhi');

    const otherPlan = resolveJurisdictionPlan(
      { ...DEFAULT_WORKFLOW, stateCode: 'OTHER', districtId: 'other-district', zoneCategory: 'unknown' },
      { referenceDate: ref },
    );
    expect(otherPlan.alerts.some((a) => a.kind === 'caution')).toBe(true);

    const incompletePlan = resolveJurisdictionPlan(
      { stateCode: '', districtId: '', localAreaType: '', activityType: '' },
      { referenceDate: ref },
    );
    expect(incompletePlan.isIncomplete).toBe(true);
    expect(incompletePlan.alerts.some((a) => a.kind === 'incomplete')).toBe(true);
  });

  it('triggers urgent 112 safety alert for open/abandoned borewell hazards', () => {
    const plan = resolveJurisdictionPlan(
      { ...DEFAULT_WORKFLOW, activityType: 'open_abandoned_borewell_safety' },
      { referenceDate: ref },
    );
    const safetyAlert = plan.alerts.find((a) => a.kind === 'safety');
    expect(safetyAlert).toBeTruthy();
    expect(safetyAlert.message).toContain('112');
  });

  it('selects dynamic checklists and filters registry/statuses cleanly', () => {
    const bulkGroups = getApplicableChecklistGroups(
      { ...DEFAULT_WORKFLOW, activityType: 'commercial_bulk_supply', extractionScale: 'large_or_bulk' },
      { referenceDate: ref },
    );
    expect(bulkGroups.some((g) => g.id === 'grp-commercial-industrial')).toBe(true);

    const ruralGroups = getApplicableChecklistGroups(
      { ...DEFAULT_WORKFLOW, localAreaType: 'rural_gram_panchayat' },
      { referenceDate: ref },
    );
    expect(ruralGroups.some((g) => g.id === 'grp-rural-panchayat')).toBe(true);

    expect(filterSources('bwssb', { tier: 'local', referenceDate: ref }).length).toBe(1);
    expect(filterSources('zzzz-no-match', { referenceDate: ref })).toEqual([]);
    expect(filterStatuses('sealing', ref).length).toBe(1);
    expect(filterStatuses('nonexistent-status', ref)).toEqual([]);
    expect(getAllEnrichedSources(ref).length).toBe(SOURCE_REGISTRY.length);
  });
});

describe('privacy, draft import validation, and opt-in local storage', () => {
  beforeEach(() => {
    clearGuideState();
    vi.restoreAllMocks();
  });

  it('detects sensitive identifiers, coordinates, secrets, address hints, and HTML/script markup', () => {
    const samples = [
      ['aadhaar', '1234 5678 9012'],
      ['pan', 'ABCDE1234F'],
      ['ifsc', 'SBIN0001234'],
      ['email', 'resident@example.com'],
      ['phone', '+91 9876543210'],
      ['secret_token', 'otp=482910'],
      ['coordinates', '12.9716, 77.5946'],
      ['long_number', '987654321'],
      ['address_hint', 'Plot No. 42B'],
      ['markup', '<script>alert(1)</script>'],
    ];

    for (const [code, value] of samples) {
      const codes = detectSensitiveData(value).map((f) => f.code);
      expect(codes, `Expected ${code} for "${value}"`).toContain(code);
    }

    expect(validateCaseLabel('My phone 9876543210').ok).toBe(false);
    expect(validatePrivateNote('Survey No 123 check').ok).toBe(false);
    expect(validateCaseLabel('North wing check').ok).toBe(true);
    expect(validatePrivateNote('Verify latest RWH circular before applying').ok).toBe(true);
  });

  it('rejects unsafe or incomplete correction drafts and builds redacted previews', () => {
    const bad = validateCorrectionDraft({
      recordId: 'state-rj-stale-ref',
      category: 'outdated_rule',
      description: 'Email me at test@example.com regarding updated order.',
      publicDataConfirmed: false,
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.description).toBeTruthy();
    expect(bad.errors.publicDataConfirmed).toBeTruthy();

    const good = validateCorrectionDraft({
      recordId: 'state-rj-stale-ref',
      ruleVersion: '2025.11',
      category: 'outdated_rule',
      description: 'State water department published a newer notification superseding the 2025 reference.',
      publicDataConfirmed: true,
    });
    expect(good.ok).toBe(true);
    expect(good.sanitized.visibility).toBe('private-local-draft-only');
    expect(buildSanitizedCorrectionPreview(good.sanitized)).toContain('never posted publicly');
  });

  it('omits private label and notes from plain-text summary exports', () => {
    const plan = resolveJurisdictionPlan(DEFAULT_WORKFLOW);
    const groups = getApplicableChecklistGroups(DEFAULT_WORKFLOW);
    const summary = buildPlainTextSummary({
      plan,
      checklistGroups: groups,
      checkedItemIds: ['chk-verify-block-zone'],
      currentStage: plan.stages[0],
      ruleVersion: CATALOG_METADATA.ruleVersion,
      referenceDate: '2026-12-30',
      caseLabel: 'PRIVATE_LABEL_SECRET',
      privateNote: 'PRIVATE_NOTE_SECRET',
    });
    expect(summary).toContain('DISCLAIMER');
    expect(summary).not.toContain('PRIVATE_LABEL_SECRET');
    expect(summary).not.toContain('PRIVATE_NOTE_SECRET');
    expect(summary).toContain('112');
  });

  it('enforces 16 KB JSON import cap and resets checklist/stage on ruleVersion change', () => {
    const oversized = JSON.stringify({ pad: 'x'.repeat(MAX_DRAFT_BYTES + 100) });
    expect(validateDraftImport(oversized).ok).toBe(false);
    expect(validateDraftImport('{bad json').ok).toBe(false);
    expect(validateDraftImport(JSON.stringify({ schemaVersion: 99 })).ok).toBe(false);

    const oldVersionDraft = buildJsonDraftPayload({
      ruleVersion: '2025.01.0',
      workflow: DEFAULT_WORKFLOW,
      currentStageId: 'stage_post_noc_compliance',
      checkedItemIds: ['chk-verify-block-zone'],
      caseLabel: 'East check',
      privateNote: 'Check circular',
    });
    const res = validateDraftImport(oldVersionDraft, {
      currentRuleVersion: CATALOG_METADATA.ruleVersion,
      validItemIds: getAllChecklistItemIds(),
      validStageIds: getAllProcessStageIds(),
    });
    expect(res.ok).toBe(true);
    expect(res.ruleVersionChanged).toBe(true);
    expect(res.draft.checkedItemIds).toEqual([]);
    expect(res.draft.currentStageId).toBe('stage_jurisdiction_check');
  });

  it('keeps state in memory by default, writes only on opt-in, sanitizes poisoned storage, and clears cleanly', () => {
    const mem = saveGuideState({
      workflow: DEFAULT_WORKFLOW,
      caseLabel: 'Generic check',
      localPersistenceEnabled: false,
    });
    expect(mem.mode).toBe('memory');

    const stored = saveGuideState({
      workflow: DEFAULT_WORKFLOW,
      caseLabel: 'Generic check',
      privateNote: 'Aadhaar 1234 5678 9012',
      localPersistenceEnabled: true,
    });
    expect(stored.state.privateNote).toBe('');

    const cleared = clearGuideState();
    expect(cleared.state.localPersistenceEnabled).toBe(false);

    // Simulate poisoned storage read (if localStorage exists in environment)
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          schemaVersion: 1,
          sourceRuleVersion: CATALOG_METADATA.ruleVersion,
          workflow: DEFAULT_WORKFLOW,
          caseLabel: 'test@example.com',
          privateNote: 'ABCDE1234F',
          correctionDrafts: [
            { recordId: 'x', description: 'Call 9876543210 immediately' },
            { recordId: 'y', description: 'Broken official link on state portal notice page.' },
          ],
        }),
      );
      const reloaded = loadGuideState();
      expect(reloaded.state.caseLabel).toBe('');
      expect(reloaded.state.privateNote).toBe('');
      expect(reloaded.state.correctionDrafts.length).toBe(1);
      clearGuideState();
    }
  });
});
