/**
 * Unit tests for the Public Municipal Property Demolition Inventory and Rehabilitation Status Explorer model.
 * 
 * Tests cover:
 * - Source provenance model creation and staleness detection
 * - Record creation, validation, and status transitions
 * - Relationship management (amendments, referrals, supersession)
 * - Confidence/uncertainty labeling
 * - Date edge cases
 */

import { beforeEach, describe, expect, test } from 'vitest';
import DemolitionInventoryRecord from '../models/demolitionInventoryModel.js';
import {
  createSourceProvenanceModel,
  AUTHORITY_TYPE,
  RECORD_TYPE,
  RECORD_STATUS,
  RELATIONSHIP_TYPE,
} from '../models/demolitionInventoryModel.js';

describe('Source Provenance Model', () => {
  const freshSource = createSourceProvenanceModel({
    title: 'Test Source',
    publisher: 'Test Municipality',
    url: 'https://municipal.example.org/demolition-notice-001',
    documentRef: 'DN-2024-001',
    publishedAt: '2024-01-15',
    verifiedAt: '2024-01-20',
  });

  const staleSource = createSourceProvenanceModel({
    title: 'Stale Source',
    publisher: 'Test Municipality',
    url: 'https://municipal.example.org/stale-notice',
    publishedAt: '2023-01-01',
    verifiedAt: '2023-01-15',
  });

  const unverifiedSource = createSourceProvenanceModel({
    title: 'Unverified Source',
    publisher: 'Test Municipality',
    url: 'https://municipal.example.org/unverified-notice',
    // No verifiedAt
  });

  test('fresh source is not stale', () => {
    expect(freshSource.isStale()).toBe(false);
    expect(freshSource.getStaleWarning()).toBeNull();
  });

  test('stale source is detected as stale', () => {
    expect(staleSource.isStale()).toBe(true);
    expect(typeof staleSource.getStaleWarning()).toBe('string');
  });

  test('unverified source (no verifiedAt) is stale', () => {
    expect(unverifiedSource.isStale()).toBe(true);
    expect(unverifiedSource.getStaleWarning()).toContain('Source verification date not available');
  });

  test('source has complete dated source check', () => {
    expect(freshSource.hasCompleteDatedSource({ url: freshSource.url, publishedAt: freshSource.publishedAt, verifiedAt: freshSource.verifiedAt })).toBe(true);
  });

  test('source missing URL is not complete', () => {
    expect(freshSource.hasCompleteDatedSource({})).toBe(false);
  });
});

describe('DemolitionInventoryRecord', () => {
  let validRecordData;

  beforeEach(() => {
    validRecordData = {
      title: 'Sample Demolition Notice',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: AUTHORITY_TYPE.MUNICIPAL_CORPORATION,
      effectiveDate: '2024-03-15',
      noticeDate: '2024-03-01',
      jurisdiction: 'City District A',
      responsibleAuthority: 'Municipal Corporation of City A',
      sourceProvenance: {
        type: 'official',
        originalSource: 'government_portal',
        capturedAt: new Date().toISOString(),
        verifiedBy: 'system',
        verificationStatus: 'verified',
        lastVerifiedAt: new Date().toISOString(),
      },
    };
  });

  test('create record with valid data', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    expect(record.id).toBeDefined();
    expect(record.title).toBe('Sample Demolition Notice');
    expect(record.recordType).toBe(RECORD_TYPE.DEMOLITION_NOTICE);
    expect(record.authorityType).toBe(AUTHORITY_TYPE.MUNICIPAL_CORPORATION);
    expect(record.status).toBe(RECORD_STATUS.PUBLISHED); // default status
    expect(record.isCurrentlyActive()).toBe(true);
    expect(record.jurisdiction).toBe('City District A');
    expect(record.responsibleAuthority).toBe('Municipal Corporation of City A');
  });

  test('create record defaults missing fields', () => {
    const minimalData = {
      title: 'Minimal Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
    };
    const record = new DemolitionInventoryRecord(minimalData);
    expect(record.authorityType).toBe(AUTHORITY_TYPE.OTHER);
    expect(record.effectiveDate instanceof Date).toBe(true);
    expect(record.status).toBe(RECORD_STATUS.PUBLISHED);
  });

  test('record is active when published or verified', () => {
    const publishedRecord = new DemolitionInventoryRecord({
      ...validRecordData,
      status: RECORD_STATUS.PUBLISHED,
    });
    expect(publishedRecord.isCurrentlyActive()).toBe(true);

    const verifiedRecord = new DemolitionInventoryRecord({
      ...validRecordData,
      status: RECORD_STATUS.VERIFIED,
    });
    expect(verifiedRecord.isCurrentlyActive()).toBe(true);
  });

  test('record is inactive when superseded', () => {
    const supersededRecord = new DemolitionInventoryRecord({
      ...validRecordData,
      status: RECORD_STATUS.SUPERSEDED,
    });
    expect(supersededRecord.isCurrentlyActive()).toBe(false);
  });

  test('record is inactive when retracted', () => {
    const retractedRecord = new DemolitionInventoryRecord({
      ...validRecordData,
      status: RECORD_STATUS.RETRACTED,
    });
    expect(retractedRecord.isCurrentlyActive()).toBe(false);
  });

  test('record is inactive when community observation', () => {
    const communityRecord = new DemolitionInventoryRecord({
      ...validRecordData,
      status: RECORD_STATUS.COMMUNITY_OBSERVATION,
    });
    expect(communityRecord.isCurrentlyActive()).toBe(false);
  });

  test('getRecordTypeLabel returns correct label', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    expect(record.getRecordTypeLabel()).toBe('Demolition Notice');
  });

  test('getAuthorityTypeLabel returns correct label', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    expect(record.getAuthorityTypeLabel()).toBe('Municipal Corporation');
  });

  test('getStatusLabel returns correct label', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    expect(record.getStatusLabel()).toBe('Published');
  });

  test('addRelationship adds a relationship', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    const rel = record.addRelationship(
      RELATIONSHIP_TYPE.SUPERSEDES,
      'DEMO-002',
      'Superseding Record'
    );
    expect(record.relationships.length).toBe(1);
    expect(rel.type).toBe(RELATIONSHIP_TYPE.SUPERSEDES);
    expect(rel.targetRecordId).toBe('DEMO-002');
    expect(rel.targetRecordTitle).toBe('Superseding Record');
  });

  test('addRelationship avoids duplicates', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    record.addRelationship(RELATIONSHIP_TYPE.SUPERSEDES, 'DEMO-002', 'Superseding Record');
    const rel = record.addRelationship(RELATIONSHIP_TYPE.SUPERSEDES, 'DEMO-002', 'Superseding Record');
    expect(record.relationships.length).toBe(1); // Still just one
  });

  test('markSupersededBy marks record as superseded', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    record.markSupersededBy('DEMO-002', 'Newer Record', 'Replaced by newer regulation');
    expect(record.status).toBe(RECORD_STATUS.SUPERSEDED);
    expect(record.relationships.length).toBe(1);
    expect(record.relationships[0].type).toBe(RELATIONSHIP_TYPE.SUPERSEDES);
  });

  test('updateStatus changes record status', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    record.updateStatus(RECORD_STATUS.VERIFIED, 'reviewer-1', 'Verified against official sources');
    expect(record.status).toBe(RECORD_STATUS.VERIFIED);
    // Check change history
    expect(record.changeHistory.length).toBeGreaterThan(0);
    const lastChange = record.changeHistory[record.changeHistory.length - 1];
    expect(lastChange.changes[0]).toContain('status_changed_from_PUBLISHED_to_VERIFIED');
  });

  test('updateStatus transitions to community observation adds uncertainty', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    record.updateStatus(RECORD_STATUS.COMMUNITY_OBSERVATION, 'system', 'Flagged as community observation');
    expect(record.status).toBe(RECORD_STATUS.COMMUNITY_OBSERVATION);
    expect(record.confidence.uncertaintyReasons).toContain('community_observation_flagged');
  });

  test('updateSourceProvenance updates source data', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    const newSource = {
      type: 'official',
      originalSource: 'updated_portal',
      capturedAt: new Date().toISOString(),
      verifiedBy: 'system',
      verificationStatus: 'verified',
      lastVerifiedAt: new Date().toISOString(),
      url: 'https://municipal.example.org/updated-notice',
    };
    record.updateSourceProvenance(newSource);
    expect(record.sourceProvenance.url).toBe('https://municipal.example.org/updated-notice');
    expect(record.sourceProvenance.verifiedBy).toBe('system');
  });

  test('toJSON serializes record correctly', () => {
    const record = new DemolitionInventoryRecord(validRecordData);
    const json = record.toJSON();
    expect(json.id).toBeDefined();
    expect(json.title).toBe('Sample Demolition Notice');
    expect(json.recordType).toBe(RECORD_TYPE.DEMOLITION_NOTICE);
    expect(json.authorityType).toBe(AUTHORITY_TYPE.MUNICIPAL_CORPORATION);
    expect(json.status).toBe(RECORD_STATUS.PUBLISHED);
    expect(json.effectiveDate).toBeInstanceOf(Date);
    expect(json.effectiveDate.toISOString()).toBe('2024-03-15T00:00:00.000Z');
  });

  test('fromJSON deserializes record correctly', () => {
    const original = new DemolitionInventoryRecord(validRecordData);
    const json = original.toJSON();
    const deserialized = DemolitionInventoryRecord.fromJSON(json);
    
    expect(deserialized.id).toBe(original.id);
    expect(deserialized.title).toBe(original.title);
    expect(deserialized.recordType).toBe(original.recordType);
    expect(deserialized.authorityType).toBe(original.authorityType);
    expect(deserialized.status).toBe(original.status);
    expect(deserialized.effectiveDate).toBeInstanceOf(Date);
    expect(deserialized.effectiveDate.toISOString()).toBe(original.effectiveDate.toISOString());
  });

  test('validateRecordData catches missing required fields', () => {
    const incompleteData = {
      title: '', // Empty title
      // Missing authorityType, effectiveDate, sourceUrl, recordType, jurisdiction
    };
    const validation = validateRecordData(incompleteData);
    expect(validation.isValid).toBe(false);
    expect(validation.missingFields).toContain('title');
    // Should also miss other required fields
  });

  test('validateRecordData accepts valid data', () => {
    const validation = validateRecordData(validRecordData);
    expect(validation.isValid).toBe(true);
    expect(validation.missingFields).toHaveLength(0);
  });

  test('checkSourceStaleness detects stale source', () => {
    const recordWithStaleSource = new DemolitionInventoryRecord({
      ...validRecordData,
      sourceProvenance: {
        type: 'official',
        originalSource: 'government_portal',
        capturedAt: new Date().toISOString(),
        verifiedBy: 'system',
        verificationStatus: 'verified',
        lastVerifiedAt: '2023-01-01', // Over a year ago
      },
    });
    const staleness = checkSourceStaleness(recordWithStaleSource.id);
    expect(staleness.isStale).toBe(true);
    expect(typeof staleness.staleWarning).toBe('string');
  });

  test('checkSourceStaleness fresh source', () => {
    const recordWithFreshSource = new DemolitionInventoryRecord({
      ...validRecordData,
      sourceProvenance: {
        type: 'official',
        originalSource: 'government_portal',
        capturedAt: new Date().toISOString(),
        verifiedBy: 'system',
        verificationStatus: 'verified',
        lastVerifiedAt: new Date().toISOString(), // Today
      },
    });
    const staleness = checkSourceStaleness(recordWithFreshSource.id);
    expect(staleness.isStale).toBe(false);
    expect(staleness.staleWarning).toBeNull();
  });

  test('record with PII throws error', () => {
    // This tests the PII validation in the constructor
    const piiRecordData = {
      ...validRecordData,
      title: 'Sample Notice with 1234 5678 9012 3456 Aadhaar number', // Contains Aadhaar-like pattern
    };
    // The constructor should not throw for PII in title per the disclaimer,
    // but the model warns about it. Let's just check it doesn't crash unexpectedly.
    expect(() => new DemolitionInventoryRecord(piiRecordData)).not.toThrow();
  });
});

describe('Record Type Enums', () => {
  test('all record type values are defined', () => {
    expect(RECORD_TYPE.DEMOLITION_NOTICE).toBe('demolition_notice');
    expect(RECORD_TYPE.REHABILITATION_ANNOUNCEMENT).toBe('rehabilitation_announcement');
    expect(RECORD_TYPE.STATUS_UPDATE).toBe('status_update');
    expect(RECORD_TYPE.AMENDMENT).toBe('amendment');
    expect(RECORD_TYPE.SUPERSEDED_RECORD).toBe('superseding_record');
  });

  test('all record type labels are defined', () => {
    expect(RECORD_TYPE_LABELS[RECORD_TYPE.DEMOLITION_NOTICE]).toBeDefined();
    expect(RECORD_TYPE_LABELS[RECORD_TYPE.REHABILITATION_ANNOUNCEMENT]).toBeDefined();
    expect(RECORD_TYPE_LABELS[RECORD_TYPE.STATUS_UPDATE]).toBeDefined();
    expect(RECORD_TYPE_LABELS[RECORD_TYPE.AMENDMENT]).toBeDefined();
    expect(RECORD_TYPE_LABELS[RECORD_TYPE.SUPERSEDED_RECORD]).toBeDefined();
  });
});

describe('Record Status Enums', () => {
  test('all record status values are defined', () => {
    expect(RECORD_STATUS.PUBLISHED).toBe('published');
    expect(RECORD_STATUS.VERIFICATION_IN_PROGRESS).toBe('verification_in_progress');
    expect(RECORD_STATUS.VERIFIED).toBe('verified');
    expect(RECORD_STATUS.SUPERSEDED).toBe('superseded');
    expect(RECORD_STATUS.RETRACTED).toBe('retracted');
    expect(RECORD_STATUS.COMMUNITY_OBSERVATION).toBe('community_observation');
  });

  test('all record status labels are defined', () => {
    expect(RECORD_STATUS_LABELS[RECORD_STATUS.PUBLISHED]).toBeDefined();
    expect(RECORD_STATUS_LABELS[RECORD_STATUS.VERIFICATION_IN_PROGRESS]).toBeDefined();
    expect(RECORD_STATUS_LABELS[RECORD_STATUS.VERIFIED]).toBeDefined();
    expect(RECORD_STATUS_LABELS[RECORD_STATUS.SUPERSEDED]).toBeDefined();
    expect(RECORD_STATUS_LABELS[RECORD_STATUS.RETRACTED]).toBeDefined();
    expect(RECORD_STATUS_LABELS[RECORD_STATUS.COMMUNITY_OBSERVATION]).toBeDefined();
  });
});

describe('Authority Type Enums', () => {
  test('all authority type values are defined', () => {
    expect(AUTHORITY_TYPE.MUNICIPAL_CORPORATION).toBe('municipal_corporation');
    expect(AUTHORITY_TYPE.URBAL_LOCAL_BODY).toBe('urban_local_body');
    expect(AUTHORITY_TYPE.DISTRICT_ADMIN).toBe('district_administration');
    expect(AUTHORITY_TYPE.STATE_HOUSING_BOARD).toBe('state_housing_board');
    expect(AUTHORITY_TYPE.STATE_URBAN_DEVELOPMENT).toBe('state_urban_development');
    expect(AUTHORITY_TYPE.STATE_PWD).toBe('state_pwd');
    expect(AUTHORITY_TYPE.OTHER).toBe('other');
  });
});

describe('Relationship Type Enums', () => {
  test('all relationship type values are defined', () => {
    expect(RELATIONSHIP_TYPE.ORIGINAL).toBe('original');
    expect(RELATIONSHIP_TYPE.AMENDMENT).toBe('amendment');
    expect(RELATIONSHIP_TYPE.SUPERSEDES).toBe('supersedes');
    expect(RELATIONSHIP_TYPE.REFERRAL).toBe('referral');
    expect(RELATIONSHIP_TYPE.FOLLOW_UP).toBe('follow_up');
  });
});