import { describe, expect, it } from 'vitest';
import {
  buildCorrectionPlan,
  classifySourceFreshness,
  detectSensitiveData,
  getSourcesForMunicipality,
  loadSavedState,
  matchMunicipalTerminology,
  redactSensitiveText,
  safeHttpsUrl,
  saveState,
  validateNavigatorInput,
} from './engine.js';

describe('municipal terminology matching', () => {
  it('maps differing city terms to the right municipal authorities', () => {
    const cases = [
      ['UPIC', 'mcd'],
      ['SAS Application Number', 'bbmp'],
      ['e-Khata', 'bbmp'],
      ['SAC', 'bmc'],
      ['PTIN', 'ghmc'],
      ['Peth', 'pmc'],
      ['Zone-Ward-Bill', 'gcc'],
      ['Assessee Number', 'kmc'],
      ['Tenement No', 'amc'],
      ['Holding Number', 'other'],
    ];

    for (const [term, expectedId] of cases) {
      const result = matchMunicipalTerminology(term);
      expect(result.unrecognized, term).toBe(false);
      expect(
        result.matchedMunicipalities.some((m) => m.id === expectedId),
        `${term} -> ${expectedId}`,
      ).toBe(true);
    }
  });

  it('handles unrecognized terminology safely without inventing a city', () => {
    const result = matchMunicipalTerminology('ZZZ_UNKNOWN_LOCAL_CODE');
    expect(result.unrecognized).toBe(true);
    expect(result.matchedMunicipalities).toHaveLength(0);
    expect(result.matchedTerms).toHaveLength(0);
  });
});

describe('source freshness and URL safety', () => {
  it('allows only HTTPS URLs and rejects javascript:, http:, and embedded credentials', () => {
    expect(safeHttpsUrl('https://mcdonline.nic.in/')).toBe('https://mcdonline.nic.in/');
    expect(safeHttpsUrl('http://mcdonline.nic.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('https://user:pass@mcdonline.nic.in/')).toBe('');
    expect(safeHttpsUrl('')).toBe('');
  });

  it('classifies verified, stale, unavailable, conflicting, and unverified sources accurately', () => {
    expect(
      classifySourceFreshness({ url: 'https://mcdonline.nic.in/', dataStatus: 'verified', lastVerifiedDate: '2026-12-30' }, '2026-12-30').status,
    ).toBe('verified');
    expect(
      classifySourceFreshness({ url: 'https://propertytax.punecorporation.org/', dataStatus: 'verified', lastVerifiedDate: '2026-03-15' }, '2026-12-30').status,
    ).toBe('stale');
    expect(
      classifySourceFreshness({ url: '', dataStatus: 'unavailable', lastVerifiedDate: null }, '2026-12-30').status,
    ).toBe('unavailable');
    expect(
      classifySourceFreshness({ url: 'https://mohua.gov.in/', dataStatus: 'conflicting', lastVerifiedDate: '2026-11-15' }, '2026-12-30').status,
    ).toBe('conflicting');
    expect(
      classifySourceFreshness({ url: 'https://mohua.gov.in/', dataStatus: 'unverified', lastVerifiedDate: null }, '2026-12-30').status,
    ).toBe('unverified');
  });

  it('surfaces stale PMC status and unavailable link warnings for unlisted municipalities', () => {
    const pmcSources = getSourcesForMunicipality('pmc', false, '2026-12-30');
    expect(pmcSources.some((s) => s.id === 'src-pmc' && s.freshness.status === 'stale')).toBe(true);

    const otherSources = getSourcesForMunicipality('other', false, '2026-12-30');
    expect(otherSources.some((s) => s.freshness.status === 'unavailable' && s.safeUrl === '')).toBe(true);
  });
});

describe('validation and privacy redaction', () => {
  it('flags missing required fields and invalid future dates', () => {
    const res = validateNavigatorInput({ municipalityId: '', discrepancyId: '', paymentDate: '2099-01-01' });
    expect(res.valid).toBe(false);
    expect(res.errors.municipalityId).toBeTruthy();
    expect(res.errors.discrepancyId).toBeTruthy();
    expect(res.errors.paymentDate).toBeTruthy();
  });

  it('detects and redacts sensitive identifiers before saving or drafting', () => {
    const raw =
      'PID 123456789012, UPI user@okicici, Aadhaar 1234 5678 9012, PAN ABCDE1234F, OTP: 482910, phone 9876543210, email owner@example.org';
    const findings = detectSensitiveData(raw);
    expect(findings.length).toBeGreaterThanOrEqual(5);

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('user@okicici');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('owner@example.org');
  });
});

describe('correction plan generation and storage resilience', () => {
  it('routes debited-without-receipt to both bank/RBI CMS escalation and municipal reconciliation', () => {
    const plan = buildCorrectionPlan({
      municipalityId: 'ghmc',
      discrepancyId: 'payment_debited_no_receipt',
      applicantRole: 'authorised_representative',
      paymentDate: '2026-12-20',
      financialYear: '2026-27',
      note: 'Debited with UTR 123456789012 but no receipt issued.',
    });

    expect(plan.includeBankEscalation).toBe(true);
    expect(plan.sources.some((s) => s.id === 'src-rbi-cms' && s.safeUrl === 'https://cms.rbi.org.in/')).toBe(true);
    expect(plan.checklist.some((d) => d.id === 'doc-auth-letter')).toBe(true);
    expect(plan.checklist.some((d) => d.id === 'doc-bank-response')).toBe(true);
    expect(plan.draftText).toContain('PTIN');
    expect(plan.draftText).not.toContain('123456789012');
    expect(plan.draftText).toContain('No outcome or refund is guaranteed');
  });

  it('keeps owner name spelling correction distinct from title mutation', () => {
    const plan = buildCorrectionPlan({
      municipalityId: 'kmc',
      discrepancyId: 'name_spelling_on_receipt',
      applicantRole: 'owner',
    });

    expect(plan.includeBankEscalation).toBe(false);
    expect(plan.discrepancy.separateWarning.toLowerCase()).toContain('mutation');
    expect(plan.checklist.some((d) => d.id === 'doc-auth-letter')).toBe(false);
    expect(plan.draftText).toContain('Assessee Number');
  });

  it('handles unavailable or corrupted storage safely', () => {
    const brokenGet = {
      getItem: () => '{bad json',
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(loadSavedState(brokenGet).ok).toBe(false);
    expect(saveState({ municipalityId: 'mcd' }, brokenGet).ok).toBe(false);
    expect(loadSavedState(null).ok).toBe(false);
    expect(saveState({ municipalityId: 'mcd' }, null).ok).toBe(false);
  });
});
