import crypto from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { buildSeedCatalog, REFERENCE_AS_OF_DATE } from './catalog.js';
import {
  computeRecordChecksum,
  detectConflicts,
  evaluateServiceInterruptionStatus,
  evaluateSourceHealth,
  ingestBatch,
  matchJurisdiction,
  sha256Hex,
  validateCrossEntityReferences,
  validateRecord,
  verifyDocumentChecksum,
} from './ingestion.js';

describe('ingestion, checksums, jurisdiction matching, and source health', () => {
  it('matches Node crypto FIPS 180-4 SHA-256 bit-for-bit', () => {
    const samples = [
      '',
      'abc',
      'industrial-estate-utility-accountability-map:#5632',
      'MIDC Chakan Phase II — Rising Main Valve Repair 2026-12-25',
      'unicode: महाराष्ट्र औद्योगिक विकास महामंडळ',
    ];
    for (const s of samples) {
      const expected = crypto.createHash('sha256').update(s, 'utf8').digest('hex');
      expect(sha256Hex(s)).toBe(expected);
    }
  });

  it('validates every seed catalog record, checksum, and cross-entity jurisdiction link', () => {
    const catalog = buildSeedCatalog();
    const allRecords = [
      ...catalog.authorities,
      ...catalog.locations,
      ...catalog.reportingPeriods,
      ...catalog.documents,
      ...catalog.assets,
    ];
    for (const rec of allRecords) {
      const res = validateRecord(rec);
      expect(res.ok, `Validation failed for ${rec.id}: ${res.errors.join('; ')}`).toBe(true);
      expect(verifyDocumentChecksum(rec).valid, `Checksum mismatch for ${rec.id}`).toBe(true);
    }

    const refAudit = validateCrossEntityReferences(catalog);
    expect(refAudit.ok, JSON.stringify(refAudit.issues)).toBe(true);
    expect(refAudit.summary.errorCount).toBe(0);
  });

  it('matches national, state, district, and estate jurisdiction codes accurately', () => {
    expect(matchJurisdiction('IN', 'IN-MH-PNQ-CHAKAN2').matches).toBe(true);
    expect(matchJurisdiction('IN-MH', 'IN-MH-PNQ-CHAKAN2').matches).toBe(true);
    expect(matchJurisdiction('IN-MH-PNQ', 'IN-MH-PNQ-BHOSARI').matches).toBe(true);
    expect(matchJurisdiction('IN-MH-PNQ-CHAKAN2', 'IN-MH-PNQ-CHAKAN2').scope).toBe('exact');
    expect(matchJurisdiction('IN-GJ', 'IN-MH-PNQ-CHAKAN2').matches).toBe(false);
    expect(matchJurisdiction('IN-MH-PNQ', 'IN-KA-BLR-PEENYA3').matches).toBe(false);
  });

  it('rejects forbidden private business data and out-of-scope fields at ingestion', () => {
    const catalog = buildSeedCatalog();
    const badRecord = {
      ...catalog.assets[0],
      id: 'asset-bad-private',
      gstin: '27AABCU9603R1ZM',
      legalEntitlement: 'approved',
      provenance: { ...catalog.assets[0].provenance, checksumSha256: '' },
    };
    const res = validateRecord(badRecord);
    expect(res.ok).toBe(false);
    expect(res.errors.join(' ')).toContain('gstin');
    expect(res.errors.join(' ')).toContain('legalEntitlement');
  });

  it('skips exact duplicates, rejects version reuse with mutated payload, and archives superseded versions', () => {
    const catalog = buildSeedCatalog();
    const existingDoc = catalog.documents.find((d) => d.id === 'doc-midc-chakan-roads-contract-v2');

    // 1. Exact duplicate skipped
    const dupRes = ingestBatch(catalog, [existingDoc]);
    expect(dupRes.report.skippedDuplicates).toHaveLength(1);
    expect(dupRes.report.inserted).toHaveLength(0);

    // 2. Mutated payload reusing same version rejected
    const mutated = {
      ...existingDoc,
      title: 'Mutated title reusing v2.0.0',
      provenance: { ...existingDoc.provenance, checksumSha256: '' },
    };
    const reuseRes = ingestBatch(catalog, [mutated]);
    expect(reuseRes.report.rejected).toHaveLength(1);
    expect(reuseRes.report.rejected[0].errors[0]).toContain('Version reuse rejected');

    // 3. Higher semver in same logicalSeriesId archives v2.0.0 into archivedHistory
    const upgraded = {
      ...existingDoc,
      id: 'doc-midc-chakan-roads-contract-v3',
      title: 'MIDC Chakan Phase II — Arterial Road Contract v2.1.0',
      contractSummary: { ...existingDoc.contractSummary, slaHours: 48 },
      provenance: {
        ...existingDoc.provenance,
        documentVersion: '2.1.0',
        lastVerifiedAt: '2026-12-25',
        retrievedAt: '2026-12-25T12:00:00Z',
        checksumSha256: '',
      },
    };
    const upgradeRes = ingestBatch(catalog, [upgraded]);
    expect(upgradeRes.report.updated).toHaveLength(1);
    const stored = upgradeRes.catalog.documents.find((d) => d.id === 'doc-midc-chakan-roads-contract-v3');
    expect(stored.archivedHistory.length).toBe(2);
    expect(stored.archivedHistory[0].id).toBe('doc-midc-chakan-roads-contract-v2');
    expect(stored.archivedHistory[0].supersededBy).toBe('doc-midc-chakan-roads-contract-v3');
  });

  it('detects active conflicts, stale/unavailable sources, and timestamped outage freshness', () => {
    const catalog = buildSeedCatalog();
    const conflicts = detectConflicts(catalog.documents);
    expect(conflicts.some((c) => c.groupKey === 'bhosari-drain-authority')).toBe(true);
    expect(conflicts.some((c) => c.groupKey === 'outage:asset-chakan-water')).toBe(true);

    const staleDoc = catalog.documents.find((d) => d.id === 'doc-kiadb-peenya-roads-stale');
    expect(evaluateSourceHealth(staleDoc, { asOfDate: REFERENCE_AS_OF_DATE }).status).toBe('stale');

    const withdrawnDoc = catalog.documents.find((d) => d.id === 'doc-peenya-withdrawal-notice');
    expect(evaluateSourceHealth(withdrawnDoc, { asOfDate: REFERENCE_AS_OF_DATE }).status).toBe('unavailable');

    const tampered = {
      ...staleDoc,
      provenance: { ...staleDoc.provenance, checksumSha256: '0'.repeat(64) },
    };
    expect(evaluateSourceHealth(tampered, { asOfDate: REFERENCE_AS_OF_DATE }).status).toBe('checksum_mismatch');

    const missingProv = { id: 'x', provenance: { sourceName: 'Only name' } };
    expect(evaluateSourceHealth(missingProv, { asOfDate: REFERENCE_AS_OF_DATE }).status).toBe('missing_provenance');

    // Outage freshness check
    const staleOutageAsset = {
      ...catalog.assets.find((a) => a.id === 'asset-chakan-water'),
      statusUpdatedAt: '2026-12-10T05:00:00Z',
    };
    const intStatus = evaluateServiceInterruptionStatus(staleOutageAsset, [], REFERENCE_AS_OF_DATE);
    expect(intStatus.isStale).toBe(true);
    expect(intStatus.flag).toBe('stale_outage_update');

    // Checksum helper determinism
    expect(computeRecordChecksum(staleDoc)).toBe(staleDoc.provenance.checksumSha256);
  });
});
