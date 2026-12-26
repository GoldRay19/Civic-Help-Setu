import { describe, expect, it } from 'vitest';
import {
  INITIAL_AUTHORITIES,
  INITIAL_DOCUMENTS,
  INITIAL_LOCATIONS,
  INITIAL_PROGRAMMES,
  INITIAL_REPORTING_PERIODS,
  REFERENCE_DATE,
} from './catalog.js';
import {
  computeContentFingerprint,
  detectContradictions,
  evaluateSourceHealth,
  ingestBatch,
  validateRecord,
  verifyAuthorityJurisdiction,
} from './ingestion.js';
import { CURRENT_SCHEMA_VERSION, DATA_LAYERS } from './schemas.js';

describe('ingestion, source updates, integrity & jurisdiction (#5628)', () => {
  const authorityMap = new Map(INITIAL_AUTHORITIES.map((a) => [a.id, a]));
  const locationMap = new Map(INITIAL_LOCATIONS.map((l) => [l.id, l]));

  it('validates every seeded catalog entity without data integrity errors', () => {
    for (const auth of INITIAL_AUTHORITIES) {
      expect(validateRecord(auth).valid).toBe(true);
    }
    for (const loc of INITIAL_LOCATIONS) {
      expect(validateRecord(loc).valid).toBe(true);
    }
    for (const rp of INITIAL_REPORTING_PERIODS) {
      expect(validateRecord(rp).valid).toBe(true);
    }
    for (const prog of INITIAL_PROGRAMMES) {
      expect(validateRecord(prog, { authorityMap, locationMap }).valid).toBe(true);
    }
    for (const doc of INITIAL_DOCUMENTS) {
      expect(validateRecord(doc, { authorityMap, locationMap }).valid).toBe(true);
    }
  });

  it('rejects records containing personal candidate data keys or embedded PII text', () => {
    const withPiiKey = {
      ...INITIAL_DOCUMENTS[0],
      id: 'doc-bad-pii-key',
      candidateName: 'Sample Person',
      rollNumber: '123456',
    };
    const res1 = validateRecord(withPiiKey);
    expect(res1.valid).toBe(false);
    expect(res1.errors.some((e) => e.includes('Forbidden PII'))).toBe(true);

    const withPiiText = {
      ...INITIAL_DOCUMENTS[0],
      id: 'doc-bad-pii-text',
      summary: 'Contact applicant at student@example.org or phone 9876543210.',
    };
    const res2 = validateRecord(withPiiText);
    expect(res2.valid).toBe(false);
    expect(res2.errors.some((e) => e.includes('personal candidate data'))).toBe(true);
  });

  it('rejects out-of-scope certification keys and non-official HTTPS URLs', () => {
    const badScope = {
      ...INITIAL_PROGRAMMES[0],
      id: 'prog-bad-scope',
      officialCertification: true,
    };
    expect(validateRecord(badScope).valid).toBe(false);

    const badUrl = {
      ...INITIAL_DOCUMENTS[0],
      id: 'doc-bad-url',
      provenance: {
        ...INITIAL_DOCUMENTS[0].provenance,
        sourceUrl: 'https://unofficial-blog.example.com/notice',
      },
    };
    expect(validateRecord(badUrl).valid).toBe(false);
  });

  it('rejects invalid SHA-256 checksums and invalid timestamp ordering', () => {
    const badChecksum = {
      ...INITIAL_DOCUMENTS[0],
      id: 'doc-bad-hash',
      provenance: {
        ...INITIAL_DOCUMENTS[0].provenance,
        checksumSha256: 'not-a-sha256',
      },
    };
    expect(validateRecord(badChecksum).valid).toBe(false);

    const badTime = {
      ...INITIAL_DOCUMENTS[0],
      id: 'doc-bad-time',
      provenance: {
        ...INITIAL_DOCUMENTS[0].provenance,
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-10T00:00:00Z',
      },
    };
    expect(validateRecord(badTime).valid).toBe(false);
  });

  it('enforces authority-to-location jurisdiction matching on ingestion', () => {
    const rjAuth = authorityMap.get('auth-rj-rpsc');
    const mhLoc = locationMap.get('loc-mh-pune-gsc');
    expect(verifyAuthorityJurisdiction(rjAuth, mhLoc).valid).toBe(false);

    const crossStateDoc = {
      ...INITIAL_DOCUMENTS[0],
      id: 'doc-cross-state',
      issuerAuthorityId: 'auth-rj-rpsc',
      locationId: 'loc-mh-pune-gsc',
      provenance: {
        ...INITIAL_DOCUMENTS[0].provenance,
        sourceUrl: 'https://rpsc.rajasthan.gov.in/advertisements/cross-state',
      },
    };
    const res = validateRecord(crossStateDoc, { authorityMap, locationMap });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('jurisdiction'))).toBe(true);
  });

  it('deduplicates exact duplicates, rejects mutated same-version payloads, and archives superseded versions', () => {
    const base = {
      id: 'doc-series-test-v1',
      entityType: 'document',
      logicalSeriesId: 'series-update-test',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      programmeId: 'prog-ka-mysuru-cs',
      locationId: 'loc-ka-mysuru-gfgc',
      reportingPeriodId: 'rp-2026-ka-mysuru',
      issuerAuthorityId: 'auth-ka-dce',
      stageType: 'advertisement',
      documentNumber: 'DCE/KA/TEST-01',
      title: 'Test Notice v1',
      summary: 'Initial notice.',
      reportedVacancies: 5,
      provenance: {
        sourceName: 'Department of Collegiate Education, Karnataka',
        sourceUrl: 'https://dce.karnataka.gov.in/notifications/test-01',
        publishedAt: '2026-12-01',
        retrievedAt: '2026-12-02T10:00:00Z',
        reviewedAt: '2026-12-02',
        documentVersion: '1.0.0',
        retrievalStatus: 'current',
        supersededBy: null,
        checksumSha256: 'a'.repeat(64),
        checksumStatus: 'verified',
      },
    };

    const mutatedSameVersion = {
      ...base,
      reportedVacancies: 9,
      summary: 'Tampered payload reusing version 1.0.0',
    };

    const bumpedV2 = {
      ...base,
      id: 'doc-series-test-v2',
      stageType: 'corrigendum',
      title: 'Test Corrigendum v2',
      reportedVacancies: 7,
      provenance: {
        ...base.provenance,
        documentVersion: '1.1.0',
        publishedAt: '2026-12-10',
        retrievedAt: '2026-12-11T10:00:00Z',
        reviewedAt: '2026-12-11',
        checksumSha256: 'b'.repeat(64),
      },
    };

    expect(computeContentFingerprint(base)).not.toBe(computeContentFingerprint(mutatedSameVersion));

    const run1 = ingestBatch([], [base], { authorityMap, locationMap });
    expect(run1.report.inserted).toHaveLength(1);

    const runDup = ingestBatch(run1.records, [base], { authorityMap, locationMap });
    expect(runDup.report.duplicates).toHaveLength(1);
    expect(runDup.report.inserted).toHaveLength(0);

    const runTamper = ingestBatch(run1.records, [mutatedSameVersion], { authorityMap, locationMap });
    expect(runTamper.report.rejected).toHaveLength(1);

    const runUpdate = ingestBatch(run1.records, [bumpedV2], { authorityMap, locationMap });
    expect(runUpdate.report.updated).toHaveLength(1);
    const active = runUpdate.records[0];
    expect(active.provenance.documentVersion).toBe('1.1.0');
    expect(active.archivedHistory).toHaveLength(1);
    expect(active.archivedHistory[0].provenance.retrievalStatus).toBe('archived');
    expect(active.archivedHistory[0].provenance.supersededBy).toBe('doc-series-test-v2@1.1.0');
  });

  it('evaluates source health in strict priority order', () => {
    const missing = {
      ...INITIAL_DOCUMENTS.find((d) => d.id === 'doc-ngp-unreviewed'),
    };
    expect(evaluateSourceHealth(missing, { referenceDate: REFERENCE_DATE }).status).toBe('missing_provenance');

    const conflict = evaluateSourceHealth(INITIAL_DOCUMENTS[1], {
      referenceDate: REFERENCE_DATE,
      hasConflict: true,
    });
    expect(conflict.status).toBe('conflicting');

    const unavailable = INITIAL_DOCUMENTS.find((d) => d.id === 'doc-mdu-adv-unavailable');
    expect(evaluateSourceHealth(unavailable, { referenceDate: REFERENCE_DATE }).status).toBe('unavailable');

    const stale = INITIAL_DOCUMENTS.find((d) => d.id === 'doc-lko-adv-stale');
    expect(evaluateSourceHealth(stale, { referenceDate: REFERENCE_DATE }).status).toBe('stale');

    const dueSoon = INITIAL_DOCUMENTS.find((d) => d.id === 'doc-ngp-adv');
    expect(evaluateSourceHealth(dueSoon, { referenceDate: REFERENCE_DATE }).status).toBe('review_due_soon');

    const healthy = INITIAL_DOCUMENTS.find((d) => d.id === 'doc-pune-sel');
    expect(evaluateSourceHealth(healthy, { referenceDate: REFERENCE_DATE }).status).toBe('healthy');
  });

  it('detects Jaipur conflicting official notices side-by-side without auto-resolution', () => {
    const conflicts = detectContradictions({
      programmes: INITIAL_PROGRAMMES,
      documents: INITIAL_DOCUMENTS,
      authorities: INITIAL_AUTHORITIES,
      locations: INITIAL_LOCATIONS,
      reportingPeriods: INITIAL_REPORTING_PERIODS,
    });
    const jaipurConflicts = conflicts.filter((c) => c.programmeId === 'prog-rj-jaipur-econ');
    expect(jaipurConflicts.length).toBeGreaterThanOrEqual(2);
    expect(jaipurConflicts.some((c) => c.category === 'vacancy_count_conflict')).toBe(true);
    expect(jaipurConflicts.some((c) => c.category === 'application_window_conflict')).toBe(true);
    for (const c of jaipurConflicts) {
      expect(c.dataLayer).toBe(DATA_LAYERS.DERIVED);
      expect(c.isOfficialDecision).toBe(false);
      expect(c.resolutionState).toBe('unresolved_side_by_side');
    }
  });
});
