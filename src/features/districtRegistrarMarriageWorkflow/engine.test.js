import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  OFFICIAL_SOURCES,
  SAMPLE_CASES,
} from './catalog.js';
import {
  buildPrivacySafeExportCsv,
  buildPrivacySafeExportJson,
  buildWorkflowPlan,
  daysBetween,
  evaluateSourceFreshness,
  filterOfficialSources,
  getDocumentsForWorkflow,
  summarizeSourceHealth,
  validatePreparationEntry,
} from './engine.js';

describe('districtRegistrarMarriageWorkflow engine', () => {
  it('computes calendar day differences cleanly and rejects invalid dates', () => {
    expect(daysBetween('2026-12-01', '2026-12-28')).toBe(27);
    expect(daysBetween('2026-02-30', '2026-12-28')).toBeNull();
    expect(daysBetween('not-a-date', '2026-12-28')).toBeNull();
  });

  it('classifies verified, aging, stale, unavailable, conflicting, incomplete, and blocked URLs', () => {
    expect(
      evaluateSourceFreshness(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-delhi-edistrict'),
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('verified');

    expect(
      evaluateSourceFreshness(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-up-igrsup'),
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-gj-enagar'),
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-mh-aaple'),
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness(
        OFFICIAL_SOURCES.find((s) => s.id === 'src-kl-pearl'),
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe('incomplete');

    const bad = evaluateSourceFreshness({
      id: 'bad',
      title: 'Unsafe',
      url: 'http://evil.example.com',
      lastVerifiedDate: '2026-12-28',
      availability: 'verified',
    });
    expect(bad.status).toBe('unavailable');
    expect(bad.safeUrl).toBeNull();

    const aging = evaluateSourceFreshness(
      {
        id: 'aging',
        title: 'Aging source',
        url: 'https://tnreginet.gov.in/',
        lastVerifiedDate: '2026-09-01',
        availability: 'verified',
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(aging.status).toBe('aging');
  });

  it('summarizes source health and filters by state, query, and flagged status', () => {
    const health = summarizeSourceHealth(OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.stale).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);

    const flagged = filterOfficialSources(OFFICIAL_SOURCES, {
      statusFilter: 'flagged',
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(flagged.some((s) => s.id === 'src-up-igrsup')).toBe(true);
    expect(flagged.some((s) => s.id === 'src-gj-enagar')).toBe(true);

    const tnOnly = filterOfficialSources(OFFICIAL_SOURCES, {
      stateCode: 'TN',
      query: 'tnreginet',
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(tnOnly.map((s) => s.id)).toContain('src-tn-reginet');
  });

  it('builds jurisdiction-aware plans and surfaces flagged sources for MH/UP/GJ/KL', () => {
    const mhCorrection = buildWorkflowPlan({
      stateCode: 'MH',
      districtId: 'mh-mumbai',
      frameworkId: 'hindu_marriage_act',
      workflowType: 'correction',
      correctionType: 'substantive',
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(mhCorrection.district.name).toBe('Mumbai (BMC Limits)');
    expect(mhCorrection.hasFlaggedSource).toBe(true);
    expect(mhCorrection.steps.join(' ')).toMatch(/substantive/i);
    expect(mhCorrection.submissionDisclaimer).toMatch(/does NOT submit/i);

    const upDelayed = buildWorkflowPlan({
      stateCode: 'UP',
      districtId: 'up-lucknow',
      workflowType: 'delayed_registration',
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(upDelayed.hasFlaggedSource).toBe(true);
    expect(upDelayed.documents.some((d) => d.id === 'doc-delay-affidavit')).toBe(true);

    const smaAppeal = buildWorkflowPlan({
      stateCode: 'DL',
      frameworkId: 'special_marriage_act',
      workflowType: 'rejection_escalation',
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(smaAppeal.steps.join(' ')).toMatch(/30-day/i);
    expect(smaAppeal.highlightNote).toMatch(/Sections 8\(2\) and 17/i);
    expect(smaAppeal.sources.some((s) => s.id === 'src-cpgrams')).toBe(true);
    expect(smaAppeal.sources.some((s) => s.id === 'src-rtionline')).toBe(true);

    const fallback = buildWorkflowPlan({ stateCode: 'ZZ', workflowType: 'retrieval' });
    expect(fallback.stateProfile.code).toBe('OTHER');
    expect(fallback.sources.some((s) => s.id === 'src-digilocker')).toBe(true);
  });

  it('includes state-specific document variation notes', () => {
    const klDocs = getDocumentsForWorkflow('registration', 'KL');
    expect(klDocs.find((d) => d.id === 'doc-ceremony-proof')?.stateVariationNote).toMatch(/Kerala/i);

    const tnDocs = getDocumentsForWorkflow('retrieval', 'TN');
    expect(tnDocs.find((d) => d.id === 'doc-original-cert')?.stateVariationNote).toMatch(/TNREGINET/i);
  });

  it('validates preparation entries, rejects duplicates & future dates, and redacts PII', () => {
    const dup = validatePreparationEntry(
      {
        maskedReference: SAMPLE_CASES[0].maskedReference,
        title: 'Duplicate check',
      },
      SAMPLE_CASES,
      DEFAULT_REFERENCE_DATE,
    );
    expect(dup.valid).toBe(false);
    expect(dup.errors.join(' ')).toMatch(/already exists/i);

    const future = validatePreparationEntry(
      {
        maskedReference: 'KA-****-111',
        title: 'Future date test',
        eventDate: '2027-01-10',
      },
      [],
      DEFAULT_REFERENCE_DATE,
    );
    expect(future.valid).toBe(false);
    expect(future.errors.join(' ')).toMatch(/future/i);

    const pii = validatePreparationEntry(
      {
        maskedReference: 'DL-****-999',
        title: 'Spouse: Test Person',
        sanitizedNotes: 'Call 9876543210 aadhaar 1234 5678 9012',
        eventDate: '2026-10-01',
      },
      [],
      DEFAULT_REFERENCE_DATE,
    );
    expect(pii.valid).toBe(true);
    expect(pii.warnings.length).toBeGreaterThanOrEqual(1);
    expect(pii.entry.sanitizedNotes).not.toContain('9876543210');
    expect(pii.entry.sanitizedNotes).toContain('[REDACTED-AADHAAR]');
    expect(pii.entry.officiallyConfirmed).toBe(false);
  });

  it('exports privacy-safe JSON and formula-neutralized CSV', () => {
    const json = JSON.parse(buildPrivacySafeExportJson(SAMPLE_CASES, DEFAULT_REFERENCE_DATE));
    expect(json.entries).toHaveLength(SAMPLE_CASES.length);
    expect(json.entries[0].officiallyConfirmed).toBe(false);
    expect(json.entries[0].origin).toBe('illustrative_sample');

    const csv = buildPrivacySafeExportCsv([
      {
        ...SAMPLE_CASES[0],
        title: '=HYPERLINK("https://evil.example","Click")',
        sanitizedNotes: '+1+2',
      },
    ]);
    expect(csv).toContain('"\'=HYPERLINK');
    expect(csv).toContain('"\'+1+2"');
  });
});
