import { describe, expect, it } from 'vitest';
import {
  buildAccountabilitySummary,
  deduplicateSourceRecords,
  evaluateSourceFreshness,
  getStormwaterCatalog,
  mapWorkflowToAuthorities,
  scanForProhibitedPii,
  searchStormwaterSources,
  validateCorrectionPayload,
  validateEvidenceMetadata,
  validateReviewTransition,
  validateSourceRecord,
} from './stormwaterAccountabilityEngine.js';
import { STORMWATER_SOURCE_CATALOG } from '../data/stormwaterSourceCatalog.js';
import { STORMWATER_EDGE_FIXTURES } from '../data/stormwaterSourceFixtures.js';

const FIXED_NOW = new Date('2026-12-25T05:00:00Z');

describe('stormwaterAccountabilityEngine (#4306)', () => {
  it('validates every record in the bundled multi-state catalog cleanly', () => {
    for (const record of STORMWATER_SOURCE_CATALOG) {
      const result = validateSourceRecord(record, { now: FIXED_NOW });
      expect(result.valid, `Record ${record.id} failed: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects missing fields, invalid dates, future dates, and unsafe URLs using fixtures', () => {
    const missing = validateSourceRecord(STORMWATER_EDGE_FIXTURES.missingFieldsRecord, { now: FIXED_NOW });
    expect(missing.valid).toBe(false);
    expect(missing.errors.length).toBeGreaterThanOrEqual(4);

    const badDate = validateSourceRecord(STORMWATER_EDGE_FIXTURES.invalidDateRecord, { now: FIXED_NOW });
    expect(badDate.valid).toBe(false);
    expect(badDate.errors.some((e) => e.includes('publicationDate'))).toBe(true);
    expect(badDate.errors.some((e) => e.includes('lastVerifiedDate'))).toBe(true);

    const badUrl = validateSourceRecord(STORMWATER_EDGE_FIXTURES.unsafeUrlRecord, { now: FIXED_NOW });
    expect(badUrl.valid).toBe(false);
    expect(badUrl.errors.some((e) => e.includes('https://'))).toBe(true);
  });

  it('deduplicates records by stable ID during imports/refreshes', () => {
    const result = deduplicateSourceRecords(STORMWATER_EDGE_FIXTURES.duplicateBatch);
    expect(result.unique).toHaveLength(2);
    expect(result.duplicateCount).toBe(1);
    expect(result.duplicates[0].id).toBe('FIX-DUP-007');
  });

  it('flags stale live rainfall alerts and blocks them from appearing as current verified facts', () => {
    const freshness = evaluateSourceFreshness(STORMWATER_EDGE_FIXTURES.staleLiveAlertRecord, {
      now: FIXED_NOW,
    });
    expect(freshness.isStale).toBe(true);
    expect(freshness.blockedFromVerifiedFact).toBe(true);
    expect(freshness.effectiveVerificationStatus).toBe('unverified');

    const catalog = getStormwaterCatalog({
      records: [STORMWATER_EDGE_FIXTURES.staleLiveAlertRecord],
      now: FIXED_NOW,
    });
    expect(catalog.records[0].canDisplayAsCurrentVerified).toBe(false);
    expect(catalog.staleCount).toBe(1);
  });

  it('preserves explicit conflicting and missing status records instead of guessing', () => {
    const catalog = getStormwaterCatalog({
      records: [
        STORMWATER_EDGE_FIXTURES.conflictingRecord,
        STORMWATER_EDGE_FIXTURES.unavailableAuthorityRecord,
      ],
      now: FIXED_NOW,
    });
    expect(catalog.records[0].freshness.blockedFromVerifiedFact).toBe(true);
    expect(catalog.records[0].verificationStatus).toBe('conflicting');
    expect(catalog.records[1].verificationStatus).toBe('missing');
  });

  it('supports combined search filters with deterministic ordering and match explanations', () => {
    const catalog = getStormwaterCatalog({ now: FIXED_NOW }).records;
    const results = searchStormwaterSources(catalog, {
      query: 'waterlogging',
      state: 'Maharashtra',
      authorityLevel: 'municipal',
    });
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].id).toBe('SW-MH-BMC-007');
    expect(results[0].matchReasons.length).toBeGreaterThan(0);
    expect(results[0].eligibilityNotice).toMatch(/NEVER implies eligibility/i);

    const byId = searchStormwaterSources(catalog, { query: 'SW-DL-MCD-008' });
    expect(byId).toHaveLength(1);
    expect(byId[0].id).toBe('SW-DL-MCD-008');
  });

  it('maps workflow steps to central/state/district/municipal/institutional authorities', () => {
    const localSteps = mapWorkflowToAuthorities({
      state: 'Maharashtra',
      incidentType: 'overflow_network_unconfirmed',
      nearHighwayOrRail: false,
    });
    expect(localSteps.find((s) => s.step === 3)?.authorityLevel).toBe('municipal');
    expect(localSteps.find((s) => s.step === 3)?.note).toMatch(/wastewater|sewer/i);

    const highwaySteps = mapWorkflowToAuthorities({
      state: 'Delhi',
      incidentType: 'blocked_stormwater_drain',
      nearHighwayOrRail: true,
    });
    expect(highwaySteps.find((s) => s.step === 3)?.authorityLevel).toBe('institutional');
  });

  it('detects prohibited PII in drafts and rejects PII-containing correction submissions', () => {
    const pii = STORMWATER_EDGE_FIXTURES.piiIncidentDraft;
    const scan = scanForProhibitedPii(`${pii.landmark} ${pii.description}`);
    expect(scan.hasPii).toBe(true);
    expect(scan.findings.length).toBeGreaterThanOrEqual(5);

    const badCorrection = validateCorrectionPayload({
      recordId: 'SW-MH-BMC-007',
      issueType: 'outdated_authority_or_ward',
      note: 'Call me at 9876543210 for details about this drain issue.',
    });
    expect(badCorrection.valid).toBe(false);

    const goodCorrection = validateCorrectionPayload({
      recordId: 'SW-MH-BMC-007',
      issueType: 'outdated_authority_or_ward',
      note: 'Official municipal department link updated on the public portal notice.',
      referenceUrl: 'https://www.mcgm.gov.in/',
    });
    expect(goodCorrection.valid).toBe(true);
  });

  it('validates maintainer review transitions and catches revision conflicts', () => {
    const target = STORMWATER_SOURCE_CATALOG[0];
    const conflict = validateReviewTransition({
      record: target,
      action: 'approve',
      reason: 'Re-checked official portal page.',
      currentRevision: 2,
      expectedRevision: 1,
      now: FIXED_NOW,
    });
    expect(conflict.valid).toBe(false);
    expect(conflict.statusCode).toBe(409);

    const retired = validateReviewTransition({
      record: target,
      action: 'retire',
      reason: 'Superseded by new official portal circular.',
      currentRevision: 2,
      expectedRevision: 2,
      now: FIXED_NOW,
    });
    expect(retired.valid).toBe(true);
    expect(retired.update.verificationStatus).toBe('retired');
    expect(retired.update.revision).toBe(3);
  });

  it('validates evidence file metadata and generates neutral non-submission summary', () => {
    expect(validateEvidenceMetadata({ name: 'hack.exe', mimeType: 'application/octet-stream', size: 100 }).valid).toBe(false);
    expect(validateEvidenceMetadata({ name: 'huge.png', mimeType: 'image/png', size: 9 * 1024 * 1024 }).valid).toBe(false);
    expect(validateEvidenceMetadata({ name: 'drain.png', mimeType: 'image/png', size: 2048 }).valid).toBe(true);

    const summary = buildAccountabilitySummary(
      {
        incidentType: 'blocked_stormwater_drain',
        state: 'Karnataka',
        city: 'Bengaluru',
        landmark: 'Service lane near public bus shelter',
        description: 'Grate obstructed by leaves and silt after rain.',
      },
      [{ name: 'drain.png', category: 'blocked_drain_photo', metadataStripped: true }],
      [STORMWATER_SOURCE_CATALOG[0]]
    );
    expect(summary).toContain('NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY');
    expect(summary).toContain('SW-NAT-NDMA-001');
    expect(summary).toContain('EXIF/GPS stripped locally');
  });
});
