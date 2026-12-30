import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  buildDocumentChecklist,
  buildSafeGrievanceDraft,
  buildSanitizedCorrectionDraft,
  evaluateSourceFreshness,
  exportFollowUpsToCsv,
  exportFollowUpsToJson,
  filterAndEvaluateSources,
  resolveJurisdictionPlan,
} from './engine.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  redactPdsText,
  safeHttpsUrl,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  daysBetweenIsoDates,
  isValidIsoDate,
  validateCorrectionDraft,
  validateFollowUpEntry,
  validateSourceRecord,
  validateWorkflowInput,
} from './schema.js';
import {
  STORAGE_KEY,
  clearAssistantState,
  loadAssistantState,
  saveAssistantState,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
    _map: map,
  };
}

describe('schema validation', () => {
  it('validates real Gregorian calendar dates and computes day deltas', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(daysBetweenIsoDates('2026-03-10', '2026-12-30')).toBe(295);
    expect(daysBetweenIsoDates('2026-02-30', '2026-12-30')).toBeNull();
  });

  it('validates every catalog source record has authority, geography, version, and HTTPS URL rules', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.valid, `Source ${source.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects non-HTTPS source URLs and missing issuing authority', () => {
    const bad = validateSourceRecord({
      id: 'bad',
      title: 'Bad source',
      jurisdictionTier: 'state',
      issuingAuthority: '',
      applicableGeography: '',
      ruleVersion: '',
      dataStatus: 'verified',
      dataKind: 'official_reference',
      sourceUrl: 'http://insecure.example.gov.in/',
      lastVerifiedDate: '2026-99-99',
      freshnessWindowDays: 0,
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('rejects same home and destination state in inter-state mode', () => {
    const res = validateWorkflowInput({
      homeStateId: 'maharashtra',
      destinationStateId: 'maharashtra',
      portabilityMode: 'inter_state',
      localBodyType: 'urban_ulb',
      scenarioId: 'biometric_auth_failure',
    });
    expect(res.valid).toBe(false);
    expect(res.fieldErrors.destinationStateId).toBeTruthy();
  });

  it('rejects future follow-up dates and short labels', () => {
    const res = validateFollowUpEntry(
      {
        shortLabel: 'ok',
        stage: 'fps_slip_requested',
        eventDate: '2027-05-01',
      },
      { referenceDate: DEFAULT_REFERENCE_DATE }
    );
    expect(res.valid).toBe(false);
    expect(res.fieldErrors.shortLabel).toBeTruthy();
    expect(res.fieldErrors.eventDate).toBeTruthy();
  });

  it('validates correction reports require HTTPS URL and minimum description length', () => {
    const res = validateCorrectionDraft({
      issueType: 'outdated_link',
      summary: 'short',
      suggestedUrl: 'http://nfsa.gov.in/',
    });
    expect(res.valid).toBe(false);
    expect(res.fieldErrors.summary).toBeTruthy();
    expect(res.fieldErrors.suggestedUrl).toBeTruthy();
  });
});

describe('privacy & safety guardrails', () => {
  it('detects and redacts Aadhaar, OTP, ration card numbers, phone, email, UPI, IFSC, PAN, ref IDs, and house numbers', () => {
    const input =
      'My name is Ramesh Kumar, Aadhaar 5544 3322 1100, OTP: 482910, Ration card MH2026123456, ' +
      'Receipt no RCPT-998877, Phone +91 9876543210, Email test@example.org, PAN ABCDE1234F, ' +
      'IFSC SBIN0001234, UPI user@oksbi, Flat 402B, A/C 123456789012';
    const findings = detectSensitiveData(input);
    expect(findings.length).toBeGreaterThanOrEqual(8);

    const redacted = redactPdsText(input, { max: 800 });
    expect(redacted).not.toContain('5544 3322 1100');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('MH2026123456');
    expect(redacted).not.toContain('RCPT-998877');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('user@oksbi');
    expect(redacted).not.toContain('Flat 402B');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('Ramesh Kumar');
  });

  it('does NOT falsely redact ordinary civic wording like "ration card pending" or "receipt refused"', () => {
    const benign = 'Visited shop; ration card pending verification and receipt refused at counter.';
    expect(redactPdsText(benign)).toBe(benign);
    expect(detectSensitiveData(benign)).toEqual([]);
  });

  it('blocks non-HTTPS, credentialed, and javascript URLs and strips query strings', () => {
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('http://nfsa.gov.in/')).toBe('');
    expect(safeHttpsUrl('https://user:pass@nfsa.gov.in/')).toBe('');
    expect(safeShareableHttpsUrl('https://nfsa.gov.in/portal?card=12345#frag')).toBe(
      'https://nfsa.gov.in/portal'
    );
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('-2')).toBe('"\'-2"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
  });
});

describe('source freshness & edge cases', () => {
  it('flags verified sources as stale once age exceeds freshnessWindowDays', () => {
    const impds = OFFICIAL_SOURCES.find((s) => s.id === 'src-impds');
    const staleEval = evaluateSourceFreshness(impds, '2027-03-01');
    expect(staleEval.effectiveStatus).toBe('stale');
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.requiresManualVerification).toBe(true);
  });

  it('preserves conflicting, unavailable, incomplete, superseded, and stale statuses transparently', () => {
    const statuses = new Set(
      filterAndEvaluateSources({ referenceDate: DEFAULT_REFERENCE_DATE }).map(
        (x) => x.effectiveStatus
      )
    );
    expect(statuses.has('verified')).toBe(true);
    expect(statuses.has('stale')).toBe(true);
    expect(statuses.has('conflicting')).toBe(true);
    expect(statuses.has('incomplete')).toBe(true);
    expect(statuses.has('unavailable')).toBe(true);
    expect(statuses.has('superseded')).toBe(true);
  });

  it('handles missing or future verification dates as incomplete', () => {
    const noDate = evaluateSourceFreshness({
      ...OFFICIAL_SOURCES[0],
      lastVerifiedDate: null,
    });
    expect(noDate.effectiveStatus).toBe('incomplete');

    const futureDate = evaluateSourceFreshness(
      { ...OFFICIAL_SOURCES[0], lastVerifiedDate: '2028-01-01' },
      DEFAULT_REFERENCE_DATE
    );
    expect(futureDate.effectiveStatus).toBe('incomplete');
  });
});

describe('4-tier jurisdiction variations & draft exports', () => {
  it('separates home and destination state responsibilities in inter-state ONORC mode', () => {
    const res = resolveJurisdictionPlan({
      homeStateId: 'uttar_pradesh',
      destinationStateId: 'tamil_nadu',
      portabilityMode: 'inter_state',
      localBodyType: 'urban_ulb',
      scenarioId: 'portability_denied_at_fps',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(res.valid).toBe(true);
    expect(res.plan.tiers.map((t) => t.id)).toEqual([
      'central',
      'state',
      'district',
      'local_body',
    ]);
    expect(res.plan.isInterState).toBe(true);
    expect(res.plan.tiers[1].stateHighlights).toHaveLength(2);
    expect(res.plan.warnings.some((w) => w.title.includes('Inter-state'))).toBe(true);
    // UP portal is intentionally stale — surfaced transparently at point of use!
    expect(
      res.plan.tiers[1].evaluatedSources.some((s) => s.effectiveStatus === 'stale')
    ).toBe(true);
  });

  it('reflects rural Gram Panchayat vs urban ULB local-body variations', () => {
    const rural = resolveJurisdictionPlan({
      homeStateId: 'odisha',
      portabilityMode: 'intra_state',
      localBodyType: 'rural_panchayat',
      scenarioId: 'epos_offline_or_network_down',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    const urban = resolveJurisdictionPlan({
      homeStateId: 'odisha',
      portabilityMode: 'intra_state',
      localBodyType: 'urban_ulb',
      scenarioId: 'epos_offline_or_network_down',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(rural.plan.localBody.firstOffice).toContain('Block');
    expect(urban.plan.localBody.firstOffice).toContain('Ward');
    // Odisha includes the verified DGRO directory at district tier
    expect(rural.plan.tiers[2].evaluatedSources[0].source.id).toBe('src-od-dgro');
  });

  it('uses explicit generic fallback warning for unlisted States/UTs', () => {
    const res = resolveJurisdictionPlan({
      homeStateId: 'other_state_ut',
      portabilityMode: 'non_portable_local',
      localBodyType: 'rural_panchayat',
      scenarioId: 'partial_or_reduced_quota',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(res.valid).toBe(true);
    expect(
      res.plan.warnings.some((w) => w.title.includes('Generic State / UT fallback'))
    ).toBe(true);
    expect(STATE_PROFILES.some((s) => s.id === 'other_state_ut')).toBe(true);
  });

  it('builds document checklist, redacted grievance draft, CSV/JSON exports, and sanitized correction report', () => {
    const { plan } = resolveJurisdictionPlan({
      homeStateId: 'maharashtra',
      destinationStateId: 'karnataka',
      portabilityMode: 'inter_state',
      localBodyType: 'urban_ulb',
      scenarioId: 'biometric_auth_failure',
      incidentDate: '2026-12-28',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });

    const docs = buildDocumentChecklist('biometric_auth_failure');
    expect(docs.required.length).toBeGreaterThanOrEqual(2);

    const draft = buildSafeGrievanceDraft({
      plan,
      userSummary: 'Fingerprint rejected; my phone is 9876543210 and Aadhaar 1122 3344 5566.',
      checkedDocIds: [docs.required[0].id],
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(draft.wasRedacted).toBe(true);
    expect(draft.text).toContain('NOT SUBMITTED TO GOVERNMENT');
    expect(draft.text).not.toContain('9876543210');
    expect(draft.text).not.toContain('1122 3344 5566');

    const csv = exportFollowUpsToCsv([
      {
        id: '1',
        eventDate: '2026-12-29',
        stage: 'fps_slip_requested',
        jurisdictionTier: 'local_body',
        shortLabel: '=HYPERLINK("bad")',
        nextCheckDate: '',
        note: 'Call 9876543210 about OTP 554433',
      },
    ]);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).not.toContain('9876543210');
    expect(csv).not.toContain('554433');

    const json = JSON.parse(
      exportFollowUpsToJson([
        {
          id: '2',
          eventDate: '2026-12-29',
          stage: 'dgro_filed',
          jurisdictionTier: 'district',
          shortLabel: 'DGRO notice',
          note: 'Ration card MH2026998877 blocked',
        },
      ])
    );
    expect(json.entries[0].note).not.toContain('MH2026998877');

    const corr = buildSanitizedCorrectionDraft({
      issueType: 'outdated_link',
      sourceId: 'src-up-fcs',
      geography: 'Uttar Pradesh',
      observedDate: '2026-12-30',
      suggestedUrl: 'https://fcs.up.gov.in/?ref=9876543210',
      summary: 'Old portal link redirected; Aadhaar 1122 3344 5566 should not appear here.',
    });
    expect(corr.valid).toBe(true);
    expect(corr.report.safeUrl).toBe('https://fcs.up.gov.in/');
    expect(corr.report.markdown).not.toContain('1122 3344 5566');
    expect(corr.report.markdown).not.toContain('9876543210');
  });
});

describe('opt-in consent-gated local storage', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: createMemoryStorage() });
    clearAssistantState();
  });

  it('refuses to persist when consentToLocalSave is false and purges prior writes', () => {
    saveAssistantState({ consentToLocalSave: true, draftNote: 'General FPS note' });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    const off = saveAssistantState({ consentToLocalSave: false, draftNote: 'Should not save' });
    expect(off.persisted).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('redacts sensitive values before saving with consent and recovers from corrupt JSON', () => {
    saveAssistantState({
      consentToLocalSave: true,
      draftNote: 'Visited shop with Aadhaar 5544 3322 1100 and OTP 123456',
    });
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('5544 3322 1100');
    expect(raw).not.toContain('123456');

    const loaded = loadAssistantState();
    expect(loaded.consentToLocalSave).toBe(true);
    expect(loaded.draftNote).toContain('[REDACTED_AADHAAR]');

    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const recovered = loadAssistantState();
    expect(recovered.consentToLocalSave).toBe(false);
  });
});
