// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  isValidIsoDate,
  validateGuideInput,
} from './schema.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  containsSensitiveData,
  escapeCsvCell,
  maskReferenceCode,
  redactSensitiveText,
  validateOfficialUrl,
} from './privacy.js';
import {
  EVIDENCE_CHECKLIST,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './sources.js';
import {
  buildCorrectionDraft,
  buildPrintableSummaryText,
  buildPublicSourcesCsv,
  buildSafeExportPacket,
  estimateReportingWindows,
  evaluateSourceFreshness,
  resolveEmergencyCropLossWorkflow,
} from './workflowEngine.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';

const REF_DATE = '2026-12-30';

describe('Issue #8097 schema & validation', () => {
  it('validates real calendar ISO dates and rejects invalid or reversed dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);

    const reversed = validateGuideInput({
      stateCode: 'MH',
      perilId: 'post_harvest_loss',
      eventDate: '2026-12-10',
      harvestDate: '2026-12-12',
    });
    expect(reversed.valid).toBe(false);
    expect(reversed.errors.harvestDate).toBeTruthy();
    expect(reversed.input.harvestDate).toBe('');
  });

  it('falls back safely when invalid enum values are provided', () => {
    const out = validateGuideInput({
      stateCode: 'XX',
      perilId: 'made_up',
      enrolmentStatusId: 'invalid',
    });
    expect(out.input.stateCode).toBe('MH');
    expect(out.input.perilId).toBe('localized_calamity');
    expect(out.input.enrolmentStatusId).toBe('unsure');
  });
});

describe('Issue #8097 official catalog & freshness invariants', () => {
  it('ensures every non-null catalog sourceUrl is HTTPS on ALLOWED_OFFICIAL_HOSTS', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThan(25);
    const allowSet = new Set(ALLOWED_OFFICIAL_HOSTS);
    for (const src of OFFICIAL_SOURCES) {
      if (src.sourceUrl === null) {
        expect(src.catalogStatus).toBe('unavailable');
        continue;
      }
      const check = validateOfficialUrl(src.sourceUrl);
      expect(check.valid, `${src.id}: ${src.sourceUrl}`).toBe(true);
      expect(allowSet.has(check.host)).toBe(true);
    }
  });

  it('flags aging, outdated, conflicting, unavailable, and future-dated sources honestly', () => {
    const aging = evaluateSourceFreshness(
      {
        id: 't-aging',
        category: 'state_portal',
        sourceUrl: 'https://pmfby.gov.in/',
        lastVerifiedDate: '2026-10-15',
        catalogStatus: 'verified',
      },
      REF_DATE,
    );
    expect(aging.status).toBe('aging');

    const outdated = evaluateSourceFreshness(
      {
        id: 't-outdated',
        category: 'state_portal',
        sourceUrl: 'https://pmfby.gov.in/',
        lastVerifiedDate: '2026-06-01',
        catalogStatus: 'verified',
      },
      REF_DATE,
    );
    expect(outdated.status).toBe('outdated');

    const future = evaluateSourceFreshness(
      {
        id: 't-future',
        category: 'state_portal',
        sourceUrl: 'https://pmfby.gov.in/',
        lastVerifiedDate: '2027-02-01',
        catalogStatus: 'verified',
      },
      REF_DATE,
    );
    expect(future.status).toBe('conflicting');

    const unavailable = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'mp-relief-unavailable'),
      REF_DATE,
    );
    expect(unavailable.status).toBe('unavailable');
  });

  it('keeps state-specific variation explicit including Bihar, West Bengal, MP, and OTHER fallback', () => {
    const resolved = resolveEmergencyCropLossWorkflow({ stateCode: 'OTHER' }, REF_DATE);
    expect(resolved.stateProfile.code).toBe('OTHER');
    expect(resolved.stateProfile.stateVariationNote).toContain('NOT indexed');
    expect(resolved.stateMatrix.length).toBeGreaterThanOrEqual(15);

    expect(STATE_PROFILES.BR.reliefSchemeName).toContain('BSRSY');
    expect(STATE_PROFILES.WB.verificationStatus).toBe('conflicting');
    expect(STATE_PROFILES.MP.verificationStatus).toBe('unavailable');
    expect(STATE_PROFILES.RJ.verificationStatus).toBe('conflicting');
  });
});

describe('Issue #8097 privacy, URL safety & CWE-1236 export neutralization', () => {
  it('blocks http, javascript, data, IP literals, credentials, shorteners, and unknown hosts', () => {
    expect(validateOfficialUrl('http://pmfby.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('data:text/html,<script>alert(1)</script>').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@pmfby.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://127.0.0.1/').valid).toBe(false);
    expect(validateOfficialUrl('https://bit.ly/fake').valid).toBe(false);
    expect(validateOfficialUrl('https://evil.example.com/pmfby').valid).toBe(false);
    expect(validateOfficialUrl('https://pmfby.gov.in/guidelines').valid).toBe(true);
  });

  it('redacts PII, credentials, bank/IFSC/KCC, GPS, and labeled names from text', () => {
    const raw =
      'Farmer: Ramesh Kumar Aadhaar 1234 5678 9012 phone 9876543210 PAN ABCDE1234F email ramesh@example.com UPI ramesh@oksbi IFSC SBIN0001234 KCC: 123456789012 otp=445566 coords 19.0760, 72.8777';
    const result = redactSensitiveText(raw);
    expect(result.redactions.length).toBeGreaterThan(3);
    expect(result.sanitized).not.toContain('Ramesh Kumar');
    expect(result.sanitized).not.toContain('1234 5678 9012');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('ramesh@example.com');
    expect(result.sanitized).not.toContain('ramesh@oksbi');
    expect(result.sanitized).not.toContain('SBIN0001234');
    expect(result.sanitized).not.toContain('445566');
    expect(result.sanitized).not.toContain('19.0760');
    expect(containsSensitiveData(raw)).toBe(true);
  });

  it('masks docket references and neutralizes CSV formula injection (CWE-1236)', () => {
    expect(maskReferenceCode('KRPH-2026-987654')).toBe('****7654');
    expect(maskReferenceCode('')).toBe('');

    expect(escapeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    expect(escapeCsvCell('  +1+2')).toBe('"\'+1+2"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell('-danger')).toBe('"\'-danger"');

    const csv = buildPublicSourcesCsv(REF_DATE);
    expect(csv).toContain('"last_verified_date"');
    expect(csv).toContain('https://pmfby.gov.in/');
  });

  it('builds redacted correction drafts and rejects unofficial suggested URLs', () => {
    const draft = buildCorrectionDraft({
      sourceId: 'pmfby-guidelines',
      category: 'outdated_deadline_or_norm',
      observedDate: REF_DATE,
      suggestedUrl: 'https://unofficial.example.org/claim?token=secret',
      description: 'Updated circular; contact 9876543210 for details',
    });
    expect(draft.isPublicView).toBe(false);
    expect(draft.suggestedOfficialUrl).toBeNull();
    expect(draft.urlValidation).toContain('rejected:');
    expect(draft.redactedDescription).not.toContain('9876543210');

    const validDraft = buildCorrectionDraft({
      sourceId: 'pmfby-guidelines',
      suggestedUrl: 'https://pmfby.gov.in/guidelines?utm_source=x#top',
      description: 'Checked official index page.',
    });
    expect(validDraft.urlValidation).toBe('accepted');
    expect(validDraft.suggestedOfficialUrl).toBe('https://pmfby.gov.in/guidelines');
  });
});

describe('Issue #8097 reporting windows, safety checklist & exports', () => {
  it('computes 72-hour and 14-day reference windows without promising acceptance', () => {
    const within = estimateReportingWindows(
      {
        perilId: 'localized_calamity',
        cropStageId: 'standing',
        enrolmentStatusId: 'insured_loanee',
        eventDate: '2026-12-28',
        harvestDate: '',
      },
      REF_DATE,
    );
    expect(within.pmfbyWindowState).toBe('within_reference_window');
    expect(within.pmfbyRefDate).toBe('2026-12-31');

    const past = estimateReportingWindows(
      {
        perilId: 'post_harvest_loss',
        cropStageId: 'cut_drying',
        enrolmentStatusId: 'insured_non_loanee',
        eventDate: '2026-12-20',
        harvestDate: '2026-12-01',
      },
      REF_DATE,
    );
    expect(past.pmfbyWindowState).toBe('past_reference_window');
    expect(past.postHarvestCheck.state).toBe('exceeds_14_day_reference');
    expect(past.nonPromiseReminder).toContain('No eligibility or compensation outcome is guaranteed');
  });

  it('includes a safe alternative for every evidence checklist item and never encourages unsafe visits', () => {
    expect(EVIDENCE_CHECKLIST.length).toBeGreaterThanOrEqual(10);
    for (const item of EVIDENCE_CHECKLIST) {
      expect(item.safetyNote.length).toBeGreaterThan(10);
      expect(item.safeAlternative.length).toBeGreaterThan(10);
    }
  });

  it('creates privacy-minimized JSON packets and printable summaries with disclaimers', () => {
    const resolved = resolveEmergencyCropLossWorkflow({ stateCode: 'MH' }, REF_DATE);
    const packet = buildSafeExportPacket(resolved, ['safe-112-check'], 'KRPH998877');
    expect(packet.isPublicView).toBe(false);
    expect(packet.officialConfirmation).toBe(false);
    expect(packet.noEligibilityGuarantee).toBe(true);
    expect(packet.selectionSummary.maskedReferenceHint).toBe('****8877');

    const text = buildPrintableSummaryText(resolved, ['safe-112-check'], 'KRPH998877');
    expect(text).toContain('No eligibility or compensation outcome is guaranteed');
    expect(text).toContain('****8877');
    expect(text).toContain('[x]');
  });
});

describe('Issue #8097 memory-only default & opt-in local storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('defaults to memory-only and refuses to persist without explicit consent', () => {
    const initial = loadPersistedState();
    expect(initial.state.consentToStoreLocally).toBe(false);

    savePersistedState({
      consentToStoreLocally: false,
      guideInput: { stateCode: 'UP' },
      checkedEvidenceIds: ['safe-112-check'],
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('persists only allowlisted fields when opted in and clears cleanly', () => {
    savePersistedState({
      consentToStoreLocally: true,
      guideInput: { stateCode: 'BR', perilId: 'flood_widespread' },
      checkedEvidenceIds: ['safe-112-check', 'fake-id-dropped'],
      extraSecret: 'SHOULD_NOT_SAVE',
    });

    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(raw.extraSecret).toBeUndefined();
    expect(raw.guideInput.stateCode).toBe('BR');
    expect(raw.checkedEvidenceIds).toEqual(['safe-112-check']);

    const loaded = loadPersistedState();
    expect(loaded.state.consentToStoreLocally).toBe(true);
    expect(loaded.state.guideInput.stateCode).toBe('BR');

    clearPersistedState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers cleanly from corrupted JSON or schema mismatch', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt');
    const badJson = loadPersistedState();
    expect(badJson.state.consentToStoreLocally).toBe(false);
    expect(badJson.notice).toContain('Corrupted');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 999 }));
    const mismatch = loadPersistedState();
    expect(mismatch.state.consentToStoreLocally).toBe(false);
    expect(mismatch.notice).toContain('did not match');
  });
});
