import { describe, it, expect } from 'vitest';
import { createInitialEquipmentDataset } from './dataset.js';
import {
  adaptFacilityDisclosureExtract,
  createPublicSubmission,
  ingestEquipmentBatch,
  runSourceHealthChecks,
  transitionEditorialReviewItem,
  validateIncomingRecord,
  validateRecordLinkage,
} from './ingestion.js';
import { ROLES } from './privacy.js';
import { ENTITY_TYPES, EQUIPMENT_STATES, HEALTH_STATES } from './schemas.js';

describe('districtHealthEquipmentPortal ingestion, linkage, deduplication & moderation (#5609)', () => {
  it('validates cross-entity record linkage and rejects dangling or cross-jurisdiction links', () => {
    const dataset = createInitialEquipmentDataset();

    const brokenStatus = adaptFacilityDisclosureExtract({
      recordKind: ENTITY_TYPES.STATUS,
      id: 'status-broken-link',
      equipment_id: 'eq-does-not-exist',
      location_id: 'loc-mh-pune-dh',
      authority_id: 'auth-mh-dhs-pune',
      effective_period_id: 'ep-q4-2026',
      operational_state: EQUIPMENT_STATES.OPERATIONAL,
      supporting_document_id: 'doc-missing',
      source_name: 'DHS Pune',
      portal_url: 'https://arogya.maharashtra.gov.in/test',
      published_date: '2026-12-20',
      retrieved_at: '2026-12-25T10:00:00Z',
      last_verified_date: '2026-12-25',
    }).record;

    const linkage = validateRecordLinkage(brokenStatus, dataset);
    expect(linkage.valid).toBe(false);
    expect(linkage.errors.some((e) => e.includes('equipmentId'))).toBe(true);
    expect(linkage.errors.some((e) => e.includes('supportingDocumentId'))).toBe(true);

    const crossState = adaptFacilityDisclosureExtract({
      recordKind: ENTITY_TYPES.STATUS,
      id: 'status-cross-state',
      equipment_id: 'eq-mh-pune-ct',
      location_id: 'loc-mh-pune-dh',
      authority_id: 'auth-ka-dho-mysuru',
      effective_period_id: 'ep-q4-2026',
      operational_state: EQUIPMENT_STATES.OPERATIONAL,
      supporting_document_id: 'doc-disc-mh-ct-v2',
      source_name: 'Wrong State Authority',
      portal_url: 'https://karunadu.karnataka.gov.in/hfw/wrong',
      published_date: '2026-12-20',
      retrieved_at: '2026-12-25T10:00:00Z',
      last_verified_date: '2026-12-25',
    }).record;

    const check = validateIncomingRecord(crossState, dataset);
    expect(check.valid).toBe(false);
    expect(check.errors.some((e) => e.includes('state'))).toBe(true);
  });

  it('deduplicates identical hashes, blocks version collisions/regressions, and archives prior versions on upgrade', () => {
    const dataset = createInitialEquipmentDataset();

    // Unauthorized role cannot ingest
    expect(() =>
      ingestEquipmentBatch(dataset, [], { role: ROLES.REVIEWER }),
    ).toThrow(/Permission denied/);

    const duplicate = adaptFacilityDisclosureExtract({
      recordKind: ENTITY_TYPES.STATUS,
      id: 'status-mh-dialysis',
      logicalSeriesId: 'series-status-mh-dialysis',
      equipment_id: 'eq-mh-pune-dialysis',
      location_id: 'loc-mh-pune-maval',
      authority_id: 'auth-mh-dhs-pune',
      effective_period_id: 'ep-proc-fy2627',
      operational_state: EQUIPMENT_STATES.INSTALLED,
      state_summary:
        'Installed on site (8 dialysis stations + RO plant); NOT yet operational pending RO water microbiology clearance.',
      reported_issue_note: 'Commissioning inspection awaited before patient scheduling opens.',
      supportingDocumentIds: ['doc-proc-mh-dialysis', 'doc-inst-mh-dialysis'],
      verified_official: true,
      source_name: 'CHC Maval Biomedical Installation Register',
      portal_url: 'https://nhm.maharashtra.gov.in/disclosures/maval-dialysis-installed',
      ref_no: 'MH-MAV-DIAL-INST-2026-12',
      published_date: '2026-12-14T11:30:00Z',
      retrieved_at: '2026-12-24T12:00:00Z',
      last_verified_date: '2026-12-24',
      doc_version: '1.0.0',
    }).record;

    const versionCollision = adaptFacilityDisclosureExtract({
      ...duplicate,
      recordKind: ENTITY_TYPES.STATUS,
      state_summary: 'Tampered payload without bumping semver!',
      operational_state: EQUIPMENT_STATES.OPERATIONAL,
      portal_url: duplicate.provenance.sourceUrl,
      source_name: duplicate.provenance.sourceName,
      ref_no: duplicate.provenance.referenceNumber,
      published_date: duplicate.provenance.publishedAt,
      retrieved_at: duplicate.provenance.retrievedAt,
      last_verified_date: duplicate.provenance.lastVerifiedDate,
      doc_version: '1.0.0',
    }).record;

    const versionRegression = adaptFacilityDisclosureExtract({
      recordKind: ENTITY_TYPES.STATUS,
      id: 'status-mh-ct-regressed',
      logicalSeriesId: 'series-status-mh-ct',
      equipment_id: 'eq-mh-pune-ct',
      location_id: 'loc-mh-pune-dh',
      authority_id: 'auth-mh-dhs-pune',
      effective_period_id: 'ep-q4-2026',
      operational_state: EQUIPMENT_STATES.INSTALLED,
      state_summary: 'Old version regression',
      supporting_document_id: 'doc-disc-mh-ct-v2',
      source_name: 'DHS Pune',
      portal_url: 'https://arogya.maharashtra.gov.in/disclosures/pune-ct-v0',
      published_date: '2026-12-01',
      retrieved_at: '2026-12-25T10:00:00Z',
      last_verified_date: '2026-12-25',
      doc_version: '1.0.0',
    }).record;

    const validUpgrade = adaptFacilityDisclosureExtract({
      recordKind: ENTITY_TYPES.STATUS,
      id: 'status-up-cbnaat-v11',
      logicalSeriesId: 'series-status-up-cbnaat',
      equipment_id: 'eq-up-vns-cbnaat',
      location_id: 'loc-up-vns-sdh',
      authority_id: 'auth-up-cmo-varanasi',
      effective_period_id: 'ep-q4-2026',
      operational_state: EQUIPMENT_STATES.OPERATIONAL,
      state_summary: 'CBNAAT re-verified operational in Q4 2026.',
      supporting_document_id: 'doc-disc-up-cbnaat-stale',
      effective_from: '2026-12-22',
      source_name: 'UP NTEP Bulletin',
      portal_url: 'https://uphealth.up.gov.in/ntep/varanasi-q4',
      published_date: '2026-12-22',
      retrieved_at: '2026-12-29T09:00:00Z',
      last_verified_date: '2026-12-29',
      doc_version: '1.1.0',
    }).record;

    const result = ingestEquipmentBatch(
      dataset,
      [duplicate, versionCollision, versionRegression, validUpgrade],
      { role: ROLES.EDITOR },
    );

    expect(result.duplicatesSkipped).toHaveLength(1);
    expect(result.duplicatesSkipped[0].reason).toBe('duplicate_identical_hash');
    expect(result.rejected).toHaveLength(2);
    expect(result.superseded).toHaveLength(1);
    expect(result.superseded[0].previousId).toBe('status-up-cbnaat-stale');
    const updatedCbnaat = result.dataset.statuses.find((s) => s.id === 'status-up-cbnaat-v11');
    expect(updatedCbnaat.archivedHistory).toHaveLength(1);
    expect(updatedCbnaat.archivedHistory[0].provenance.retrievalStatus).toBe('archived');
    expect(updatedCbnaat.provenance.previousContentHash).toBeTruthy();
  });

  it('detects stale, unavailable, missing-provenance, and conflicting health states and enforces moderation RBAC', () => {
    const dataset = createInitialEquipmentDataset();
    const health = runSourceHealthChecks(dataset, { referenceDate: '2026-12-29' });

    expect(health.counts[HEALTH_STATES.STALE]).toBeGreaterThan(0);
    expect(health.counts[HEALTH_STATES.UNAVAILABLE]).toBeGreaterThan(0);
    expect(health.counts[HEALTH_STATES.MISSING_PROVENANCE]).toBeGreaterThan(0);
    expect(health.conflicts).toHaveLength(1);
    expect(health.conflicts[0].equipmentId).toBe('eq-mh-pune-xray');

    const heldSubmission = createPublicSubmission({
      equipmentId: 'eq-mh-pune-ct',
      locationId: 'loc-mh-pune-dh',
      summary: 'Patient: Sunita Joshi MRN-5541 reported waiting; phone 9876543210.',
      submittedAt: '2026-12-29',
    });
    expect(heldSubmission.status).toBe('held_sensitive');
    expect(heldSubmission.verifiedOfficial).toBe(false);
    expect(heldSubmission.summary).not.toContain('Sunita Joshi');
    expect(heldSubmission.summary).not.toContain('MRN-5541');

    const queue = [{ id: 'rev-1', status: 'queued' }];
    expect(() =>
      transitionEditorialReviewItem({
        reviewItems: queue,
        itemId: 'rev-1',
        nextStatus: 'under_review',
        role: ROLES.PUBLIC_VIEWER,
      }),
    ).toThrow(/Permission denied/);

    const triaged = transitionEditorialReviewItem({
      reviewItems: queue,
      itemId: 'rev-1',
      nextStatus: 'under_review',
      role: ROLES.REVIEWER,
      reviewerNote: 'Checking Patient: Ravi Verma official notice.',
      timestamp: '2026-12-29T10:00:00Z',
    });
    expect(triaged.reviewItems[0].status).toBe('under_review');
    expect(triaged.auditTrail[0].note).not.toContain('Ravi Verma');
  });
});
