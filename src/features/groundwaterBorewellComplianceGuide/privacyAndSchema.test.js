import { describe, expect, it } from 'vitest';
import { CATALOG_METADATA, SOURCE_REGISTRY } from './catalog.js';
import {
  MAX_DRAFT_BYTES,
  SCHEMA_VERSION,
  computeFreshness,
  isOfficialAuthorityUrl,
  parseIsoDate,
  validateDraftImport,
} from './schema.js';
import {
  buildJsonDraftPayload,
  buildPlainTextSummary,
  buildSanitizedCorrectionPreview,
  detectSensitiveData,
  validateCaseLabel,
  validateCorrectionInput,
  validatePrivateNote,
} from './privacy.js';
import { resolveGroundwaterWorkflow, getApplicableChecklistGroups } from './engine.js';

describe('schema: official URL allow-list and freshness', () => {
  it('accepts valid HTTPS .gov.in and .nic.in URLs only', () => {
    expect(isOfficialAuthorityUrl('https://cgwa-bhuneer.mowr.gov.in/')).toBe(true);
    expect(isOfficialAuthorityUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialAuthorityUrl('https://gov.in')).toBe(true);
    expect(isOfficialAuthorityUrl('http://cgwb.gov.in/')).toBe(false);
    expect(isOfficialAuthorityUrl('https://evil-gov.in/')).toBe(false);
    expect(isOfficialAuthorityUrl('https://user:pass@cgwb.gov.in/')).toBe(false);
    expect(isOfficialAuthorityUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialAuthorityUrl('https://cgwb.gov.in/ has space')).toBe(false);
    expect(isOfficialAuthorityUrl('')).toBe(false);
    expect(isOfficialAuthorityUrl(null)).toBe(false);
  });

  it('validates every non-null URL inside SOURCE_REGISTRY', () => {
    SOURCE_REGISTRY.forEach((entry) => {
      if (entry.url !== null) {
        expect(isOfficialAuthorityUrl(entry.url), `Invalid URL in ${entry.id}: ${entry.url}`).toBe(
          true,
        );
      }
    });
  });

  it('rejects malformed or rolled-over calendar dates', () => {
    expect(parseIsoDate('2026-02-31')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('23-12-2026')).toBeNull();
    expect(parseIsoDate('2026-12-23')).not.toBeNull();
  });

  it('classifies verified, aging, stale, expired, and unverified freshness accurately', () => {
    expect(computeFreshness({ lastVerified: '2026-12-23' }, '2026-12-30').status).toBe('verified');
    expect(computeFreshness({ lastVerified: '2026-09-01' }, '2026-12-30').status).toBe('aging');
    expect(computeFreshness({ lastVerified: '2025-11-10' }, '2026-12-30').status).toBe('stale');
    expect(
      computeFreshness({ lastVerified: '2026-12-23', validTo: '2026-12-01' }, '2026-12-30').status,
    ).toBe('expired');
    expect(computeFreshness({ lastVerified: null }, '2026-12-30').status).toBe('unverified');
    expect(computeFreshness({ lastVerified: '2027-02-01' }, '2026-12-30').status).toBe('unverified');
  });
});

describe('schema: draft import validation & version reset', () => {
  it('rejects empty, invalid JSON, oversized, and wrong-schema payloads', () => {
    expect(validateDraftImport('').ok).toBe(false);
    expect(validateDraftImport('{bad json').ok).toBe(false);
    expect(validateDraftImport('[]').ok).toBe(false);
    expect(validateDraftImport(JSON.stringify({ schemaVersion: 99 })).ok).toBe(false);
    const huge = JSON.stringify({ schemaVersion: SCHEMA_VERSION, privateNote: 'x'.repeat(MAX_DRAFT_BYTES + 10) });
    expect(validateDraftImport(huge).ok).toBe(false);
  });

  it('resets checked items and stage when sourceRuleVersion changed', () => {
    const payload = JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      sourceRuleVersion: '2025.01.0',
      workflow: {
        stateCode: 'KA',
        districtId: 'ka-bengaluru-urban',
        localAreaType: 'urban_municipal',
        zoneCategory: 'over_exploited',
        activityType: 'domestic_new_borewell',
        extractionScale: 'single_household_low',
        wellStatus: 'new_borewell',
        flags: ['notified_area', 'unknown_injected_flag'],
      },
      currentStageId: 'stage_decision_conditions',
      checkedItemIds: ['doc_ownership_proof', 'doc_unknown'],
      caseLabel: 'Block check',
      privateNote: 'Verify office timings',
    });

    const res = validateDraftImport(payload, {
      currentRuleVersion: CATALOG_METADATA.ruleVersion,
      validItemIds: ['doc_ownership_proof'],
      validStageIds: ['stage_verify_jurisdiction', 'stage_decision_conditions'],
    });
    expect(res.ok).toBe(true);
    expect(res.ruleVersionChanged).toBe(true);
    expect(res.draft.checkedItemIds).toEqual([]);
    expect(res.draft.currentStageId).toBe('stage_verify_jurisdiction');
    expect(res.draft.workflow.flags).toEqual(['notified_area']);
  });
});

describe('privacy safeguards', () => {
  it('detects Aadhaar, PAN, IFSC, email, phone, OTP/JWT, coordinates, long IDs, address hints, and markup', () => {
    expect(detectSensitiveData('1234 5678 9012').map((f) => f.code)).toContain('aadhaar');
    expect(detectSensitiveData('ABCDE1234F').map((f) => f.code)).toContain('pan');
    expect(detectSensitiveData('SBIN0001234').map((f) => f.code)).toContain('ifsc');
    expect(detectSensitiveData('user@example.com').map((f) => f.code)).toContain('email');
    expect(detectSensitiveData('+91 9876543210').map((f) => f.code)).toContain('phone');
    expect(detectSensitiveData('OTP: 482910').map((f) => f.code)).toContain('secret_token');
    expect(detectSensitiveData('12.9716, 77.5946').map((f) => f.code)).toContain('coordinates');
    expect(detectSensitiveData('Ref 987654321').map((f) => f.code)).toContain('long_number');
    expect(detectSensitiveData('Survey No. 42/3').map((f) => f.code)).toContain('address_hint');
    expect(detectSensitiveData('<script>alert(1)</script>').map((f) => f.code)).toContain('markup');
    expect(detectSensitiveData('Verify latest gazette notification before filing')).toEqual([]);
  });

  it('rejects sensitive values in labels, notes, and correction drafts', () => {
    expect(validateCaseLabel('My check 9876543210').ok).toBe(false);
    expect(validateCaseLabel('East wing borewell check').ok).toBe(true);
    expect(validatePrivateNote('email me at person@example.org').ok).toBe(false);
    expect(validatePrivateNote('Ask clerk about Form 1B copy').ok).toBe(true);

    const badDraft = validateCorrectionInput({
      recordId: 'state-ka-kgwa',
      ruleVersion: '2026.12.1',
      category: 'outdated_rule',
      description: 'Call 9876543210 regarding plot 12 update',
      publicDataConfirmed: true,
    });
    expect(badDraft.ok).toBe(false);
    expect(badDraft.errors.description).toMatch(/Blocked sensitive content/);

    const goodDraft = validateCorrectionInput({
      recordId: 'state-ka-kgwa',
      ruleVersion: '2026.12.1',
      category: 'outdated_rule',
      description: 'A newer 2026 state circular updates the form filing portal instructions.',
      publicDataConfirmed: true,
    });
    expect(goodDraft.ok).toBe(true);
    expect(goodDraft.sanitized.visibility).toBe('private-local-draft-only');
    expect(goodDraft.sanitized.personalDataCollected).toBe(false);
    expect(buildSanitizedCorrectionPreview(goodDraft.sanitized)).toContain('NOT a government complaint');
  });

  it('omits private label and note from plain-text summary exports', () => {
    const workflow = {
      stateCode: 'KA',
      districtId: 'ka-bengaluru-urban',
      localAreaType: 'urban_municipal',
      zoneCategory: 'over_exploited',
      activityType: 'domestic_new_borewell',
      extractionScale: 'single_household_low',
      wellStatus: 'new_borewell',
      flags: [],
    };
    const plan = resolveGroundwaterWorkflow(workflow, { referenceDate: '2026-12-30' });
    const checklistGroups = getApplicableChecklistGroups(workflow, { referenceDate: '2026-12-30' });
    const summary = buildPlainTextSummary({
      plan,
      checklistGroups,
      checkedItemIds: ['doc_ownership_proof'],
      currentStage: plan.stages[0],
      ruleVersion: CATALOG_METADATA.ruleVersion,
      referenceDate: '2026-12-30',
    });
    expect(summary).not.toContain('SECRET_LABEL_XYZ');
    expect(summary).not.toContain('SECRET_NOTE_XYZ');
    expect(summary).toContain('private labels and notes intentionally omitted');
    expect(summary).toContain('call 112 immediately');

    const jsonDraft = JSON.parse(
      buildJsonDraftPayload({
        ruleVersion: CATALOG_METADATA.ruleVersion,
        workflow,
        currentStageId: 'stage_verify_jurisdiction',
        checkedItemIds: ['doc_ownership_proof'],
        caseLabel: '1234 5678 9012',
        privateNote: 'user@example.com',
      }),
    );
    expect(jsonDraft.caseLabel).toBe('');
    expect(jsonDraft.privateNote).toBe('');
  });
});
