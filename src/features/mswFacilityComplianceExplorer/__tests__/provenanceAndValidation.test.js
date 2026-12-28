import { describe, expect, it } from 'vitest';
import {
  buildChronologicalHistory,
  evaluateSourceFreshness,
  hasProhibitedPersonalData,
  redactTextForPublicView,
  validateComplianceRecord,
  validateEvidenceUpload,
  validateRecordCollectionIntegrity,
} from '../provenanceAndValidation.js';
import { DISCLOSURE_RECORDS } from '../catalog.js';
import {
  CONFLICTING_SOURCES_FIXTURE,
  DATE_EDGE_CASE_FIXTURES,
  DUPLICATE_RECORDS_FIXTURE,
  INVALID_UPLOADS_FIXTURE,
  MISSING_FIELDS_FIXTURE,
  STALE_SOURCE_FIXTURE,
} from '../__fixtures__/complianceFixtures.js';
import { KNOWLEDGE_LAYERS, RECORD_STATUSES, RELATIONSHIP_TYPES } from '../constants.js';

describe('MSW facility provenance, validation, freshness & upload safety (#5234)', () => {
  it('validates the full bundled catalog without duplicate IDs, cycles, or PII', () => {
    const integrity = validateRecordCollectionIntegrity(DISCLOSURE_RECORDS);
    expect(integrity.duplicateIds).toEqual([]);
    expect(integrity.cycles).toEqual([]);
    expect(integrity.valid).toBe(true);
  });

  it('flags stale sources, conflicting sources, duplicate records, and missing fields accurately', () => {
    const staleRes = evaluateSourceFreshness({
      publicationDate: STALE_SOURCE_FIXTURE.publicationDate,
      lastVerifiedDate: STALE_SOURCE_FIXTURE.lastVerifiedDate,
      referenceDate: '2026-12-28',
    });
    expect(staleRes.status).toBe(RECORD_STATUSES.STALE);
    expect(staleRes.isStale).toBe(true);
    expect(staleRes.isViolation).toBe(false);

    const conflictIntegrity = validateRecordCollectionIntegrity(CONFLICTING_SOURCES_FIXTURE);
    expect(conflictIntegrity.valid).toBe(true);
    expect(CONFLICTING_SOURCES_FIXTURE.every((r) => r.hasConflict)).toBe(true);

    const dupIntegrity = validateRecordCollectionIntegrity(DUPLICATE_RECORDS_FIXTURE);
    expect(dupIntegrity.valid).toBe(false);
    expect(dupIntegrity.duplicateIds).toContain('fix-dup-01');

    const missingValidation = validateComplianceRecord(MISSING_FIELDS_FIXTURE);
    expect(missingValidation.valid).toBe(false);
    expect(missingValidation.errors.length).toBeGreaterThanOrEqual(4);

    const missingFreshness = evaluateSourceFreshness({ hasMissingFields: true });
    expect(missingFreshness.status).toBe(RECORD_STATUSES.MISSING_DISCLOSURE);
    expect(missingFreshness.isViolation).toBe(false);
  });

  it('rejects reversed publication/verification dates and superseding cycles while preserving version history', () => {
    const revDateRes = validateComplianceRecord(DATE_EDGE_CASE_FIXTURES.reversedVerification);
    expect(revDateRes.valid).toBe(false);
    expect(revDateRes.errors.some((e) => e.includes('lastVerifiedDate'))).toBe(true);

    const cyclic = [
      {
        ...DISCLOSURE_RECORDS[0],
        id: 'cyc-a',
        relationships: [{ type: RELATIONSHIP_TYPES.SUPERSEDES, targetRecordId: 'cyc-b' }],
      },
      {
        ...DISCLOSURE_RECORDS[0],
        id: 'cyc-b',
        relationships: [{ type: RELATIONSHIP_TYPES.SUPERSEDES, targetRecordId: 'cyc-a' }],
      },
    ];
    const cycleRes = validateRecordCollectionIntegrity(cyclic);
    expect(cycleRes.cycles.length).toBeGreaterThan(0);
    expect(cycleRes.valid).toBe(false);

    const ctoV2 = DISCLOSURE_RECORDS.find((r) => r.id === 'rec-pmc-cto-v2');
    const history = buildChronologicalHistory(ctoV2, DISCLOSURE_RECORDS);
    expect(history.some((h) => h.superseded === true)).toBe(true);
    expect(history.some((h) => h.superseded === false)).toBe(true);
  });

  it('prevents non-official observations from masquerading as official verified facts', () => {
    const spoofed = {
      id: 'comm-spoof',
      version: 1,
      facilityId: 'fac-mh-pmc-hadapsar',
      recordType: 'environmental_monitoring',
      status: RECORD_STATUSES.UNVERIFIED,
      knowledgeLayer: KNOWLEDGE_LAYERS.COMMUNITY,
      verifiedOfficial: true,
      jurisdiction: { state: 'Maharashtra', ulbName: 'PMC' },
      responsibleAuthority: { name: 'Resident' },
    };
    const res = validateComplianceRecord(spoofed);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('verifiedOfficial'))).toBe(true);
  });

  it('rejects all invalid uploads and accepts safe PDF/JPEG/PNG with private metadata only', () => {
    for (const [key, file] of Object.entries(INVALID_UPLOADS_FIXTURE)) {
      const check = validateEvidenceUpload(file);
      expect(check.valid, `expected invalid upload ${key} to fail`).toBe(false);
    }

    const validPdf = validateEvidenceUpload({
      name: 'spcb-cto-extract.pdf',
      type: 'application/pdf',
      size: 204800,
      bytesPrefix: [0x25, 0x50, 0x44, 0x46],
      exifStrippedConfirmed: true,
    });
    expect(validPdf.valid).toBe(true);
    expect(validPdf.sanitizedMetadata.privateByDefault).toBe(true);
    expect(validPdf.sanitizedMetadata.rawBytesPersisted).toBe(false);
  });

  it('detects and redacts personal identifiers, financial details, and secrets', () => {
    const sample = 'Call +91 9876543210 or email citizen@example.org Aadhaar 5544 3322 1100 PAN ABCDE1234F UPI user@okaxis';
    expect(hasProhibitedPersonalData(sample)).toBe(true);
    const redacted = redactTextForPublicView(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.org');
    expect(redacted).not.toContain('5544 3322 1100');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('user@okaxis');
  });
});
