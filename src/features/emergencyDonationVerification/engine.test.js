import { describe, it, expect } from 'vitest';
import {
  analyzeUrlForLookalikes,
  assessForwardRisk,
  buildPrintableVerificationSheet,
  comparePaymentDetails,
  evaluateFreshness,
  extractFilterOptions,
  matchesFilters,
} from './engine.js';
import {
  COMPARISON_BASELINES,
  FORWARDED_RED_FLAGS,
  PORTAL_REFERENCE_DATE,
  RELIEF_FUND_CHANNELS,
} from './catalog.js';

describe('evaluateFreshness', () => {
  it('marks recent checks current and older checks stale', () => {
    const fresh = evaluateFreshness('2026-12-27', {
      referenceDate: PORTAL_REFERENCE_DATE,
      staleAfterDays: 30,
    });
    expect(fresh.status).toBe('current');
    expect(fresh.isStale).toBe(false);
    expect(fresh.ageDays).toBe(3);

    const stale = evaluateFreshness('2026-04-10', {
      referenceDate: PORTAL_REFERENCE_DATE,
      staleAfterDays: 30,
    });
    expect(stale.status).toBe('stale');
    expect(stale.isStale).toBe(true);
    expect(stale.ageDays).toBeGreaterThan(200);
  });

  it('handles missing or invalid dates safely', () => {
    const missing = evaluateFreshness('', { referenceDate: PORTAL_REFERENCE_DATE });
    expect(missing.status).toBe('unknown');
    expect(missing.isStale).toBe(true);
  });

  it('flags future dates instead of claiming freshness', () => {
    const future = evaluateFreshness('2027-01-10', { referenceDate: PORTAL_REFERENCE_DATE });
    expect(future.status).toBe('future_date');
  });
});

describe('extractFilterOptions & matchesFilters', () => {
  it('filters by state, status, search text, and demo toggle', () => {
    const options = extractFilterOptions(RELIEF_FUND_CHANNELS);
    expect(options.states).toContain('Kerala');
    expect(options.statuses).toContain('stale');

    const officialOnly = RELIEF_FUND_CHANNELS.filter((r) =>
      matchesFilters(r, { includeDemo: false }),
    );
    expect(officialOnly.every((r) => r.dataKind === 'official_reference')).toBe(true);

    const kerala = RELIEF_FUND_CHANNELS.filter((r) =>
      matchesFilters(r, { state: 'Kerala', search: 'ksdma' }),
    );
    expect(kerala).toHaveLength(1);
    expect(kerala[0].id).toBe('chan-ksdma');
  });
});

describe('analyzeUrlForLookalikes', () => {
  it('recognises listed authoritative domains without claiming live certification', () => {
    const result = analyzeUrlForLookalikes('https://pmnrf.gov.in/en/online-donation');
    expect(result.verdict).toBe('matches_listed_domain');
    expect(result.matchedOfficialDomain).toBe('pmnrf.gov.in');
    expect(result.label.toLowerCase()).not.toContain('legitimate');
  });

  it('detects subdomain spoofing, hyphen spoofing, and brand inclusion', () => {
    expect(analyzeUrlForLookalikes('https://pmnrf.gov.in.evil.example').verdict).toBe(
      'suspicious_lookalike',
    );
    expect(analyzeUrlForLookalikes('https://pmnrf-gov-in.example').verdict).toBe(
      'suspicious_lookalike',
    );
    expect(analyzeUrlForLookalikes('https://donate-ndma-help.example').verdict).toBe(
      'suspicious_lookalike',
    );
  });

  it('detects typosquatting, homoglyph swaps, shorteners, punycode, raw IP, credentials, and unsafe schemes', () => {
    expect(analyzeUrlForLookalikes('https://pmrnf.gov.in').verdict).toBe('suspicious_lookalike');
    expect(analyzeUrlForLookalikes('https://bit.ly/relief-demo').verdict).toBe(
      'suspicious_lookalike',
    );
    expect(analyzeUrlForLookalikes('https://xn--pmrf-8qa.gov.in').verdict).toBe(
      'suspicious_lookalike',
    );
    expect(analyzeUrlForLookalikes('https://198.51.100.12/donate').verdict).toBe(
      'suspicious_lookalike',
    );
    expect(analyzeUrlForLookalikes('https://pmnrf.gov.in@fake.example').verdict).toBe(
      'suspicious_lookalike',
    );
    expect(analyzeUrlForLookalikes('javascript:alert(1)').verdict).toBe('suspicious_lookalike');
  });

  it('warns on insecure HTTP and unlisted domains', () => {
    const httpRes = analyzeUrlForLookalikes('http://ndma.gov.in');
    expect(httpRes.findings.some((f) => f.code === 'INSECURE_HTTP')).toBe(true);

    const unlistedGov = analyzeUrlForLookalikes('https://example-relief.gov.in');
    expect(unlistedGov.verdict).toBe('unverified_domain');
    expect(unlistedGov.findings.some((f) => f.code === 'UNLISTED_GOV_DOMAIN')).toBe(true);
  });
});

describe('comparePaymentDetails', () => {
  const baseline = COMPARISON_BASELINES[0];

  it('flags changed payment details, older dates, lookalike URLs, and forwarded appeals', () => {
    const result = comparePaymentDetails(baseline, {
      institution: "Prime Minister's Relief Copycat Fund",
      referenceLabel: 'personal-upi@okaxis',
      notificationDate: '2025-01-01',
      sourceUrl: 'https://pmnrf-gov-in.example',
      arrivedViaForward: true,
    });
    expect(result.status).toBe('mismatch_high_risk');
    const codes = result.issues.map((i) => i.code);
    expect(codes).toContain('CHANGED_INSTITUTION');
    expect(codes).toContain('CHANGED_PAYMENT_DETAIL');
    expect(codes).toContain('OLDER_NOTIFICATION');
    expect(codes).toContain('LOOKALIKE_OR_UNSAFE_URL');
    expect(codes).toContain('FORWARDED_REQUEST_WARNING');
    // Must not echo raw UPI handle
    expect(JSON.stringify(result.issues)).not.toContain('personal-upi@okaxis');
  });

  it('never labels a matching offline comparison as certified legitimate', () => {
    const result = comparePaymentDetails(baseline, {
      institution: baseline.institution,
      referenceLabel: baseline.referenceLabel,
      notificationDate: baseline.notificationDate,
      sourceUrl: baseline.sourceUrl,
      arrivedViaForward: false,
    });
    expect(result.status).toBe('verify_directly');
    expect(result.headline.toLowerCase()).not.toMatch(/\blegitimate\b/);
    expect(result.neverCertified).toContain('cannot certify');
  });

  it('flags missing source URL and newer unverified dates', () => {
    const result = comparePaymentDetails(baseline, {
      institution: baseline.institution,
      referenceLabel: baseline.referenceLabel,
      notificationDate: '2027-01-05',
      sourceUrl: '',
      arrivedViaForward: false,
    });
    expect(result.status).toBe('mismatch_high_risk');
    expect(result.issues.map((i) => i.code)).toContain('MISSING_SOURCE_URL');
    expect(result.issues.map((i) => i.code)).toContain('NEWER_UNVERIFIED_NOTIFICATION');
  });
});

describe('assessForwardRisk & buildPrintableVerificationSheet', () => {
  it('escalates risk based on selected red flags', () => {
    expect(assessForwardRisk([], FORWARDED_RED_FLAGS).level).toBe('unverified');
    expect(assessForwardRisk(['shortened-or-lookalike'], FORWARDED_RED_FLAGS).level).toBe('medium');
    expect(assessForwardRisk(['forwarded-chat'], FORWARDED_RED_FLAGS).level).toBe('high');
  });

  it('masks payment labels in printable summary', () => {
    const sheet = buildPrintableVerificationSheet({
      institution: 'Sample Fund',
      receivedUrl: 'https://pmnrf.gov.in',
      notificationDate: '2026-12-27',
      paymentDetailLabel: '4111222233334444',
      notes: 'Redacted test note',
      arrivedViaForward: true,
    });
    expect(sheet).not.toContain('4111222233334444');
    expect(sheet).toContain('[REDACTED_CREDENTIAL_DO_NOT_ENTER]');
    expect(sheet).toContain('https://cybercrime.gov.in');
  });
});
