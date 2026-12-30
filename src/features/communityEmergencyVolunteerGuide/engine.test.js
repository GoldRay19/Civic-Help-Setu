import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_PREP_CHECKLIST,
  GUIDE_META,
  OFFICIAL_SOURCES,
  VOLUNTEER_PROGRAMMES,
} from './catalog.js';
import {
  assessCredentialClaim,
  buildCatalogHealthSummary,
  buildPreparationBrief,
  evaluateFreshness,
  evaluateProgrammeStatus,
  filterProgrammes,
  redactPrepNotes,
  validateOfficialUrl,
} from './engine.js';

const sourceMap = new Map(OFFICIAL_SOURCES.map((source) => [source.id, source]));

describe('communityEmergencyVolunteerGuide engine', () => {
  it('allows only HTTPS URLs on allowlisted official domains', () => {
    expect(validateOfficialUrl('https://aapdamitra.ndma.gov.in/').official).toBe(true);
    expect(validateOfficialUrl('https://citizen.indianredcross.org/').official).toBe(true);
    expect(validateOfficialUrl('http://ndma.gov.in/').official).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@ndma.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://fake-ndma.gov.in.evil.example/').official).toBe(false);
  });

  it('classifies freshness accurately for current, stale, missing, and invalid dates', () => {
    expect(evaluateFreshness('2026-12-30', '2026-12-30', 90).status).toBe('current');
    expect(evaluateFreshness('2026-06-15', '2026-12-30', 90).status).toBe('stale');
    expect(evaluateFreshness(null, '2026-12-30', 90).status).toBe('missing');
    expect(evaluateFreshness('2027-02-01', '2026-12-30', 90).status).toBe('invalid');
    expect(evaluateFreshness('2026-02-31', '2026-12-30', 90).status).toBe('invalid');
  });

  it('never marks expired, unverified, unsupported, or unavailable programmes as approved', () => {
    const expired = VOLUNTEER_PROGRAMMES.find((p) => p.id === 'prog-illustrative-expired');
    const unverified = VOLUNTEER_PROGRAMMES.find((p) => p.id === 'prog-illustrative-unverified');

    const expiredEval = evaluateProgrammeStatus(expired, sourceMap, '2026-12-30');
    expect(expiredEval.displayStatus).toBe('expired');
    expect(expiredEval.isApprovedResponderRoute).toBe(false);
    expect(expiredEval.warnings[0]).toMatch(/2024-03-31/);

    const unverifiedEval = evaluateProgrammeStatus(unverified, sourceMap, '2026-12-30');
    expect(unverifiedEval.displayStatus).toBe('unverified');
    expect(unverifiedEval.isApprovedResponderRoute).toBe(false);

    const unavailableEval = evaluateProgrammeStatus(
      {
        id: 'prog-down',
        title: 'Test Govt Programme',
        recognitionTier: 'government',
        sourceId: 'src-state-ddma-unavailable',
      },
      sourceMap,
      '2026-12-30',
    );
    expect(unavailableEval.displayStatus).toBe('unavailable');
    expect(unavailableEval.isApprovedResponderRoute).toBe(false);

    const unsupportedEval = evaluateProgrammeStatus(
      { id: 'prog-x', title: 'Unknown', recognitionTier: 'self_certified' },
      sourceMap,
      '2026-12-30',
    );
    expect(unsupportedEval.displayStatus).toBe('unsupported');
    expect(unsupportedEval.isApprovedResponderRoute).toBe(false);
  });

  it('hides expired and unverified examples by default and includes them when requested', () => {
    const activeOnly = filterProgrammes(
      VOLUNTEER_PROGRAMMES,
      { query: '', tier: 'all', roleArea: 'all', includeNonActive: false },
      sourceMap,
    );
    expect(activeOnly.every((p) => evaluateProgrammeStatus(p, sourceMap).isApprovedResponderRoute)).toBe(true);

    const withExamples = filterProgrammes(
      VOLUNTEER_PROGRAMMES,
      { query: '', tier: 'all', roleArea: 'all', includeNonActive: true },
      sourceMap,
    );
    expect(withExamples.length).toBeGreaterThan(activeOnly.length);
    expect(withExamples.some((p) => p.id === 'prog-illustrative-expired')).toBe(true);
    expect(withExamples.some((p) => p.id === 'prog-illustrative-unverified')).toBe(true);

    const empty = filterProgrammes(
      VOLUNTEER_PROGRAMMES,
      { query: 'nonexistent-xyz-999', tier: 'all', roleArea: 'all', includeNonActive: true },
      sourceMap,
    );
    expect(empty).toHaveLength(0);
  });

  it('detects active matches, expired programmes, unsupported claims, untrusted URLs, and scam flags', () => {
    const active = assessCredentialClaim(
      { programmeName: 'Aapda Mitra', sourceUrl: 'https://aapdamitra.ndma.gov.in/' },
      VOLUNTEER_PROGRAMMES,
      sourceMap,
    );
    expect(active.outcome).toBe('matched_recognised');
    expect(active.approvedSignal).toBe(true);

    const expired = assessCredentialClaim(
      { programmeName: 'Expired 2023–2024 Preparedness Cohort Certificate' },
      VOLUNTEER_PROGRAMMES,
      sourceMap,
    );
    expect(expired.outcome).toBe('expired');
    expect(expired.approvedSignal).toBe(false);

    const expiredDate = assessCredentialClaim(
      { programmeName: 'Aapda Mitra', expiryDate: '2024-01-01' },
      VOLUNTEER_PROGRAMMES,
      sourceMap,
    );
    expect(expiredDate.outcome).toBe('expired');
    expect(expiredDate.approvedSignal).toBe(false);

    const unsupported = assessCredentialClaim(
      { programmeName: 'Neighbourhood Rescue Heroes' },
      VOLUNTEER_PROGRAMMES,
      sourceMap,
    );
    expect(unsupported.outcome).toBe('unsupported');
    expect(unsupported.approvedSignal).toBe(false);

    const untrustedUrl = assessCredentialClaim(
      { programmeName: 'Aapda Mitra', sourceUrl: 'https://scam-portal.example.org/apply' },
      VOLUNTEER_PROGRAMMES,
      sourceMap,
    );
    expect(untrustedUrl.outcome).toBe('untrusted_source');
    expect(untrustedUrl.approvedSignal).toBe(false);

    const redFlag = assessCredentialClaim(
      { programmeName: 'Aapda Mitra', askedForOtpOrIdOnChat: true, askedForUnofficialFee: true },
      VOLUNTEER_PROGRAMMES,
      sourceMap,
    );
    expect(redFlag.outcome).toBe('red_flag');
    expect(redFlag.approvedSignal).toBe(false);

    const shortQuery = assessCredentialClaim(
      { programmeName: 'a' },
      VOLUNTEER_PROGRAMMES,
      sourceMap,
    );
    expect(shortQuery.outcome).toBe('unsupported');
  });

  it('redacts personal identifiers, OTPs, bank codes, and HTML from preparation notes', () => {
    const raw =
      '<script>alert(1)</script> Call 9876543210 or mail person@example.org. Aadhaar 1234 5678 9012, OTP 482910, IFSC SBIN0001234, ABHA 12-3456-7890-1234';
    const cleaned = redactPrepNotes(raw);
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('person@example.org');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('482910');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('<script>');
  });

  it('builds a redacted brief with source URL, jurisdiction, and last-verified date', () => {
    const brief = buildPreparationBrief({
      checklistItems: DOCUMENT_PREP_CHECKLIST,
      checkedIds: ['doc-official-notice'],
      notes: 'My phone is 9876543210 — ask about wheelchair ramp.',
      programmes: VOLUNTEER_PROGRAMMES,
      sourceMap,
      referenceDate: GUIDE_META.referenceDate,
    });
    expect(brief).toContain('https://aapdamitra.ndma.gov.in/');
    expect(brief).toContain('Jurisdiction:');
    expect(brief).toContain('Last verified: 2026-12-30');
    expect(brief).toContain('wheelchair ramp');
    expect(brief).not.toContain('9876543210');
    expect(brief).not.toContain('Expired 2023–2024');
  });

  it('keeps official catalog metadata complete and free of personal contact data', () => {
    const health = buildCatalogHealthSummary(VOLUNTEER_PROGRAMMES, OFFICIAL_SOURCES);
    expect(health.activeRecognised).toBe(5);
    expect(health.expired).toBe(1);
    expect(health.unverified).toBe(1);
    expect(health.staleSources).toBe(1);
    expect(health.unavailableSources).toBe(1);

    for (const source of OFFICIAL_SOURCES) {
      expect(source.owner).toBeTruthy();
      expect(source.jurisdiction).toBeTruthy();
      expect(source.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(source.uncertaintyNote).toBeTruthy();
      expect(validateOfficialUrl(source.url).official).toBe(true);
    }

    const serialized = JSON.stringify({ OFFICIAL_SOURCES, VOLUNTEER_PROGRAMMES });
    expect(serialized).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    expect(serialized).not.toMatch(/(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{9}(?![\d])/);
  });
});
