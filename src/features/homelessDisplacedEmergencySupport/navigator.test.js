import { describe, it, expect, beforeEach } from 'vitest';
import {
  DISTRICTS,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  SERVICE_CATEGORIES,
  SUPPORT_SERVICES,
} from './catalog.js';
import {
  analyzeDistrictCoverage,
  buildAccessRuleDisplay,
  buildDatasetAudit,
  buildIssueReportPacket,
  buildPlainTextSummary,
  detectDuplicateLocations,
  evaluateAvailabilityFreshness,
  evaluateDateFreshness,
  filterServices,
  getServiceFreshness,
} from './engine.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  redactReportText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  isValidIsoTimestamp,
  validateNavigatorDataset,
  validateReportDraft,
  validateServiceRecord,
} from './schema.js';
import {
  clearIssueReports,
  deleteIssueReport,
  loadIssueReports,
  saveIssueReport,
} from './storage.js';

describe('schema and official source integrity', () => {
  it('validates the full navigator dataset with zero schema errors', () => {
    const result = validateNavigatorDataset({
      sources: OFFICIAL_SOURCES,
      services: SUPPORT_SERVICES,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.serviceErrors).toEqual([]);
  });

  it('rejects invalid calendar dates, bad timestamps, and uncited published access rules', () => {
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-30T08:00:00Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-30 08:00')).toBe(false);

    const bad = validateServiceRecord(
      {
        id: 'bad-1',
        name: 'Test Shelter',
        category: 'night_shelter',
        stateId: 'odisha',
        districtId: 'balasore',
        status: 'active',
        dataKind: 'illustrative_demo',
        publishedAccessRule: 'Uncited rule claim',
        accessRuleSourceId: '',
        sourceIds: ['ndma-main'],
      },
      new Set(['ndma-main']),
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.some((e) => e.includes('accessRuleSourceId'))).toBe(true);
  });

  it('validates report draft fields strictly', () => {
    const invalid = validateReportDraft({
      serviceId: '',
      issueType: 'unknown',
      description: 'short',
      observedDate: '2026-99-99',
      evidenceUrl: 'javascript:alert(1)',
      privacyConfirmed: false,
    });
    expect(invalid.valid).toBe(false);
    expect(Object.keys(invalid.fieldErrors)).toEqual(
      expect.arrayContaining([
        'serviceId',
        'issueType',
        'description',
        'observedDate',
        'evidenceUrl',
        'privacyConfirmed',
      ]),
    );
  });
});

describe('duplicate shelters, stale service details, and district coverage gaps', () => {
  it('detects duplicate shelters by shared canonicalLocationKey and normalized name', () => {
    const builtIn = detectDuplicateLocations(SUPPORT_SERVICES);
    expect(builtIn.duplicateClusterCount).toBe(1);
    expect(builtIn.duplicateServiceIds.has('svc-bls-suh-01')).toBe(true);
    expect(builtIn.duplicateServiceIds.has('svc-bls-suh-01-dup')).toBe(true);

    const nameCollision = detectDuplicateLocations([
      {
        id: 'a',
        name: 'Town Hall Night Shelter',
        districtId: 'wayanad',
        category: 'night_shelter',
      },
      {
        id: 'b',
        name: 'town hall night shelter!',
        districtId: 'wayanad',
        category: 'night_shelter',
      },
    ]);
    expect(nameCollision.duplicateClusterCount).toBe(1);
    expect(nameCollision.clusters[0].records).toHaveLength(2);
  });

  it('flags stale availability timestamps, stale verification dates, and stale linked sources', () => {
    const freshAvail = evaluateAvailabilityFreshness('2026-12-30T08:00:00Z', {
      referenceTimestamp: NAVIGATOR_META.referenceTimestamp,
    });
    expect(freshAvail.state).toBe('fresh');

    const staleAvail = evaluateAvailabilityFreshness('2026-12-28T06:00:00Z', {
      referenceTimestamp: NAVIGATOR_META.referenceTimestamp,
    });
    expect(staleAvail.state).toBe('stale');

    const missingAvail = evaluateAvailabilityFreshness('');
    expect(missingAvail.state).toBe('unknown');

    const staleDate = evaluateDateFreshness('2026-12-10', {
      referenceDate: NAVIGATOR_META.referenceDate,
    });
    expect(staleDate.state).toBe('stale');

    const foodSvc = SUPPORT_SERVICES.find((s) => s.id === 'svc-bls-food-03');
    const foodFreshness = getServiceFreshness(foodSvc, {
      sources: OFFICIAL_SOURCES,
      referenceDate: NAVIGATOR_META.referenceDate,
      referenceTimestamp: NAVIGATOR_META.referenceTimestamp,
    });
    expect(foodFreshness.isStale).toBe(true);
    expect(foodFreshness.staleSourceCount).toBeGreaterThanOrEqual(1);
    expect(foodFreshness.staleSourceTitles[0]).toContain('Archived Emergency Relief');
  });

  it('identifies zero-listing districts, missing categories, and excludes closed/unavailable entries', () => {
    const coverage = analyzeDistrictCoverage(
      SUPPORT_SERVICES,
      DISTRICTS,
      SERVICE_CATEGORIES,
    );
    const kalahandi = coverage.find((c) => c.district.id === 'kalahandi');
    expect(kalahandi.coverageStatus).toBe('gap');
    expect(kalahandi.totalListings).toBe(0);
    expect(kalahandi.missingCategories).toHaveLength(5);

    const wayanad = coverage.find((c) => c.district.id === 'wayanad');
    expect(wayanad.coverageStatus).toBe('partial');
    // closed_reported night shelter must not count as usable
    expect(wayanad.byCategory.night_shelter.usable).toBe(0);
    expect(wayanad.missingCategories.map((c) => c.id)).toEqual(
      expect.arrayContaining(['night_shelter', 'sanitation_facility', 'identity_document_assistance']),
    );

    const balasore = coverage.find((c) => c.district.id === 'balasore');
    expect(balasore.coverageStatus).toBe('partial');
    // unavailable ID desk must not count as usable
    expect(balasore.byCategory.identity_document_assistance.usable).toBe(0);
    expect(balasore.staleOnlyCategories.map((c) => c.id)).toContain('food_support');

    const audit = buildDatasetAudit(SUPPORT_SERVICES, OFFICIAL_SOURCES, DISTRICTS);
    expect(audit.zeroListingDistrictCount).toBe(1);
    expect(audit.duplicateClusterCount).toBe(1);
    expect(audit.unavailableServiceCount).toBe(1);
    expect(audit.staleSourceCount).toBeGreaterThanOrEqual(1);
  });

  it('filters duplicates and stale listings cleanly', () => {
    const dups = filterServices(SUPPORT_SERVICES, { duplicatesOnly: true });
    expect(dups.map((d) => d.id).sort()).toEqual(['svc-bls-suh-01', 'svc-bls-suh-01-dup']);

    const staleOnly = filterServices(SUPPORT_SERVICES, { freshness: 'stale' });
    expect(staleOnly.some((s) => s.id === 'svc-bls-food-03')).toBe(true);
    expect(staleOnly.some((s) => s.id === 'svc-kmr-id-02')).toBe(true);
  });
});

describe('access rules, privacy redaction, and local storage', () => {
  beforeEach(() => {
    clearIssueReports();
  });

  it('returns explicit unpublished message when no official access rule exists', () => {
    const unpublished = buildAccessRuleDisplay(
      { publishedAccessRule: '', accessRuleSourceId: '' },
      OFFICIAL_SOURCES,
    );
    expect(unpublished.published).toBe(false);
    expect(unpublished.text).toMatch(/No ID or proof is required merely to browse/i);

    const published = buildAccessRuleDisplay(
      SUPPORT_SERVICES.find((s) => s.id === 'svc-bls-suh-01'),
      OFFICIAL_SOURCES,
    );
    expect(published.published).toBe(true);
    expect(published.sourceUrl).toBe('https://nulm.gov.in/PDF/NULM_Mission/NULM-SUH-Guidelines.pdf');
  });

  it('redacts sensitive fields, coordinates, references, and strips unsafe URLs', () => {
    const raw =
      'Call 9876543210 or mail person@example.org about Aadhaar 1234 5678 9012 near 21.4934, 86.9135 ref DDMA-2026-4455 otp: 123456';
    const clean = redactReportText(raw);
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('person@example.org');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('21.4934');
    expect(clean).not.toContain('DDMA-2026-4455');
    expect(clean).not.toContain('123456');

    expect(detectSensitiveRedactions(raw).changed).toBe(true);
    expect(maskReferenceId('DDMA-2026-7788')).toBe('••••7788');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://sachet.ndma.gov.in/alerts?token=secret#frag')).toBe(
      'https://sachet.ndma.gov.in/alerts',
    );
  });

  it('builds local-only redacted packets, plain-text briefs, and manages storage', () => {
    const svc = SUPPORT_SERVICES[0];
    const packet = buildIssueReportPacket(
      {
        serviceId: svc.id,
        issueType: 'inaccessible_entrance_or_toilet',
        observedDate: '2026-12-30',
        referenceId: 'SHL-2026-9911',
        description: 'Gate blocked; witness phone 9876543210 should be redacted.',
        evidenceUrl: 'https://www.osdma.org/shelter-locations/?utm=1',
      },
      svc,
      OFFICIAL_SOURCES,
    );
    expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(packet.description).not.toContain('9876543210');
    expect(packet.referenceIdMasked).toBe('••••9911');
    expect(packet.evidenceUrl).toBe('https://www.osdma.org/shelter-locations/');
    expect(packet.checksum).toMatch(/^[0-9a-f]{8}$/);

    const brief = buildPlainTextSummary(svc, OFFICIAL_SOURCES);
    expect(brief).toContain('No ID or proof is required merely to browse');
    expect(brief).toContain('https://nulm.gov.in/PDF/NULM_Mission/NULM-SUH-Guidelines.pdf');

    const saved = saveIssueReport({ ...packet, id: 'r1' });
    expect(saved.saved).toBe(true);
    expect(loadIssueReports()).toHaveLength(1);
    deleteIssueReport('r1');
    expect(loadIssueReports()).toHaveLength(0);
  });
});
