import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import {
  DATA_LAYERS,
  DOCUMENT_TYPES,
  RETRIEVAL_STATUSES,
  SCHEMA_VERSION,
  SOURCE_HEALTH_STATUSES,
} from './schemas.js';
import {
  computeRecordChecksum,
  evaluateSourceHealth,
  ingestBatch,
  matchJurisdiction,
  sha256Hex,
  validateCrossEntityReferences,
  validateIngestionRecord,
  verifyDocumentChecksum,
} from './ingestion.js';
import { CATALOG_REFERENCE_DATE, SEED_DATASET } from './catalog.js';

function makeValidDoc(overrides = {}) {
  return {
    entityType: 'document',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: DATA_LAYERS.OFFICIAL,
    id: 'doc-test-1',
    authorityId: 'auth-moc-in',
    programmeId: 'prog-cfpg-in',
    reportingPeriodId: 'rp-2026-27',
    documentType: DOCUMENT_TYPES.APPLICATION_NOTICE,
    logicalSeriesId: 'prog-cfpg-in:rp-2026-27:test_series',
    title: 'Test Official Notice',
    summary: 'Valid notice for unit test.',
    applicationDeadline: '2027-02-01',
    provenance: {
      sourceName: 'Ministry of Culture',
      sourceUrl: 'https://www.indiaculture.gov.in/notices',
      publishedAt: '2026-11-01',
      retrievedAt: '2026-11-02T10:00:00Z',
      lastVerifiedAt: '2026-12-10',
      documentVersion: '1.0.0',
      retrievalStatus: RETRIEVAL_STATUSES.ACTIVE,
      checksumSha256: null,
      supersededBy: null,
    },
    ...overrides,
  };
}

describe('culturalGrantExplorer ingestion, checksums, health & jurisdiction', () => {
  it('computes pure-JS SHA-256 matching Node crypto bit-for-bit', () => {
    const samples = [
      '',
      'abc',
      'Cultural grant disclosure #5633 — संस्कृति अनुदान',
      'a'.repeat(1024),
    ];
    samples.forEach((sample) => {
      const expected = createHash('sha256').update(sample, 'utf8').digest('hex');
      expect(sha256Hex(sample)).toBe(expected);
    });
  });

  it('validates official records and rejects non-gov URLs, bad date order, and forbidden keys', () => {
    const good = makeValidDoc();
    expect(validateIngestionRecord(good).valid).toBe(true);

    const badUrl = makeValidDoc({
      provenance: { ...makeValidDoc().provenance, sourceUrl: 'https://unofficial.example.com/doc' },
    });
    expect(validateIngestionRecord(badUrl).valid).toBe(false);

    const badOrder = makeValidDoc({
      provenance: {
        ...makeValidDoc().provenance,
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-01T10:00:00Z',
      },
    });
    expect(validateIngestionRecord(badOrder).errors.join(' ')).toContain('retrievedAt cannot precede');

    const withPii = makeValidDoc({ applicantName: 'Private Person', applicantRank: 1 });
    const piiRes = validateIngestionRecord(withPii);
    expect(piiRes.valid).toBe(false);
    expect(piiRes.errors.join(' ')).toContain('applicantName');
    expect(piiRes.errors.join(' ')).toContain('applicantRank');
  });

  it('verifies checksums and flags tampering via checksum_mismatch', () => {
    const doc = makeValidDoc();
    doc.provenance.checksumSha256 = computeRecordChecksum(doc);
    expect(verifyDocumentChecksum(doc).status).toBe('verified');
    expect(evaluateSourceHealth(doc, [doc], CATALOG_REFERENCE_DATE).status).toBe(
      SOURCE_HEALTH_STATUSES.HEALTHY
    );

    const tampered = { ...doc, title: 'Silently Altered Title' };
    expect(verifyDocumentChecksum(tampered).status).toBe('mismatch');
    expect(evaluateSourceHealth(tampered, [tampered], CATALOG_REFERENCE_DATE).status).toBe(
      SOURCE_HEALTH_STATUSES.CHECKSUM_MISMATCH
    );
  });

  it('detects exact duplicates, rejects version reuse, and archives superseded source updates', () => {
    const v1 = makeValidDoc();
    const first = ingestBatch(SEED_DATASET, [v1], { referenceDate: CATALOG_REFERENCE_DATE });
    expect(first.summary.acceptedCount).toBe(1);

    // Exact duplicate skipped
    const dup = ingestBatch(first.dataset, [v1], { referenceDate: CATALOG_REFERENCE_DATE });
    expect(dup.summary.duplicateCount).toBe(1);
    expect(dup.summary.acceptedCount).toBe(0);

    // Mutated payload reusing v1.0.0 rejected
    const mutatedSameVersion = makeValidDoc({ title: 'Changed Without Bump' });
    const reuse = ingestBatch(first.dataset, [mutatedSameVersion], {
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(reuse.summary.rejectedCount).toBe(1);
    expect(reuse.rejected[0].errors[0]).toContain('Version reuse conflict');

    // Valid v1.1.0 supersedes & archives v1.0.0
    const v2 = makeValidDoc({
      id: 'doc-test-2',
      title: 'Test Official Notice (Amended)',
      applicationDeadline: '2027-02-15',
      provenance: {
        ...v1.provenance,
        documentVersion: '1.1.0',
        publishedAt: '2026-12-12',
        retrievedAt: '2026-12-12T12:00:00Z',
        lastVerifiedAt: '2026-12-12',
      },
    });
    const upgrade = ingestBatch(first.dataset, [v2], { referenceDate: CATALOG_REFERENCE_DATE });
    expect(upgrade.summary.supersededCount).toBe(1);
    const activeDoc = upgrade.dataset.documents.find((d) => d.id === 'doc-test-2');
    expect(activeDoc.archivedHistory).toHaveLength(1);
    expect(activeDoc.archivedHistory[0].provenance.retrievalStatus).toBe(RETRIEVAL_STATUSES.ARCHIVED);
    expect(activeDoc.archivedHistory[0].provenance.supersededBy).toBe('doc-test-2');
  });

  it('classifies missing, conflicting, unavailable, stale, review-due-soon, and healthy records in priority order', () => {
    const docs = SEED_DATASET.documents;
    const statusOf = (id) =>
      evaluateSourceHealth(
        docs.find((d) => d.id === id),
        docs,
        CATALOG_REFERENCE_DATE
      ).status;

    expect(statusOf('doc-cfpg-criteria-2627-v110')).toBe(SOURCE_HEALTH_STATUSES.HEALTHY);
    expect(statusOf('doc-mh-notice-2627')).toBe(SOURCE_HEALTH_STATUSES.CONFLICTING);
    expect(statusOf('doc-mh-corrigendum-2627')).toBe(SOURCE_HEALTH_STATUSES.CONFLICTING);
    expect(statusOf('doc-up-criteria-2526')).toBe(SOURCE_HEALTH_STATUSES.STALE);
    expect(statusOf('doc-up-award-2526-unavailable')).toBe(SOURCE_HEALTH_STATUSES.UNAVAILABLE);
    expect(statusOf('doc-rj-notice-2627')).toBe(SOURCE_HEALTH_STATUSES.REVIEW_DUE_SOON);
    expect(statusOf('doc-rj-criteria-missing-prov')).toBe(SOURCE_HEALTH_STATUSES.MISSING_PROVENANCE);
  });

  it('matches national, state, and district jurisdictions and validates cross-entity references', () => {
    const locNational = SEED_DATASET.locations.find((l) => l.jurisdictionCode === 'IN');
    const locMh = SEED_DATASET.locations.find((l) => l.jurisdictionCode === 'IN-MH');
    const locPune = { id: 'loc-pune', jurisdictionCode: 'IN-MH', district: 'Pune' };

    expect(matchJurisdiction(locNational, { jurisdictionCode: 'IN-TN' }).matched).toBe(true);
    expect(matchJurisdiction(locNational, { jurisdictionCode: 'IN-TN', includeNational: false }).matched).toBe(false);
    expect(matchJurisdiction(locMh, { jurisdictionCode: 'IN-MH', district: 'Nagpur' }).level).toBe('state_wide');
    expect(matchJurisdiction(locPune, { jurisdictionCode: 'IN-MH', district: 'Pune' }).level).toBe('exact_district');
    expect(matchJurisdiction(locPune, { jurisdictionCode: 'IN-MH', district: 'Mumbai' }).matched).toBe(false);
    expect(matchJurisdiction(locMh, { jurisdictionCode: 'IN-KA' }).matched).toBe(false);

    expect(validateCrossEntityReferences(SEED_DATASET).valid).toBe(true);

    const broken = {
      ...SEED_DATASET,
      documents: [
        ...SEED_DATASET.documents,
        makeValidDoc({ id: 'doc-orphan', programmeId: 'prog-does-not-exist' }),
      ],
    };
    const brokenAudit = validateCrossEntityReferences(broken);
    expect(brokenAudit.valid).toBe(false);
    expect(brokenAudit.issues.some((i) => i.id === 'doc-orphan')).toBe(true);
  });
});
