import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_PROFILES,
  SOURCE_CATALOG,
} from './catalog.js';
import {
  buildIssueReportTemplate,
  buildPacketText,
  buildPublicSafePreview,
  buildStageExplanation,
  calculatePecuniaryForum,
  checkLimitationWindow,
  computeChecklistProgress,
  evaluateSourceFreshness,
  filterChecklistGroups,
  resolveJurisdictionRouting,
  validateWorkflowInputs,
} from './engine.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  safeShareableOfficialUrl,
  sanitizePublicRecord,
} from './privacy.js';

describe('evaluateSourceFreshness', () => {
  it('evaluates active, stale, expired, unverified, unavailable, and superseded sources accurately', () => {
    const active = evaluateSourceFreshness(
      {
        url: 'https://e-jagriti.gov.in/',
        lastVerified: '2026-12-20',
        freshnessStatus: 'active',
      },
      '2026-12-29',
    );
    expect(active.status).toBe('active');
    expect(active.safeUrl).toBe('https://e-jagriti.gov.in/');

    const stale = evaluateSourceFreshness(
      {
        url: 'https://e-jagriti.gov.in/',
        lastVerified: '2026-06-01',
        freshnessStatus: 'active',
      },
      '2026-12-29',
    );
    expect(stale.status).toBe('stale');

    const expired = evaluateSourceFreshness(
      {
        url: 'https://e-jagriti.gov.in/',
        lastVerified: '2025-11-01',
        freshnessStatus: 'active',
      },
      '2026-12-29',
    );
    expect(expired.status).toBe('expired');

    const missingDate = evaluateSourceFreshness(
      { url: 'https://e-jagriti.gov.in/', lastVerified: null, freshnessStatus: 'active' },
      '2026-12-29',
    );
    expect(missingDate.status).toBe('unverified');

    const badHost = evaluateSourceFreshness(
      { url: 'https://evil.example.com/', lastVerified: '2026-12-29', freshnessStatus: 'active' },
      '2026-12-29',
    );
    expect(badHost.status).toBe('unavailable');
    expect(badHost.safeUrl).toBeNull();

    const legacy = SOURCE_CATALOG.find((s) => s.id === 'edaakhil-legacy');
    const legacyEval = evaluateSourceFreshness(legacy, DEFAULT_REFERENCE_DATE);
    expect(legacyEval.status).toBe('superseded');
    expect(legacyEval.safeReplacementUrl).toBe('https://e-jagriti.gov.in/');

    expect(evaluateSourceFreshness(null).status).toBe('unavailable');
  });
});

describe('calculatePecuniaryForum', () => {
  it('routes consideration bands under 2021 G.S.R. 912(E) and flags Rule 7 heading conflicts', () => {
    const nilFee = calculatePecuniaryForum('450000', 'original');
    expect(nilFee.forumTier).toBe('District');
    expect(nilFee.feeInr).toBe(0);
    expect(nilFee.hasRuleConflict).toBe(false);

    const districtTop = calculatePecuniaryForum('5000000', 'original');
    expect(districtTop.forumTier).toBe('District');
    expect(districtTop.feeInr).toBe(1000);
    expect(districtTop.hasRuleConflict).toBe(false);

    const stateConflict = calculatePecuniaryForum('7500000', 'original');
    expect(stateConflict.forumTier).toBe('State');
    expect(stateConflict.feeInr).toBe(2000);
    expect(stateConflict.hasRuleConflict).toBe(true);
    expect(stateConflict.conflictNote).toContain('2020 CDRC Rules');

    const stateUpper = calculatePecuniaryForum('20000000', 'original');
    expect(stateUpper.forumTier).toBe('State');
    expect(stateUpper.feeInr).toBe(2500);
    expect(stateUpper.hasRuleConflict).toBe(false);

    const nationalConflict = calculatePecuniaryForum('30000000', 'original');
    expect(nationalConflict.forumTier).toBe('National');
    expect(nationalConflict.feeInr).toBe(3000);
    expect(nationalConflict.hasRuleConflict).toBe(true);

    const nationalHigh = calculatePecuniaryForum('120000000', 'original');
    expect(nationalHigh.forumTier).toBe('National');
    expect(nationalHigh.feeInr).toBe(7500);
    expect(nationalHigh.hasRuleConflict).toBe(false);
  });

  it('handles commas, empty, negative, non-numeric, appeal, and execution pathways', () => {
    expect(calculatePecuniaryForum('75,00,000', 'original').forumTier).toBe('State');
    expect(calculatePecuniaryForum('', 'original').status).toBe('incomplete');
    expect(calculatePecuniaryForum('-10', 'original').status).toBe('invalid');
    expect(calculatePecuniaryForum('abc', 'original').status).toBe('invalid');
    expect(calculatePecuniaryForum('', 'appeal-district-to-state').forum).toContain('State Commission');
    expect(calculatePecuniaryForum('', 'appeal-state-to-national').forum).toContain('NCDRC');
    expect(calculatePecuniaryForum('', 'appeal-national-to-sc').forum).toContain('Supreme Court');
    expect(calculatePecuniaryForum('', 'execution').status).toBe('same-tier');
  });
});

describe('checkLimitationWindow', () => {
  it('computes Section 69, 41, 51, 62, review, and leap-year windows', () => {
    expect(
      checkLimitationWindow({
        filingType: 'original',
        causeOfActionDate: '2025-12-01',
        referenceDate: '2026-12-29',
      }).status,
    ).toBe('within-window');

    expect(
      checkLimitationWindow({
        filingType: 'original',
        causeOfActionDate: '2025-01-05',
        referenceDate: '2026-12-29',
      }).status,
    ).toBe('urgent');

    expect(
      checkLimitationWindow({
        filingType: 'original',
        causeOfActionDate: '2024-01-01',
        referenceDate: '2026-12-29',
      }).status,
    ).toBe('overdue');

    const leap = checkLimitationWindow({
      filingType: 'original',
      causeOfActionDate: '2024-02-29',
      referenceDate: '2025-01-01',
    });
    expect(leap.deadlineDate).toBe('2026-02-28');

    expect(
      checkLimitationWindow({
        filingType: 'appeal-district-to-state',
        orderDate: '2026-12-01',
        referenceDate: '2026-12-29',
      }).deadlineDate,
    ).toBe('2027-01-15');

    expect(
      checkLimitationWindow({
        filingType: 'appeal-state-to-national',
        orderDate: '2026-12-01',
        referenceDate: '2026-12-29',
      }).deadlineDate,
    ).toBe('2026-12-31');

    expect(
      checkLimitationWindow({
        filingType: 'original',
        causeOfActionDate: '2027-01-05',
        referenceDate: '2026-12-29',
      }).status,
    ).toBe('future-date');

    expect(
      checkLimitationWindow({
        filingType: 'original',
        causeOfActionDate: '2026-02-30',
        referenceDate: '2026-12-29',
      }).status,
    ).toBe('invalid');
  });
});

describe('jurisdiction variations and validation', () => {
  it('represents multiple tiers and does not invent rules for unknown states', () => {
    expect(JURISDICTION_PROFILES.length).toBeGreaterThanOrEqual(7);

    const mh = resolveJurisdictionRouting({
      profileId: 'mh-state',
      considerationPaidRaw: '7500000',
    });
    expect(mh.alerts.some((a) => a.title.includes('Conflicting rule headings'))).toBe(true);
    expect(mh.relevantSources.some((s) => s.id === 'mh-mahafood')).toBe(true);

    const fallback = resolveJurisdictionRouting({
      profileId: 'other-unconfirmed',
      disputeCategoryId: 'commercial-or-employment',
      localBodyContext: 'Call 9876543210',
    });
    expect(fallback.profile.profileFreshness).toBe('incomplete');
    expect(fallback.alerts.some((a) => a.title.includes('exclusion'))).toBe(true);
    expect(fallback.alerts.some((a) => a.title.includes('Sensitive pattern'))).toBe(true);
    expect(fallback.safeLocalBodyContext).not.toContain('9876543210');
  });

  it('validates fields and warns on missing appeal dates and sensitive text', () => {
    const invalid = validateWorkflowInputs({
      profileId: 'missing',
      filingType: 'original',
      considerationPaid: '-200',
      causeOfActionDate: '2025-13-99',
    });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.profileId).toBeTruthy();
    expect(invalid.errors.considerationPaid).toBeTruthy();
    expect(invalid.errors.causeOfActionDate).toBeTruthy();

    const warned = validateWorkflowInputs({
      profileId: 'dl-nct',
      filingType: 'appeal-district-to-state',
      orderDate: '',
      factualSummary: 'OTP: 654321 mail test@example.com',
    });
    expect(warned.isValid).toBe(true);
    expect(warned.warnings.orderDate).toBeTruthy();
    expect(warned.warnings.privacy).toBeTruthy();
  });
});

describe('privacy safeguards and URL allowlist', () => {
  it('detects and redacts sensitive identifiers without redacting ordinary prose', () => {
    const sensitive =
      'OTP: 123456 email a@b.co upi foo@oksbi PAN ABCDE1234F IFSC SBIN0001234 Aadhaar 2345 6789 0123 phone 9876543210 CC/123/2026 Complainant: Asha Rao';
    const check = detectSensitiveData(sensitive);
    expect(check.hasSensitiveData).toBe(true);

    const redacted = redactSensitiveText(sensitive);
    expect(redacted).not.toContain('123456');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('foo@oksbi');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('CC/123/2026');
    expect(redacted).not.toContain('Asha Rao');

    const benign = 'Verify fa the wording and keep cc receipts cleanly.';
    expect(redactSensitiveText(benign)).toBe(benign);
  });

  it('enforces strict HTTPS official-host allowlist and strips tracking params', () => {
    expect(safeOfficialHttpsUrl('https://e-jagriti.gov.in/')).toBe('https://e-jagriti.gov.in/');
    expect(safeOfficialHttpsUrl('http://e-jagriti.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@e-jagriti.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://fake-ejagriti.example.com/')).toBeNull();
    expect(safeShareableOfficialUrl('https://e-jagriti.gov.in/?utm_source=x&lang=en#frag')).toBe(
      'https://e-jagriti.gov.in/?lang=en',
    );
  });

  it('strips forbidden keys from public-safe preview and packets', () => {
    const routing = resolveJurisdictionRouting({ profileId: 'mh-state' });
    const state = {
      shortLabel: 'My Fridge Claim',
      caseReference: 'CC/999/2026',
      factualSummary: 'Phone 9876543210 OTP: 112233',
      localBodyContext: 'Pune district',
    };

    const sanitized = sanitizePublicRecord({
      jurisdictionLabel: 'Maharashtra',
      complainantName: 'Secret',
      caseReference: 'CC/999/2026',
      privateNotes: 'Hidden',
    });
    expect(sanitized.jurisdictionLabel).toBe('Maharashtra');
    expect(sanitized.complainantName).toBeUndefined();
    expect(sanitized.caseReference).toBeUndefined();
    expect(sanitized.privateNotes).toBeUndefined();

    const preview = buildPublicSafePreview({ state, routing, checkedMap: { 'jr-1': true } });
    expect(preview.complainantName).toBeUndefined();
    expect(preview.caseReference).toBeUndefined();
    expect(preview.privateNotes).toBeUndefined();
    expect(preview.evidenceNotes).toBeUndefined();

    const publicText = buildPacketText({ state, routing, checkedMap: { 'jr-1': true }, mode: 'public' });
    expect(publicText).not.toContain('My Fridge Claim');
    expect(publicText).not.toContain('CC/999/2026');
    expect(publicText).not.toContain('9876543210');

    const sessionText = buildPacketText({ state, routing, checkedMap: { 'jr-1': true }, mode: 'session' });
    expect(sessionText).not.toContain('9876543210');
    expect(sessionText).not.toContain('112233');
    expect(sessionText).toContain('e-Jagriti');

    const report = buildIssueReportTemplate({
      sourceId: 'edaakhil-legacy',
      routing,
      reportNote: 'Old link; call 9876543210',
    });
    expect(report).not.toContain('9876543210');
    expect(report).toContain('[REDACTED-PHONE]');
  });
});

describe('checklist and status helpers', () => {
  it('filters checklist, computes progress, and falls back safely for unknown status codes', () => {
    expect(filterChecklistGroups('nonexistent-xyz-token', 'all', {})).toEqual([]);
    const progress = computeChecklistProgress({ 'jr-1': true });
    expect(progress.completed).toBe(1);
    expect(progress.total).toBeGreaterThan(10);
    expect(buildStageExplanation('unknown-code').code).toBe('portal-mismatch');
  });
});
