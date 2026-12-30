import { describe, it, expect } from 'vitest';
import {
  buildHostelProfiles,
  buildSearchableTimeline,
  buildTraceabilityAudit,
  filterHostelProfiles,
} from './dashboardEngine.js';
import { SAMPLE_INGESTION_BATCHES, createInitialHostelDataset } from './dataset.js';
import { canonicalStringify, sha256Hex } from './hash.js';
import {
  buildEntityIndexes,
  detectRecordHealth,
  diffRecordVersions,
  ingestAuthorityBatch,
} from './ingestion.js';
import {
  CAPACITY_PUBLICATION_MODES,
  DEFAULT_REFERENCE_DATE,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  RECORD_STATES,
  RETRIEVAL_STATUSES,
  STATUS_CATEGORIES,
  formatCapacityDisplay,
  isOfficialGovUrl,
  matchJurisdiction,
  migrateDatasetSchema,
  parseIsoDate,
  validateAuthorityRecord,
  validateDocumentRecord,
  validateEffectivePeriod,
  validateFacilityRecord,
  validateJurisdictionRecord,
  validateProvenance,
  validateStatusRecord,
} from './schemas.js';

describe('hostelMaintenanceDisclosureDashboard schemas, jurisdiction, versions & ingestion (#5618)', () => {
  it('computes FIPS 180-4 SHA-256 digests and key-order-invariant canonical JSON', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(canonicalStringify({ b: 2, a: 1 })).toBe(canonicalStringify({ a: 1, b: 2 }));
  });

  it('validates all five core schemas and foreign-key integrity across the seed dataset', () => {
    const dataset = createInitialHostelDataset();
    const indexes = buildEntityIndexes(dataset);

    dataset.jurisdictions.forEach((j) => expect(validateJurisdictionRecord(j)).toEqual([]));
    dataset.authorities.forEach((a) => expect(validateAuthorityRecord(a, indexes)).toEqual([]));
    dataset.facilities.forEach((f) => expect(validateFacilityRecord(f, indexes)).toEqual([]));
    dataset.documents.forEach((d) => expect(validateDocumentRecord(d, indexes)).toEqual([]));
    dataset.statuses.forEach((s) => expect(validateStatusRecord(s, indexes)).toEqual([]));
  });

  it('rejects invalid calendar dates, reversed timestamps, and unsafe/non-official URLs', () => {
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('2026-02-28')).not.toBeNull();

    expect(
      validateEffectivePeriod({ effectiveFrom: '2026-12-10', effectiveTo: '2026-12-01' }),
    ).toContain('effectivePeriod.effectiveTo cannot precede effectivePeriod.effectiveFrom');

    expect(isOfficialGovUrl('https://socialwelfareup.upsdc.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('https://jansunwai.up.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('http://socialjustice.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@socialjustice.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://fakegov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://evil.gov.in.example.com/')).toBe(false);

    const badProv = validateProvenance({
      sourceName: 'Test',
      sourceUrl: 'https://example.com',
      referenceNumber: 'REF-1',
      documentVersion: 'bad',
      publishedAt: '2026-12-10T10:00:00Z',
      retrievedAt: '2026-12-05T10:00:00Z',
      lastVerifiedDate: '2026-12-01',
    });
    expect(badProv.length).toBeGreaterThanOrEqual(4);
  });

  it('migrates legacy v0.9.0 datasets forward to v1.0.0 and rejects unsupported versions', () => {
    const migrated = migrateDatasetSchema({
      schemaVersion: '0.9.0',
      jurisdictions: [{ id: 'j1', label: 'UP - Lucknow', level: 'district', stateCode: 'UP', district: 'Lucknow' }],
      documents: [{ id: 'd1', effectiveFrom: '2026-01-01', provenance: { publishedAt: '2026-01-01' } }],
      statuses: [{ id: 's1', category: STATUS_CATEGORIES.OCCUPANCY, effectiveFrom: '2026-01-01' }],
    });
    expect(migrated.schemaVersion).toBe('1.0.0');
    expect(migrated.migratedFrom).toBe('0.9.0');
    expect(migrated.documents[0].archivedHistory).toEqual([]);
    expect(migrated.documents[0].effectivePeriod.effectiveFrom).toBe('2026-01-01');
    expect(migrated.statuses[0].publicationMode).toBe(CAPACITY_PUBLICATION_MODES.POLICY_RULE_ONLY);
    expect(() => migrateDatasetSchema({ schemaVersion: '9.9.9' })).toThrow(/Unsupported/);
  });

  it('enforces strict jurisdiction matching across central, state, district, and local_body levels', () => {
    const central = { level: 'central', stateCode: 'IN', coveredStateCodes: ['UP', 'MH'] };
    const state = { level: 'state', stateCode: 'UP', coveredDistricts: ['Lucknow', 'Kanpur Nagar'] };
    const district = { level: 'district', stateCode: 'UP', district: 'Lucknow', localBodyOrBlock: 'Lucknow Nagar Nigam' };

    expect(matchJurisdiction(central, { stateCode: 'UP' })).toBe(true);
    expect(matchJurisdiction(central, { stateCode: 'TN' })).toBe(false);
    expect(matchJurisdiction(central, { stateCode: 'UP', district: 'Lucknow' })).toBe(false);

    expect(matchJurisdiction(state, { stateCode: 'up', district: '  kanpur  nagar ' })).toBe(true);
    expect(matchJurisdiction(state, { stateCode: 'UP', district: 'Varanasi' })).toBe(false);

    expect(matchJurisdiction(district, { stateCode: 'UP', district: 'lucknow' })).toBe(true);
    expect(matchJurisdiction(district, { stateCode: 'UP', district: 'Varanasi' })).toBe(false);
    expect(matchJurisdiction(district, { stateCode: 'MH', district: 'Lucknow' })).toBe(false);
    expect(matchJurisdiction(district, { localBody: 'Lucknow Nagar Nigam' })).toBe(true);
    expect(matchJurisdiction(district, { localBody: 'Other Body' })).toBe(false);
  });

  it('never represents capacity as live unless an authority publishes a verified, current live feed', () => {
    // Policy rule only
    expect(
      formatCapacityDisplay(
        {
          publicationMode: CAPACITY_PUBLICATION_MODES.POLICY_RULE_ONLY,
          sanctionedCapacity: 120,
          authorityPublishesLiveCapacity: false,
        },
        RECORD_STATES.PUBLISHED,
      ).isLive,
    ).toBe(false);

    // Periodic snapshot
    const snapshot = formatCapacityDisplay(
      {
        publicationMode: CAPACITY_PUBLICATION_MODES.PERIODIC_SNAPSHOT,
        sanctionedCapacity: 100,
        reportedOccupiedBeds: 92,
        snapshotAsOfDate: '2026-11-20',
      },
      RECORD_STATES.PUBLISHED,
    );
    expect(snapshot.isLive).toBe(false);
    expect(snapshot.liveBadgeText).toContain('Not Live');

    // Live claim WITHOUT official HTTPS liveFeedUrl -> withheld
    expect(
      formatCapacityDisplay(
        {
          publicationMode: CAPACITY_PUBLICATION_MODES.LIVE_AUTHORITY_FEED,
          authorityPublishesLiveCapacity: true,
          liveFeedUrl: 'https://thirdparty.example.com/live',
          sanctionedCapacity: 100,
          reportedOccupiedBeds: 80,
        },
        RECORD_STATES.PUBLISHED,
      ).isLive,
    ).toBe(false);

    // Live claim on STALE or CONFLICTING record -> withheld
    expect(
      formatCapacityDisplay(
        {
          publicationMode: CAPACITY_PUBLICATION_MODES.LIVE_AUTHORITY_FEED,
          authorityPublishesLiveCapacity: true,
          liveFeedUrl: 'https://socialwelfareup.upsdc.gov.in/live-feed',
          sanctionedCapacity: 100,
          reportedOccupiedBeds: 80,
        },
        RECORD_STATES.STALE,
      ).isLive,
    ).toBe(false);

    expect(
      formatCapacityDisplay(
        {
          publicationMode: CAPACITY_PUBLICATION_MODES.LIVE_AUTHORITY_FEED,
          authorityPublishesLiveCapacity: true,
          liveFeedUrl: 'https://socialwelfareup.upsdc.gov.in/live-feed',
          sanctionedCapacity: 100,
          reportedOccupiedBeds: 80,
        },
        RECORD_STATES.CONFLICTING,
      ).isLive,
    ).toBe(false);

    // Valid authority-published live feed -> allowed
    const liveOk = formatCapacityDisplay(
      {
        publicationMode: CAPACITY_PUBLICATION_MODES.LIVE_AUTHORITY_FEED,
        authorityPublishesLiveCapacity: true,
        liveFeedUrl: 'https://socialwelfareup.upsdc.gov.in/live-feed',
        sanctionedCapacity: 100,
        reportedOccupiedBeds: 74,
        provenance: { retrievedAt: '2026-12-30T10:00:00Z' },
      },
      RECORD_STATES.PUBLISHED,
    );
    expect(liveOk.isLive).toBe(true);
    expect(liveOk.liveBadgeText).toBe('Authority Live Feed');
  });

  it('compares document versions accurately with field-level diffs', () => {
    const dataset = createInitialHostelDataset();
    const lkoDoc = dataset.documents.find((d) => d.id === 'doc-lko-occ-v2-1');
    const v1 = lkoDoc.archivedHistory[0];
    const v2 = lkoDoc.archivedHistory[1];

    const diff12 = diffRecordVersions(v1, v2);
    expect(diff12.olderVersion).toBe('1.0.0');
    expect(diff12.newerVersion).toBe('2.0.0');
    expect(diff12.changes.find((c) => c.field === 'sanctionedCapacity')).toMatchObject({
      changeType: 'changed',
      before: '100',
      after: '120',
    });

    const diffSame = diffRecordVersions(lkoDoc, lkoDoc);
    expect(diffSame.changes).toEqual([]);
  });

  it('handles deduplication, immutable version collisions, regressions, archival updates, and validation guards during ingestion', () => {
    const dataset = createInitialHostelDataset();

    // 1. Duplicate + valid v2.2.0 update (dryRun first, then commit)
    const updateBatch = SAMPLE_INGESTION_BATCHES[0].buildEntries(dataset);
    const dryRes = ingestAuthorityBatch(dataset, updateBatch, {
      referenceDate: DEFAULT_REFERENCE_DATE,
      dryRun: true,
    });
    expect(dryRes.summary.skippedDuplicate).toBe(1);
    expect(dryRes.summary.updatedNewVersion).toBe(1);
    expect(dryRes.nextDataset.documents.find((d) => d.id === 'doc-lko-occ-v2-2')).toBeUndefined();

    const appliedRes = ingestAuthorityBatch(dataset, updateBatch, {
      referenceDate: DEFAULT_REFERENCE_DATE,
      dryRun: false,
    });
    const newActive = appliedRes.nextDataset.documents.find(
      (d) => d.logicalSeriesId === 'series-lko-occupancy-policy',
    );
    expect(newActive.id).toBe('doc-lko-occ-v2-2');
    expect(newActive.provenance.documentVersion).toBe('2.2.0');
    expect(newActive.archivedHistory).toHaveLength(3);
    expect(newActive.archivedHistory[2].provenance.retrievalStatus).toBe(RETRIEVAL_STATUSES.ARCHIVED);
    expect(newActive.archivedHistory[2].provenance.supersededBy).toBe('doc-lko-occ-v2-2');

    // 2. Collision + regression
    const colBatch = SAMPLE_INGESTION_BATCHES[1].buildEntries(dataset);
    const colRes = ingestAuthorityBatch(dataset, colBatch, { referenceDate: DEFAULT_REFERENCE_DATE });
    expect(colRes.summary.rejectedCollision).toBe(1);
    expect(colRes.summary.rejectedRegression).toBe(1);

    // 3. Invalid URL + jurisdiction mismatch + embedded PII
    const badBatch = SAMPLE_INGESTION_BATCHES[2].buildEntries(dataset);
    const badRes = ingestAuthorityBatch(dataset, badBatch, { referenceDate: DEFAULT_REFERENCE_DATE });
    expect(badRes.summary.rejectedValidation).toBe(2);
    expect(badRes.decisions[1].errors.join(' ')).toContain('Jurisdiction mismatch');
    expect(badRes.decisions[1].errors.join(' ')).toContain('Privacy guard');

    // 4. Cross-source conflict detection for a new status series + stale detection
    const conflictRes = ingestAuthorityBatch(dataset, [
      {
        entityType: ENTITY_TYPES.STATUS,
        record: {
          id: 'st-lko-occ-alt',
          logicalSeriesId: 'st-series-lko-occ-alt-circular',
          category: STATUS_CATEGORIES.OCCUPANCY,
          facilityId: 'fac-up-lko-01',
          authorityId: 'auth-up-swd',
          jurisdictionId: 'jur-up-lko',
          title: 'Conflicting Lucknow Occupancy Circular',
          statusValue: 'policy_rule_only',
          sanctionedCapacity: 95,
          publicationMode: CAPACITY_PUBLICATION_MODES.POLICY_RULE_ONLY,
          supportingDocumentIds: ['doc-lko-occ-v2-1'],
          effectivePeriod: { label: 'AY 2026-27', effectiveFrom: '2026-12-01', effectiveTo: '2027-06-30' },
          provenance: {
            sourceName: 'UP Social Welfare Alt Circular',
            sourceUrl: 'https://socialwelfareup.upsdc.gov.in/',
            referenceNumber: 'UPSWD/LKO/ALT-99',
            publishedAt: '2026-08-01T10:00:00Z',
            retrievedAt: '2026-08-02T10:00:00Z',
            lastVerifiedDate: '2026-08-02',
            documentVersion: '1.0.0',
            retrievalStatus: RETRIEVAL_STATUSES.VERIFIED,
          },
        },
      },
    ], { referenceDate: DEFAULT_REFERENCE_DATE });
    expect(conflictRes.summary.conflictsDetected).toBe(1);
    expect(conflictRes.summary.staleWarnings).toBe(1);
    expect(conflictRes.decisions[0].outcome).toBe('conflict_detected');
  });

  it('enforces explicit source-health precedence and derived advisory suppression', () => {
    const dataset = createInitialHostelDataset();
    const indexes = buildEntityIndexes(dataset);

    expect(
      detectRecordHealth(
        {
          id: 'x',
          provenance: {
            sourceUrl: 'https://bad.example.com',
            lastVerifiedDate: '2026-12-28',
            documentVersion: '1.0.0',
          },
        },
        { referenceDate: DEFAULT_REFERENCE_DATE, indexes },
      ).state,
    ).toBe(RECORD_STATES.MISSING_PROVENANCE);

    expect(
      detectRecordHealth(
        {
          id: 'x',
          provenance: {
            sourceUrl: 'https://socialjustice.gov.in/',
            lastVerifiedDate: '2026-10-15',
            documentVersion: '1.0.0',
            retrievalStatus: RETRIEVAL_STATUSES.VERIFIED,
          },
        },
        { referenceDate: DEFAULT_REFERENCE_DATE, indexes },
      ).state,
    ).toBe(RECORD_STATES.REVIEW_DUE_SOON);

    expect(
      detectRecordHealth(
        {
          id: 'x',
          effectivePeriod: { effectiveFrom: '2026-01-01', effectiveTo: '2026-09-30' },
          provenance: {
            sourceUrl: 'https://socialjustice.gov.in/',
            lastVerifiedDate: '2026-12-29',
            documentVersion: '1.0.0',
            retrievalStatus: RETRIEVAL_STATUSES.VERIFIED,
          },
        },
        { referenceDate: DEFAULT_REFERENCE_DATE, indexes },
      ).state,
    ).toBe(RECORD_STATES.STALE);

    // Check full profiles derived suppression & traceability
    const profiles = buildHostelProfiles(dataset, DEFAULT_REFERENCE_DATE);
    const chennai = profiles.find((p) => p.facility.id === 'fac-tn-che-01');
    const varanasi = profiles.find((p) => p.facility.id === 'fac-up-vns-01');
    const jaipur = profiles.find((p) => p.facility.id === 'fac-rj-jpr-01');

    expect(chennai.recordState).toBe(RECORD_STATES.CONFLICTING);
    expect(chennai.derived.disclosureCompletenessPct).toBeNull();
    expect(chennai.conflicts).toHaveLength(2);
    expect(varanasi.recordState).toBe(RECORD_STATES.STALE);
    expect(jaipur.recordState).toBe(RECORD_STATES.UNAVAILABLE);
    expect(jaipur.derived.disclosureCompletenessPct).toBeNull();

    const audit = buildTraceabilityAudit(dataset, DEFAULT_REFERENCE_DATE);
    expect(audit.traceabilityPct).toBe(100);
    expect(audit.liveCapacityFeedsCount).toBe(0);
    expect(audit.conflictingCount).toBe(1);
    expect(audit.staleCount).toBe(1);
    expect(audit.unavailableCount).toBe(1);

    // Search & timeline separation
    expect(filterHostelProfiles(profiles, { search: 'generator' })).toHaveLength(1);
    const timelineNoObs = buildSearchableTimeline(dataset, {
      includeUserObservations: false,
      userObservations: [{ id: 'obs-1', facilityId: 'fac-up-lko-01', category: 'maintenance_gap', summary: 'Note', observedDate: '2026-12-29' }],
    });
    expect(timelineNoObs.some((ev) => ev.layer === 'user_observation')).toBe(false);

    const timelineWithObs = buildSearchableTimeline(dataset, {
      includeUserObservations: true,
      userObservations: [{ id: 'obs-1', facilityId: 'fac-up-lko-01', category: 'maintenance_gap', summary: 'Note', observedDate: '2026-12-29' }],
    });
    expect(timelineWithObs.some((ev) => ev.layer === 'user_observation' && ev.verifiedOfficial === false)).toBe(true);

    // Sanity check unused import warning prevention via document type constant
    expect(DOCUMENT_TYPES.OCCUPANCY_POLICY).toBe('occupancy_policy');
  });
});
