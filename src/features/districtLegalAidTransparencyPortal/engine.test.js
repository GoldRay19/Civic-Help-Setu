import { describe, it, expect } from 'vitest';
import {
  OFFICIAL_SOURCES,
  REFERENCE_DATE,
  SYNTHETIC_TRANSPARENCY_SAMPLES,
} from './catalog.js';
import {
  auditSources,
  buildEligibilityAndDocsGuide,
  buildPlainTextSummary,
  buildPortalJsonExport,
  buildSourcesCsv,
  buildUnsentIssueDraft,
  createMilestoneEntry,
  evaluateSourceHealth,
  filterSources,
  filterTransparencySamples,
  resolveAuthorityRoute,
} from './engine.js';
import { isValidIsoDate, validateOfficialSource, validateTransparencySample } from './schemas.js';

describe('districtLegalAidTransparencyPortal — schemas & catalog integrity', () => {
  it('validates every official source against strict HTTPS .gov.in/.nic.in and ISO date rules', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      const result = validateOfficialSource(src);
      expect(result.valid, `${src.id}: ${result.errors.join('; ')}`).toBe(true);
    });
  });

  it('validates every synthetic sample enforces non-submission and no live feed', () => {
    SYNTHETIC_TRANSPARENCY_SAMPLES.forEach((sample) => {
      const result = validateTransparencySample(sample);
      expect(result.valid, `${sample.id}: ${result.errors.join('; ')}`).toBe(true);
      expect(sample.isSyntheticExample).toBe(true);
      expect(sample.dataKind).toBe('illustrative_sample');
    });
  });

  it('rejects impossible Gregorian calendar dates', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('not-a-date')).toBe(false);
  });
});

describe('evaluateSourceHealth — precedence & stale/unavailable handling', () => {
  it('promotes snapshots older than 120 days to stale', () => {
    const res = evaluateSourceHealth(
      {
        url: 'https://nalsa.gov.in/',
        jurisdiction: 'All India',
        lastVerifiedDate: '2026-04-15',
        availabilityStatus: 'available',
      },
      { referenceDate: REFERENCE_DATE },
    );
    expect(res.status).toBe('stale');
    expect(res.badge).toBe('[STALE]');
    expect(res.isReliableForTimeSensitiveClaims).toBe(false);
  });

  it('flags 91-120 day window and future clock-skew dates as due_soon', () => {
    const oldSoon = evaluateSourceHealth(
      {
        url: 'https://nalsa.gov.in/',
        jurisdiction: 'All India',
        lastVerifiedDate: '2026-09-12',
        availabilityStatus: 'available',
      },
      { referenceDate: REFERENCE_DATE },
    );
    expect(oldSoon.status).toBe('due_soon');
    expect(oldSoon.badge).toBe('[REVIEW DUE]');

    const future = evaluateSourceHealth(
      {
        url: 'https://nalsa.gov.in/',
        jurisdiction: 'All India',
        lastVerifiedDate: '2027-02-01',
        availabilityStatus: 'available',
      },
      { referenceDate: REFERENCE_DATE },
    );
    expect(future.status).toBe('due_soon');
    expect(future.badge).toBe('[DATE CHECK]');
    expect(future.isReliableForTimeSensitiveClaims).toBe(false);
  });

  it('enforces missing_provenance > conflicting > unavailable > stale precedence', () => {
    const missing = evaluateSourceHealth({
      url: 'http://nalsa.gov.in/',
      jurisdiction: 'All India',
      lastVerifiedDate: '2026-12-28',
      conflictFlag: true,
      availabilityStatus: 'unavailable',
    });
    expect(missing.status).toBe('missing_provenance');

    const conflict = evaluateSourceHealth({
      url: 'https://nalsa.gov.in/',
      jurisdiction: 'All India',
      lastVerifiedDate: '2026-01-01',
      conflictFlag: true,
      availabilityStatus: 'unavailable',
    });
    expect(conflict.status).toBe('conflicting');

    const unavailable = evaluateSourceHealth({
      url: 'https://upslsa.up.nic.in/',
      jurisdiction: 'Uttar Pradesh',
      lastVerifiedDate: '2026-01-01',
      availabilityStatus: 'unavailable',
      unavailableReason: 'Deep link down',
    });
    expect(unavailable.status).toBe('unavailable');
  });

  it('audits catalog and detects stale, conflicting, unavailable, incomplete, and healthy counts', () => {
    const audit = auditSources(OFFICIAL_SOURCES, { referenceDate: REFERENCE_DATE });
    expect(audit.counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(audit.counts.healthy).toBeGreaterThan(0);
    expect(audit.counts.stale).toBeGreaterThan(0);
    expect(audit.counts.conflicting).toBeGreaterThan(0);
    expect(audit.counts.unavailable).toBeGreaterThan(0);
    expect(audit.counts.incomplete).toBeGreaterThan(0);
  });
});

describe('resolveAuthorityRoute & buildEligibilityAndDocsGuide', () => {
  it('supports arbitrary custom state and district names without hard-coding one locality', () => {
    const route = resolveAuthorityRoute({
      jurisdictionId: 'custom',
      customState: 'Odisha',
      customDistrict: 'Cuttack',
      tier: 'district',
      departmentId: 'criminal_sessions',
      serviceId: 'criminal_defense',
    });
    expect(route.displayState).toBe('Odisha');
    expect(route.displayDistrict).toBe('Cuttack');
    expect(route.submitsExternally).toBe(false);
    expect(route.isOfficialRoutingDecision).toBe(false);
    expect(route.sources.some((s) => s.safeUrl.includes('india.gov.in'))).toBe(true);
  });

  it('flags tier mismatch when High Court or Supreme Court forum uses lower tier', () => {
    const hcRoute = resolveAuthorityRoute({
      jurisdictionId: 'maharashtra',
      tier: 'local',
      departmentId: 'high_court',
      serviceId: 'appeal_slp',
    });
    expect(hcRoute.tierMismatchNotice).toContain('HCLSC');

    const scRoute = resolveAuthorityRoute({
      jurisdictionId: 'all_india',
      tier: 'district',
      departmentId: 'supreme_court',
      serviceId: 'appeal_slp',
    });
    expect(scRoute.tierMismatchNotice).toContain('SCLSC');
  });

  it('flags unreliable sources when selecting stale or unavailable states', () => {
    expect(resolveAuthorityRoute({ jurisdictionId: 'delhi' }).hasUnreliableSource).toBe(true);
    expect(resolveAuthorityRoute({ jurisdictionId: 'uttar_pradesh' }).hasUnreliableSource).toBe(true);
  });

  it('includes conditional income declaration only for income-threshold paths and never verifies eligibility', () => {
    const incomeGuide = buildEligibilityAndDocsGuide({
      categoryId: 'income_limit',
      serviceId: 'civil_family_rep',
      jurisdictionId: 'karnataka',
    });
    expect(incomeGuide.verifiesEligibility).toBe(false);
    expect(incomeGuide.isLegalDetermination).toBe(false);
    expect(incomeGuide.declarations.some((d) => d.id === 'decl_income_self')).toBe(true);

    const womanGuide = buildEligibilityAndDocsGuide({
      categoryId: 'woman_child',
      serviceId: 'civil_family_rep',
      jurisdictionId: 'karnataka',
    });
    expect(womanGuide.declarations.some((d) => d.id === 'decl_income_self')).toBe(false);
  });
});

describe('filtering, notes, unsent drafts, and exports', () => {
  it('filters sources and returns empty array when nothing matches', () => {
    expect(filterSources(OFFICIAL_SOURCES, { status: 'stale' }).length).toBeGreaterThan(0);
    expect(filterSources(OFFICIAL_SOURCES, { query: 'zzz-no-match-999' })).toEqual([]);
  });

  it('hides synthetic demo samples when toggle is false', () => {
    expect(filterTransparencySamples(SYNTHETIC_TRANSPARENCY_SAMPLES, { showDemoSamples: false })).toEqual([]);
    expect(filterTransparencySamples(SYNTHETIC_TRANSPARENCY_SAMPLES, { showDemoSamples: true }).length).toBe(
      SYNTHETIC_TRANSPARENCY_SAMPLES.length,
    );
  });

  it('creates scrubbed milestone notes and rejects too-short notes', () => {
    expect(createMilestoneEntry({ milestoneId: 'ms_acknowledgement', note: 'hi' }).ok).toBe(false);
    const created = createMilestoneEntry({
      milestoneId: 'ms_acknowledgement',
      localRef: 'LSAMS-2026-998877',
      recordedDate: '2026-12-20',
      note: 'Visited desk; email test@example.invalid was NOT shared.',
      classification: 'private_note',
    });
    expect(created.ok).toBe(true);
    expect(created.entry.maskedRef).toMatch(/^MASKED-/);
    expect(created.entry.note).toContain('[REDACTED_EMAIL]');
    expect(created.entry.submittedExternally).toBe(false);

    // Private notes must be excluded from default TXT export
    const route = resolveAuthorityRoute({ jurisdictionId: 'maharashtra' });
    const guide = buildEligibilityAndDocsGuide({ categoryId: 'woman_child' });
    const txt = buildPlainTextSummary({ route, guide, milestoneNotes: [created.entry], reportDrafts: [] });
    expect(txt).not.toContain('Visited desk');
  });

  it('validates unsent issue report drafts and scrubs sensitive input + rejects future dates', () => {
    const bad = buildUnsentIssueDraft({
      issueType: '',
      stateOrUt: '',
      authorityLevel: 'district',
      observedDate: '2027-01-10',
      summary: 'short',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.issueType).toBeTruthy();
    expect(bad.errors.stateOrUt).toBeTruthy();
    expect(bad.errors.observedDate).toBeTruthy();
    expect(bad.errors.summary).toBeTruthy();

    const good = buildUnsentIssueDraft({
      issueType: 'unexplained_delay_assignment',
      stateOrUt: 'Karnataka',
      district: 'Mysuru',
      authorityLevel: 'district',
      observedDate: '2026-12-20',
      localRef: 'LOCAL-01',
      summary: 'No assignment update received; Applicant: Demo Name phone 9800000001.',
      file: 'should-be-blocked.pdf',
    });
    expect(good.ok).toBe(false);
    expect(good.errors.attachments).toBeTruthy();

    const clean = buildUnsentIssueDraft({
      issueType: 'unexplained_delay_assignment',
      stateOrUt: 'Karnataka',
      district: 'Mysuru',
      authorityLevel: 'district',
      observedDate: '2026-12-20',
      localRef: 'LOCAL-01',
      summary: 'No assignment update received; Applicant: Demo Name phone 9800000001.',
    });
    expect(clean.ok).toBe(true);
    expect(clean.draft.submitsExternally).toBe(false);
    expect(clean.draft.isLegalComplaint).toBe(false);
    expect(clean.draft.summary).not.toContain('9800000001');
    expect(clean.draft.summary).toContain('[REDACTED_PHONE]');
  });

  it('neutralizes CSV formula injection and builds safe JSON exports', () => {
    const csv = buildSourcesCsv([
      {
        id: 'x',
        title: '=CMD("calc")',
        authority: '+Auth',
        jurisdiction: '@Here',
        category: 'rules',
        ruleVersion: '-1',
        url: 'https://nalsa.gov.in/',
        lastVerifiedDate: '2026-12-28',
        availabilityStatus: 'available',
        coverageStatus: 'complete',
        summary: 'test',
      },
    ]);
    expect(csv).toContain(`"'=CMD(""calc"")"`);
    expect(csv).toContain(`"'+Auth"`);
    expect(csv).toContain(`"'@Here"`);
    expect(csv).toContain(`"'-1"`);

    const route = resolveAuthorityRoute({ jurisdictionId: 'all_india' });
    const parsed = JSON.parse(buildPortalJsonExport({ route, sources: OFFICIAL_SOURCES, reportDrafts: [] }));
    expect(parsed.submitsExternally).toBe(false);
    expect(parsed.verifiesEligibility).toBe(false);
    expect(parsed.liveStatusAvailable).toBe(false);
  });
});
