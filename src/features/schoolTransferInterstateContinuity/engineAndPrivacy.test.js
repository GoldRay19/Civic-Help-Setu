import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  LEGACY_FRESHNESS_STATUSES,
  SOURCE_CATALOG,
} from './catalog.js';
import {
  buildIncorrectInfoReport,
  buildJsonExportPayload,
  buildPreparationPacket,
  evaluateSourceFreshness,
  filterSources,
  getCatalogSourcesEvaluated,
  resolveTransferWorkflow,
  validateCaseForm,
} from './engine.js';
import {
  SESSION_STORAGE_POLICY,
  assessPrivacyRisk,
  detectSensitivePatterns,
  redactSensitiveText,
  sanitizeOfficialUrl,
  stripToPublicSummary,
} from './privacy.js';

describe('schoolTransferInterstateContinuity catalog & freshness', () => {
  it('ensures every non-null source URL uses safe HTTPS', () => {
    SOURCE_CATALOG.forEach((source) => {
      if (source.url !== null) {
        expect(sanitizeOfficialUrl(source.url)).toMatch(/^https:\/\//);
      }
    });
  });

  it('evaluates active, stale, expired, conflicting, unverified, and unavailable states deterministically', () => {
    const active = evaluateSourceFreshness(
      {
        id: 'a',
        name: 'Active',
        url: 'https://www.education.gov.in/',
        lastVerified: '2026-12-01',
      },
      '2026-12-29',
    );
    expect(active.freshnessStatus).toBe('active');
    expect(active.ageDays).toBe(28);
    expect(active.isActionable).toBe(true);

    const stale = evaluateSourceFreshness(
      {
        id: 'b',
        name: 'Stale',
        url: 'https://udiseplus.gov.in/',
        lastVerified: '2026-08-01',
      },
      '2026-12-29',
    );
    expect(stale.freshnessStatus).toBe('stale');
    expect(stale.needsCaution).toBe(true);

    const expiredByAge = evaluateSourceFreshness(
      {
        id: 'c',
        name: 'Old',
        url: 'https://udiseplus.gov.in/',
        lastVerified: '2025-01-01',
      },
      '2026-12-29',
    );
    expect(expiredByAge.freshnessStatus).toBe('expired');

    const conflicting = evaluateSourceFreshness(
      {
        id: 'd',
        name: 'Conflict',
        url: 'https://apaar.education.gov.in/',
        lastVerified: '2026-12-20',
        explicitStatus: 'conflicting',
      },
      '2026-12-29',
    );
    expect(conflicting.freshnessStatus).toBe('conflicting');

    const futureDate = evaluateSourceFreshness(
      {
        id: 'e',
        name: 'Future',
        url: 'https://udiseplus.gov.in/',
        lastVerified: '2027-06-01',
      },
      '2026-12-29',
    );
    expect(futureDate.freshnessStatus).toBe('unverified');

    const invalidDate = evaluateSourceFreshness(
      {
        id: 'f',
        name: 'Invalid',
        url: 'https://udiseplus.gov.in/',
        lastVerified: '2026-02-31',
      },
      '2026-12-29',
    );
    expect(invalidDate.freshnessStatus).toBe('unverified');

    const unavailable = evaluateSourceFreshness(
      {
        id: 'g',
        name: 'Local Notice',
        url: null,
        lastVerified: null,
        explicitStatus: 'unavailable',
      },
      '2026-12-29',
    );
    expect(unavailable.freshnessStatus).toBe('unavailable');
    expect(unavailable.safeUrl).toBeNull();
  });

  it('covers all baseline freshness statuses across the evaluated catalog', () => {
    const evaluated = getCatalogSourcesEvaluated(DEFAULT_REFERENCE_DATE);
    const statuses = new Set(evaluated.map((s) => s.freshnessStatus));
    expect(statuses.has('active')).toBe(true);
    expect(statuses.has('stale')).toBe(true);
    expect(statuses.has('conflicting')).toBe(true);
    expect(statuses.has('expired')).toBe(true);
    expect(statuses.has('unavailable')).toBe(true);
    expect(LEGACY_FRESHNESS_STATUSES).toContain('unverified');
  });
});

describe('schoolTransferInterstateContinuity jurisdiction variations & edge cases', () => {
  it('branches authorities and checklists for KVS vs NVS vs State/Local-Body', () => {
    const kvs = resolveTransferWorkflow({
      originStateId: 'delhi',
      destinationStateId: 'maharashtra',
      schoolSystem: 'kvs',
      localBodyType: 'central_campus',
      classBand: 'elementary_1_8',
      transferMode: 'inter_state',
      tcDelayed: true,
    });
    expect(kvs.authorityPathway[2].body).toContain('KVS Regional Office');
    expect(kvs.decisionNotes.some((n) => n.id === 'dp-kvs')).toBe(true);
    expect(kvs.decisionNotes.some((n) => n.id === 'dp-tc-delayed')).toBe(true);
    expect(kvs.checklistGroups.flatMap((g) => g.items).some((i) => i.id === 'rp-kvs-order')).toBe(
      true,
    );
    expect(kvs.checklistGroups.flatMap((g) => g.items).some((i) => i.id === 'er-rte-provisional')).toBe(
      true,
    );

    const nvs = resolveTransferWorkflow({
      originStateId: 'karnataka',
      destinationStateId: 'tamil_nadu',
      schoolSystem: 'nvs',
      localBodyType: 'central_campus',
      classBand: 'senior_secondary_11_12',
      transferMode: 'inter_state',
    });
    expect(nvs.authorityPathway[2].body).toContain('NVS Regional Office');
    expect(nvs.classBand.rteProtected).toBe(false);
    expect(nvs.checklistGroups.flatMap((g) => g.items).some((i) => i.id === 'rp-nvs-clearance')).toBe(
      true,
    );
    expect(nvs.checklistGroups.flatMap((g) => g.items).some((i) => i.id === 'rp-migration-board')).toBe(
      true,
    );
    expect(nvs.checklistGroups.flatMap((g) => g.items).some((i) => i.id === 'er-rte-provisional')).toBe(
      false,
    );

    const ruralLocal = resolveTransferWorkflow({
      originStateId: 'uttar_pradesh',
      destinationStateId: 'uttar_pradesh',
      schoolSystem: 'local_body',
      localBodyType: 'rural_panchayat',
      classBand: 'elementary_1_8',
      transferMode: 'intra_district_local',
      needsCwsnSupport: true,
      hasScholarshipContinuity: true,
      apaarMismatch: true,
    });
    expect(ruralLocal.authorityPathway[0].body).toContain('CRC');
    expect(ruralLocal.checklistGroups.flatMap((g) => g.items).some((i) => i.id === 'rp-cwsn-iep')).toBe(
      true,
    );
    expect(
      ruralLocal.checklistGroups.flatMap((g) => g.items).some((i) => i.id === 'rp-scholarship'),
    ).toBe(true);
    expect(ruralLocal.alerts.some((a) => a.id === 'alert-local-unavailable')).toBe(true);
    expect(ruralLocal.decisionNotes.some((n) => n.id === 'dp-apaar')).toBe(true);
  });

  it('flags incomplete coverage when an uncatalogued state/UT is selected', () => {
    const workflow = resolveTransferWorkflow({
      originStateId: 'west_bengal',
      destinationStateId: 'other_state',
      schoolSystem: 'state_govt',
      localBodyType: 'urban_local_body',
      classBand: 'secondary_9_10',
      transferMode: 'inter_state',
    });
    expect(workflow.jurisdictionSummary.incompleteCoverage).toBe(true);
    expect(workflow.gaps.some((gap) => gap.id === 'gap-uncatalogued-state')).toBe(true);
    expect(workflow.sources.some((src) => src.id === 'services-india')).toBe(true);
  });

  it('filters sources accurately and returns empty array on unmatched filter', () => {
    const workflow = resolveTransferWorkflow({
      originStateId: 'maharashtra',
      destinationStateId: 'karnataka',
    });
    const nationalActive = filterSources(workflow.sources, {
      level: 'National',
      status: 'active',
      query: 'udise',
    });
    expect(nationalActive.length).toBeGreaterThanOrEqual(1);
    expect(nationalActive.every((s) => s.level === 'National' && s.freshnessStatus === 'active')).toBe(
      true,
    );
    expect(
      filterSources(workflow.sources, {
        level: 'Local / Field',
        status: 'active',
        query: 'nonexistent-xyz-token',
      }),
    ).toEqual([]);
  });
});

describe('schoolTransferInterstateContinuity privacy & validation', () => {
  it('enforces in-memory-only storage flags', () => {
    expect(SESSION_STORAGE_POLICY.persistedToServer).toBe(false);
    expect(SESSION_STORAGE_POLICY.usesLocalStorage).toBe(false);
    expect(SESSION_STORAGE_POLICY.usesSessionStorage).toBe(false);
    expect(SESSION_STORAGE_POLICY.usesCookies).toBe(false);
    expect(SESSION_STORAGE_POLICY.hasPublicSubmissionFeed).toBe(false);
  });

  it('rejects unsafe URL protocols and credentialed URLs', () => {
    expect(sanitizeOfficialUrl('https://udiseplus.gov.in')).toBe('https://udiseplus.gov.in/');
    expect(sanitizeOfficialUrl('http://udiseplus.gov.in')).toBeNull();
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeOfficialUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeOfficialUrl('https://user:pass@example.gov.in')).toBeNull();
    expect(sanitizeOfficialUrl('not-a-url')).toBeNull();
    expect(sanitizeOfficialUrl('')).toBeNull();
  });

  it('detects and redacts sensitive personal data across all rules', () => {
    const raw = [
      'Student name: Riya Test,',
      'Aadhaar 2345 6789 0123,',
      'PAN ABCDE1234F,',
      'IFSC SBIN0001234,',
      'Passport K1234567,',
      'Email parent@example.org,',
      'Phone +91 9876543210,',
      'APAAR ID: 998877665544,',
      'PEN: 11223344556,',
      'Roll no: 2026/45A,',
      'Account no: 12345678901234,',
      'OTP: 445566,',
      'DOB: 12/05/2014.',
    ].join(' ');

    const findings = detectSensitivePatterns(raw);
    expect(findings.length).toBeGreaterThanOrEqual(10);

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('Riya Test');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('K1234567');
    expect(redacted).not.toContain('parent@example.org');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('998877665544');
    expect(redacted).not.toContain('11223344556');
    expect(redacted).not.toContain('2026/45A');
    expect(redacted).not.toContain('12345678901234');
    expect(redacted).not.toContain('445566');
    expect(redacted).not.toContain('12/05/2014');
  });

  it('prevents private fields from entering public summaries and reports', () => {
    const publicSafe = stripToPublicSummary({
      originStateId: 'maharashtra',
      destinationStateId: 'karnataka',
      schoolSystem: 'state_govt',
      summaryNotes: 'Student name: Secret Minor, phone 9876543210',
      referenceId: 'PRIVATE-REF-99',
      studentName: 'Should Never Appear',
    });
    expect(publicSafe.originStateId).toBe('maharashtra');
    expect(publicSafe.summaryNotes).toBeUndefined();
    expect(publicSafe.referenceId).toBeUndefined();
    expect(publicSafe.studentName).toBeUndefined();

    const report = buildIncorrectInfoReport({
      sourceId: 'mh-shiksha',
      issueCategory: 'outdated-circular',
      officialUrl: 'javascript:alert(1)',
      description: 'Updated notice requested. Student name: Hidden Child, Aadhaar 2345 6789 0123',
      context: {
        originStateId: 'maharashtra',
        destinationStateId: 'karnataka',
        schoolSystem: 'state_govt',
        summaryNotes: 'LEAK-CHECK-SHOULD-NOT-APPEAR',
      },
    });
    expect(report.hadRedactions).toBe(true);
    expect(report.markdown).not.toContain('Hidden Child');
    expect(report.markdown).not.toContain('2345 6789 0123');
    expect(report.markdown).not.toContain('javascript:');
    expect(report.markdown).not.toContain('LEAK-CHECK-SHOULD-NOT-APPEAR');
  });

  it('validates form required fields, length limits, and redacts text/JSON exports', () => {
    const emptyCheck = validateCaseForm({});
    expect(emptyCheck.valid).toBe(false);
    expect(emptyCheck.fieldErrors.jurisdiction).toBeTruthy();
    expect(emptyCheck.fieldErrors.stage).toBeTruthy();

    const tooLong = validateCaseForm({
      jurisdiction: 'Delhi',
      stage: 'Initial rule & authority verification',
      summaryNotes: 'x'.repeat(1205),
    });
    expect(tooLong.valid).toBe(false);
    expect(tooLong.fieldErrors.summaryNotes).toBeTruthy();

    const risky = assessPrivacyRisk({ summaryNotes: 'phone 9876543210' });
    expect(risky.hasSensitiveData).toBe(true);

    const workflow = resolveTransferWorkflow({
      originStateId: 'delhi',
      destinationStateId: 'maharashtra',
    });
    const values = {
      jurisdiction: 'Delhi — South District',
      stage: 'TC requested / awaiting school action',
      summaryNotes: 'Contact 9876543210 and Aadhaar 2345 6789 0123',
    };
    const packet = buildPreparationPacket(workflow, values, { 'rv-notice': true });
    expect(packet).toContain('SCOPE & DISCLAIMER');
    expect(packet).toContain('[x]');
    expect(packet).not.toContain('9876543210');
    expect(packet).not.toContain('2345 6789 0123');

    const json = buildJsonExportPayload(workflow, values, { 'rv-notice': true });
    expect(json.caseDetailsRedacted.summaryNotes).not.toContain('9876543210');
    expect(json.caseDetailsRedacted.summaryNotes).not.toContain('2345 6789 0123');
    expect(json.sources.length).toBeGreaterThan(0);
  });
});
