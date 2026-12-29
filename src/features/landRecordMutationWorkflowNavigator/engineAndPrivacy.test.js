import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  buildCorrectionReportText,
  buildGuidedWorkflow,
  buildPlainTextSummary,
  buildSourcesCsv,
  buildSourcesJson,
  daysBetweenIsoDates,
  evaluateSourceFreshness,
  getStateProfile,
  resolveSourcesForJurisdiction,
} from './engine.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  isOfficialHttpsUrl,
  maskReferenceId,
  projectPublicSourceRecord,
  redactSensitiveText,
  sanitizeCorrectionDraft,
  sanitizePrivateDraft,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  SCHEMA_VERSION,
  STORAGE_KEY,
  isValidIsoDate,
  validateWorkflowInput,
} from './schema.js';
import {
  clearLocalWorkspaceState,
  loadLocalWorkspaceState,
  saveLocalWorkspaceState,
} from './storage.js';

function createMemoryStorage({ throwOnSet = false, initial = {} } = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, val) => {
      if (throwOnSet) throw new Error('QuotaExceededError');
      data.set(key, String(val));
    },
    removeItem: (key) => {
      data.delete(key);
    },
    snapshot: () => Object.fromEntries(data.entries()),
  };
}

describe('catalog provenance & official-URL allowlist', () => {
  it('ensures every non-null source URL is strictly HTTPS on an allowlisted .gov.in/.nic.in host', () => {
    for (const source of OFFICIAL_SOURCES) {
      if (source.url !== null) {
        expect(isOfficialHttpsUrl(source.url), `${source.id}: ${source.url}`).toBe(true);
      } else {
        expect(source.verificationStatus).toBe('unavailable');
      }
    }
  });

  it('rejects HTTP, credentialed, spoofed, and non-government URLs', () => {
    expect(isOfficialHttpsUrl('http://erekha.kerala.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@dolr.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://dolr.gov.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('https://fake-bhulekh.com/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('')).toBe(false);
  });

  it('ensures every state profile references only valid catalog source IDs', () => {
    const ids = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const profile of STATE_PROFILES) {
      expect(profile.sourceIds.length).toBeGreaterThan(0);
      for (const sourceId of profile.sourceIds) {
        expect(ids.has(sourceId), `${profile.code} -> ${sourceId}`).toBe(true);
      }
    }
  });
});

describe('date validation & freshness evaluation', () => {
  it('rejects invalid calendar dates and computes exact day deltas', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(daysBetweenIsoDates('2026-12-01', '2026-12-29')).toBe(28);
    expect(daysBetweenIsoDates('2026-02-30', '2026-12-29')).toBeNull();
  });

  it('classifies current, aging, outdated, unavailable, and future-skewed sources accurately', () => {
    expect(
      evaluateSourceFreshness(
        { category: 'ror_mutation_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-12-20' },
        DEFAULT_REFERENCE_DATE
      ).state
    ).toBe('current');

    expect(
      evaluateSourceFreshness(
        { category: 'ror_mutation_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-11-15' },
        DEFAULT_REFERENCE_DATE
      ).state
    ).toBe('aging');

    expect(
      evaluateSourceFreshness(
        { category: 'ror_mutation_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-09-01' },
        DEFAULT_REFERENCE_DATE
      ).state
    ).toBe('outdated');

    expect(
      evaluateSourceFreshness(
        { category: 'district_notice', verificationStatus: 'unavailable', lastVerifiedDate: null },
        DEFAULT_REFERENCE_DATE
      ).state
    ).toBe('unverified');

    expect(
      evaluateSourceFreshness(
        { category: 'ror_mutation_portal', verificationStatus: 'verified', lastVerifiedDate: '2027-01-15' },
        DEFAULT_REFERENCE_DATE
      ).state
    ).toBe('unverified');
  });
});

describe('jurisdiction variations & guided decision engine', () => {
  it('models distinct state authority ladders and local-body variations', () => {
    const mh = getStateProfile('MH');
    const br = getStateProfile('BR');
    const up = getStateProfile('UP');
    const fallback = getStateProfile('ZZ');

    expect(mh.authorityLadder.some((r) => r.role.includes('SDO'))).toBe(true);
    expect(br.authorityLadder.some((r) => r.role.includes('DCLR'))).toBe(true);
    expect(up.authorityLadder.some((r) => r.role.includes('SDM'))).toBe(true);
    expect(fallback.code).toBe('OTHER');
    expect(fallback.statuteName).toContain('not bundled');
  });

  it('distinguishes Karnataka rural GP e-Swathu vs agricultural Bhoomi and adds local-body track', () => {
    const gpFlow = buildGuidedWorkflow({
      stateCode: 'KA',
      pathway: 'inheritance_undisputed',
      landCategory: 'rural_residential_abadi',
      disputeStatus: 'none_uncontested',
      docReadiness: 'ready_core',
      currentStatusId: 'not_started',
    });

    expect(gpFlow.trackType).toBe('local_body_dual_track');
    expect(gpFlow.decisionHighlights.separateLocalBodyCheckRequired).toBe(true);
    expect(gpFlow.pointOfUseSources.some((s) => s.id === 'ka-eswathu')).toBe(true);
    expect(gpFlow.documents.some((d) => d.id === 'doc-gp-form')).toBe(true);
  });

  it('surfaces conflicting, partial, outdated, unavailable, and out-of-scope alerts honestly', () => {
    const rjFlow = buildGuidedWorkflow({
      stateCode: 'RJ',
      pathway: 'registered_transfer',
      landCategory: 'agricultural_rural',
      disputeStatus: 'none_uncontested',
      docReadiness: 'ready_core',
      currentStatusId: 'not_started',
    });
    expect(rjFlow.decisionHighlights.dualPortalConflictDetected).toBe(true);
    expect(rjFlow.transparencyAlerts.some((a) => a.code.startsWith('conflict_'))).toBe(true);

    const dlFlow = buildGuidedWorkflow({
      stateCode: 'DL',
      pathway: 'registered_transfer',
      landCategory: 'urban_municipal',
      disputeStatus: 'none_uncontested',
      docReadiness: 'ready_core',
      currentStatusId: 'not_started',
    });
    expect(dlFlow.transparencyAlerts.some((a) => a.code.startsWith('partial_'))).toBe(true);

    const otherFlow = buildGuidedWorkflow({
      stateCode: 'OTHER',
      pathway: 'inheritance_undisputed',
      landCategory: 'unknown_unsure',
      disputeStatus: 'none_uncontested',
      docReadiness: 'partial_missing',
      currentStatusId: 'not_started',
    });
    expect(otherFlow.decisionHighlights.isFallbackJurisdiction).toBe(true);
    expect(otherFlow.transparencyAlerts.some((a) => a.code === 'fallback_jurisdiction')).toBe(true);
    expect(otherFlow.transparencyAlerts.some((a) => a.code === 'unavailable_district_notices')).toBe(true);
    expect(otherFlow.transparencyAlerts.some((a) => a.code.startsWith('scope_'))).toBe(true);
  });

  it('routes title disputes to civil court screening and rejected cases to statutory appeals', () => {
    const titleFlow = buildGuidedWorkflow({
      stateCode: 'UP',
      pathway: 'title_dispute',
      landCategory: 'agricultural_rural',
      disputeStatus: 'title_or_fraud_claim',
      docReadiness: 'ready_core',
      currentStatusId: 'civil_title_referral',
    });
    expect(titleFlow.trackType).toBe('civil_title_referral');
    expect(titleFlow.decisionHighlights.civilCourtReferral).toBe(true);
    expect(titleFlow.documents.some((d) => d.id === 'doc-title-chain-bundle')).toBe(true);

    const appealFlow = buildGuidedWorkflow({
      stateCode: 'BR',
      pathway: 'inheritance_contested',
      landCategory: 'agricultural_rural',
      disputeStatus: 'rejected_or_delayed',
      docReadiness: 'returned_defect',
      currentStatusId: 'rejected_appealable',
    });
    expect(appealFlow.trackType).toBe('appeal_statutory_track');
    expect(appealFlow.decisionHighlights.statutoryAppealRecommended).toBe(true);
    expect(appealFlow.processStages.some((s) => s.id === 'statutory-appeal')).toBe(true);
  });

  it('validates workflow inputs strictly', () => {
    expect(validateWorkflowInput({ stateCode: '', pathway: 'bad', districtName: 'x'.repeat(85) }).valid).toBe(false);
    expect(
      validateWorkflowInput({
        stateCode: 'MH',
        pathway: 'inheritance_undisputed',
        landCategory: 'agricultural_rural',
        disputeStatus: 'none_uncontested',
        docReadiness: 'ready_core',
        districtName: 'Pune',
      }).valid
    ).toBe(true);
  });
});

describe('privacy safeguards, redaction, CSV safety & public-view isolation', () => {
  it('detects and redacts sensitive PII patterns and strips control characters', () => {
    const sample =
      'Call 9876543210, Aadhaar 1234 5678 9012, email a@b.co, UPI raju@ybl, PAN ABCDE1234F, IFSC SBIN0001234, OTP: 654321\u0007';
    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitiveData).toBe(true);
    expect(detected.findings.length).toBeGreaterThanOrEqual(6);

    const redacted = redactSensitiveText(sample);
    expect(redacted.wasRedacted).toBe(true);
    expect(redacted.sanitized).not.toContain('9876543210');
    expect(redacted.sanitized).not.toContain('1234 5678 9012');
    expect(redacted.sanitized).not.toContain('a@b.co');
    expect(redacted.sanitized).not.toContain('raju@ybl');
    expect(redacted.sanitized).not.toContain('ABCDE1234F');
    expect(redacted.sanitized).not.toContain('SBIN0001234');
    expect(redacted.sanitized).not.toContain('654321');
    expect(redacted.sanitized).not.toContain('\u0007');
  });

  it('masks reference IDs to last 4 alphanumeric characters only', () => {
    expect(maskReferenceId('MUT-2026-984512')).toBe('****4512');
    expect(maskReferenceId('ab12')).toBe('****');
    expect(maskReferenceId('')).toBe('');
  });

  it('neutralizes spreadsheet formula injection prefixes in CSV exports (CWE-1236)', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(escapeCsvCell('@RISK')).toBe('"\'@RISK"');
    expect(escapeCsvCell('-1+1')).toBe('"\'-1+1"');
  });

  it('structurally isolates private drafts and citizen correction drafts from public views & exports', () => {
    const privateItem = sanitizePrivateDraft({
      caseLabel: 'My land',
      maskedReference: 'MUT-2026-9999',
      notes: 'Secret Aadhaar 1111 2222 3333',
    }).draft;
    const correctionItem = sanitizeCorrectionDraft({
      id: 'c1',
      sourceId: 'mh-eferfar',
      issueType: 'broken_or_moved_url',
      description: 'Reach me at test@example.com',
      suggestedOfficialUrl: 'http://evil.example.com/',
    }).report;

    expect(privateItem.isPublicView).toBe(false);
    expect(privateItem.submittedToGovernment).toBe(false);
    expect(correctionItem.isPublicView).toBe(false);
    expect(correctionItem.submittedToServer).toBe(false);
    expect(correctionItem.suggestedOfficialUrl).toBeNull();
    expect(correctionItem.rejectedUrlWarning).toBe(true);

    expect(projectPublicSourceRecord(privateItem)).toBeNull();
    expect(projectPublicSourceRecord(correctionItem)).toBeNull();

    const mixed = [...OFFICIAL_SOURCES, privateItem, correctionItem];
    const filtered = resolveSourcesForJurisdiction(mixed);
    expect(filtered.sources.length).toBe(OFFICIAL_SOURCES.length);

    const csv = buildSourcesCsv(mixed);
    expect(csv).not.toContain('My land');
    expect(csv).not.toContain('MUT-2026-9999');

    const json = JSON.parse(buildSourcesJson(mixed));
    expect(json.sources.length).toBe(OFFICIAL_SOURCES.length);
  });

  it('builds redacted plain-text summary and correction draft text', () => {
    const flow = buildGuidedWorkflow({
      stateCode: 'MH',
      pathway: 'inheritance_undisputed',
      landCategory: 'agricultural_rural',
      disputeStatus: 'none_uncontested',
      docReadiness: 'ready_core',
      currentStatusId: 'not_started',
    });
    const summary = buildPlainTextSummary(flow, ['doc-latest-ror'], {
      caseLabel: 'Plot note',
      maskedReference: 'MH123456',
      notes: 'Email citizen@example.com',
    });
    expect(summary).toContain('Maharashtra (MH)');
    expect(summary).toContain('****3456');
    expect(summary).not.toContain('citizen@example.com');
    expect(summary).toContain('[REDACTED_EMAIL]');

    const reportText = buildCorrectionReportText({
      sourceId: 'kl-erekha',
      issueType: 'broken_or_moved_url',
      suggestedOfficialUrl: 'http://insecure.gov.in/',
      description: 'My phone is 9876543210',
    });
    expect(reportText).not.toContain('9876543210');
    expect(reportText).toContain('Non-HTTPS or non-allowlisted URL was omitted');
  });
});

describe('consent-gated browser storage adapter', () => {
  it('never writes to storage unless consentToStoreLocally is true and deletes key on opt-out', () => {
    const storage = createMemoryStorage();
    const res = saveLocalWorkspaceState(
      { consentToStoreLocally: false, privateDraft: { notes: 'should not save' } },
      storage
    );
    expect(res.cleared).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveLocalWorkspaceState(
      {
        consentToStoreLocally: true,
        workflowInput: { stateCode: 'BR', pathway: 'registered_transfer' },
        checkedDocIds: ['doc-latest-ror'],
        privateDraft: { caseLabel: 'Plot', notes: 'PAN ABCDE1234F' },
        correctionDrafts: [],
      },
      storage
    );
    expect(saved.saved).toBe(true);
    expect(saved.wasRedacted).toBe(true);

    const loaded = loadLocalWorkspaceState(storage);
    expect(loaded.state.consentToStoreLocally).toBe(true);
    expect(loaded.state.workflowInput.stateCode).toBe('BR');
    expect(loaded.state.privateDraft.notes).not.toContain('ABCDE1234F');

    clearLocalWorkspaceState(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers gracefully from corrupted JSON, outdated schemaVersion, and quota errors', () => {
    const corrupt = createMemoryStorage({ initial: { [STORAGE_KEY]: '{not-json' } });
    const recoveredCorrupt = loadLocalWorkspaceState(corrupt);
    expect(recoveredCorrupt.recoveredFromCorruption).toBe(true);
    expect(corrupt.getItem(STORAGE_KEY)).toBeNull();

    const oldSchema = createMemoryStorage({
      initial: {
        [STORAGE_KEY]: JSON.stringify({
          schemaVersion: '0.1.0',
          consentToStoreLocally: true,
        }),
      },
    });
    const recoveredOld = loadLocalWorkspaceState(oldSchema);
    expect(recoveredOld.recoveredFromCorruption).toBe(true);
    expect(oldSchema.getItem(STORAGE_KEY)).toBeNull();

    const quotaStorage = createMemoryStorage({ throwOnSet: true });
    const saveFail = saveLocalWorkspaceState(
      { schemaVersion: SCHEMA_VERSION, consentToStoreLocally: true, privateDraft: {} },
      quotaStorage
    );
    expect(saveFail.saved).toBe(false);
    expect(saveFail.error).toContain('Could not save');
  });
});
