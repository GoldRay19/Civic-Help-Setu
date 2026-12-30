import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  buildComplaintDraft,
  buildSafeCsvExport,
  buildSafeJsonExport,
  buildSanitizedCorrectionDraft,
  evaluateEntitlementBaseline,
  evaluateSourceFreshness,
  filterSources,
  resolveJurisdictionPlan,
} from './engine.js';
import {
  detectSensitiveData,
  neutralizeCsvCell,
  redactPdsText,
  sanitizeOfficialHttpsUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  validateCorrectionInput,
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

describe('schema and catalog validation (#6914)', () => {
  it('validates real ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('ensures every official source record has required provenance fields and HTTPS URLs', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.valid, `${source.id}: ${check.errors.join(', ')}`).toBe(true);
      if (source.sourceUrl !== null) {
        expect(sanitizeOfficialHttpsUrl(source.sourceUrl)).toMatch(/^https:\/\//);
      }
    }
  });

  it('rejects invalid states, bad dates, and future incident dates in workflow validation', () => {
    const validIds = STATE_PROFILES.map((s) => s.id);
    const bad = validateWorkflowInput(
      {
        homeStateId: 'invalid-state',
        destinationStateId: 'maharashtra',
        portabilityMode: 'inter_state',
        localBodyType: 'urban_ulb',
        scenarioId: 'inter_state_denial',
        incidentDate: '2027-01-05',
        referenceDate: '2026-12-30',
      },
      validIds
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('validates follow-up entries and correction inputs', () => {
    expect(
      validateFollowUpEntry({
        date: '2026-12-29',
        stage: 'fps_raised',
        summary: 'Requested ePoS retry at shop.',
      }).valid
    ).toBe(true);
    expect(
      validateFollowUpEntry({
        date: '2026-02-30',
        stage: 'fps_raised',
        summary: 'ok',
      }).valid
    ).toBe(false);
    expect(
      validateCorrectionInput({
        issueType: 'outdated_link',
        geography: 'UP',
        observedDate: '2026-12-30',
        description: 'short',
      }).valid
    ).toBe(false);
  });
});

describe('freshness evaluation and jurisdiction routing (#6914)', () => {
  it('flags stale sources both by catalog status and dynamically by age', () => {
    const up = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-up');
    const upEval = evaluateSourceFreshness(up, DEFAULT_REFERENCE_DATE);
    expect(upEval.effectiveStatus).toBe('stale');
    expect(upEval.requiresCaution).toBe(true);

    const impds = OFFICIAL_SOURCES.find((s) => s.id === 'src-impds');
    expect(evaluateSourceFreshness(impds, '2026-12-30').effectiveStatus).toBe('verified');
    expect(evaluateSourceFreshness(impds, '2027-03-01').effectiveStatus).toBe('stale');
    expect(evaluateSourceFreshness(impds, '2027-03-01').staleByAge).toBe(true);
  });

  it('surfaces conflicting, incomplete, unavailable, superseded, and out_of_scope statuses', () => {
    const statuses = OFFICIAL_SOURCES.map(
      (src) => evaluateSourceFreshness(src, DEFAULT_REFERENCE_DATE).effectiveStatus
    );
    expect(statuses).toContain('verified');
    expect(statuses).toContain('stale');
    expect(statuses).toContain('conflicting');
    expect(statuses).toContain('incomplete');
    expect(statuses).toContain('unavailable');
    expect(statuses).toContain('superseded');
    expect(statuses).toContain('out_of_scope');
  });

  it('resolves 4-tier authority differences across central, state, district, and local bodies', () => {
    const inter = resolveJurisdictionPlan({
      homeStateId: 'maharashtra',
      destinationStateId: 'uttar-pradesh',
      portabilityMode: 'inter_state',
      localBodyType: 'urban_ulb',
      scenarioId: 'inter_state_denial',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(inter.tierSources).toHaveLength(4);
    expect(inter.tierSources[1].authority).toContain('Maharashtra');
    expect(inter.tierSources[1].authority).toContain('Uttar Pradesh');
    expect(inter.cautionCount).toBeGreaterThan(0);

    const rural = resolveJurisdictionPlan({
      homeStateId: 'bihar',
      destinationStateId: 'bihar',
      portabilityMode: 'local_only',
      localBodyType: 'rural_panchayat',
      scenarioId: 'intra_state_fps_switch',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(rural.tierSources[3].authority).toContain('Panchayat');

    const fallback = resolveJurisdictionPlan({
      homeStateId: 'other_state_ut',
      destinationStateId: 'maharashtra',
      portabilityMode: 'inter_state',
      localBodyType: 'unknown_local_body',
      scenarioId: 'member_ekyc_mismatch',
    });
    expect(fallback.warnings.some((w) => w.includes('generic fallback'))).toBe(true);

    const sameStateInter = resolveJurisdictionPlan({
      homeStateId: 'delhi',
      destinationStateId: 'delhi',
      portabilityMode: 'inter_state',
      localBodyType: 'urban_ulb',
      scenarioId: 'inter_state_denial',
    });
    expect(sameStateInter.warnings.some((w) => w.includes('Intra-state'))).toBe(true);
    expect(sameStateInter.tierSources[3].authority).toContain('Circle Office');
  });

  it('guards NFSA entitlement baseline calculations against unverified card categories and top-ups', () => {
    expect(
      evaluateEntitlementBaseline({ cardCategory: 'aay', seededMembers: 1, receivedKg: '30' })
    ).toMatchObject({ ok: true, expectedCentralKg: 35, shortfallKg: 5, status: 'possible_shortfall' });

    expect(
      evaluateEntitlementBaseline({
        cardCategory: 'phh',
        seededMembers: 4,
        receivedKg: '20',
        includesStateTopUp: true,
      })
    ).toMatchObject({ ok: true, expectedCentralKg: 20, shortfallKg: 0 });

    const nonNfsa = evaluateEntitlementBaseline({
      cardCategory: 'state_non_nfsa',
      seededMembers: 4,
      receivedKg: '10',
    });
    expect(nonNfsa.expectedCentralKg).toBeNull();
    expect(nonNfsa.status).toBe('unverified_category');

    const unknown = evaluateEntitlementBaseline({
      cardCategory: 'unknown_card',
      seededMembers: 2,
      receivedKg: '',
    });
    expect(unknown.expectedCentralKg).toBeNull();

    const invalidPhh = evaluateEntitlementBaseline({
      cardCategory: 'phh',
      seededMembers: 0,
      receivedKg: '5',
    });
    expect(invalidPhh.ok).toBe(false);
  });

  it('filters sources accurately by query, tier, and effective status', () => {
    expect(filterSources({ status: 'stale' }).some((s) => s.id === 'src-state-up')).toBe(true);
    expect(filterSources({ tier: 'local' }).some((s) => s.id === 'src-local-vigilance-notice')).toBe(true);
    expect(filterSources({ query: 'nonexistent-xyz-999' })).toHaveLength(0);
  });
});

describe('privacy, redaction, safe exports, and consent-gated storage (#6914)', () => {
  beforeEach(() => {
    clearAssistantState();
  });

  it('redacts Aadhaar, PAN, phone, email, OTP, ration card, FPS code, ref IDs, IFSC, UPI, bank, house, and names', () => {
    const sample =
      'Name: Ramesh Kumar, Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone +91 9876543210, email user@example.com, OTP: 482910, Ration Card MH-1234567890, FPS code: FPS9876, ref ONORC-2026-8899, IFSC SBIN0001234, upi test@oksbi, account no: 123456789012, Flat: 4B, token=secret123';
    const out = redactPdsText(sample);

    expect(out).not.toContain('Ramesh Kumar');
    expect(out).not.toContain('1234 5678 9012');
    expect(out).not.toContain('ABCDE1234F');
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('user@example.com');
    expect(out).not.toContain('482910');
    expect(out).not.toContain('MH-1234567890');
    expect(out).not.toContain('FPS9876');
    expect(out).not.toContain('ONORC-2026-8899');
    expect(out).not.toContain('SBIN0001234');
    expect(out).not.toContain('test@oksbi');
    expect(out).not.toContain('123456789012');
    expect(out).not.toContain('secret123');
    expect(detectSensitiveData(sample).length).toBeGreaterThanOrEqual(4);
  });

  it('accepts only HTTPS URLs and strips query strings and fragments', () => {
    expect(sanitizeOfficialHttpsUrl('https://nfsa.gov.in/portal?token=abc#sec')).toBe(
      'https://nfsa.gov.in/portal'
    );
    expect(sanitizeOfficialHttpsUrl('http://nfsa.gov.in/')).toBe('');
    expect(sanitizeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeOfficialHttpsUrl('not-a-url')).toBe('');
  });

  it('neutralizes CSV formula injection and redacts draft/export/correction outputs', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1+1')).toBe('"\'+1+1"');
    const csv = buildSafeCsvExport([
      { date: '2026-12-30', stage: 'fps_raised', summary: '=HYPERLINK("https://bad") 9876543210' },
    ]);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).not.toContain('9876543210');

    const json = buildSafeJsonExport([
      { date: '2026-12-30', stage: 'dgro_filed', summary: 'Called with OTP: 654321' },
    ]);
    expect(json).not.toContain('654321');
    expect(json).toContain('[REDACTED_OTP]');

    const plan = resolveJurisdictionPlan();
    const draft = buildComplaintDraft({
      plan,
      incidentDate: '2026-12-28',
      draftNote: 'Denial reported; phone 9876543210 and OTP: 112233.',
    });
    expect(draft).toContain('NOT SUBMITTED TO ANY GOVERNMENT PORTAL');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('112233');

    const corr = buildSanitizedCorrectionDraft({
      issueType: 'outdated_link',
      sourceId: 'src-state-up',
      geography: 'Uttar Pradesh',
      observedDate: '2026-12-30',
      officialUrl: 'http://insecure.gov.in/?id=99',
      description: 'Link failed during check by email abc@example.com for RC: UP99887766.',
    });
    expect(corr.ok).toBe(true);
    expect(corr.urlRejected).toBe(true);
    expect(corr.markdown).not.toContain('insecure.gov.in');
    expect(corr.markdown).not.toContain('abc@example.com');
    expect(corr.markdown).not.toContain('UP99887766');
  });

  it('defaults consent to false, never persists without opt-in, and recovers from corrupt JSON', () => {
    const defaults = loadAssistantState();
    expect(defaults.consentToLocalSave).toBe(false);

    const noConsent = saveAssistantState({ ...defaults, draftNote: 'hello world' });
    expect(noConsent.saved).toBe(false);
    expect(noConsent.reason).toBe('consent_disabled');

    const optedIn = saveAssistantState({
      ...defaults,
      consentToLocalSave: true,
      draftNote: 'Refused at shop; phone 9876543210',
    });
    expect(optedIn.saved).toBe(true);
    const reloaded = loadAssistantState();
    expect(reloaded.draftNote).not.toContain('9876543210');
    expect(reloaded.draftNote).toContain('[REDACTED_PHONE]');

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
      expect(loadAssistantState().consentToLocalSave).toBe(false);
    }

    expect(clearAssistantState()).toBe(true);
  });
});
