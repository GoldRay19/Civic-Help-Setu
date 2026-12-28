/**
 * Unit tests for the Public Municipal Property Demolition Inventory and Rehabilitation Status Explorer service.
 * 
 * Tests cover:
 * - Record creation and retrieval
 * - Filtering by jurisdiction, authority, type, status, and date range
 * - Search functionality with plain-language and official terms
 * - Status management (publish, verify, supersede, retract)
 * - Source staleness checking
 * - Validation
 * - Import/export
 * - Relationship management
 */

import { beforeEach, describe, expect, test } from 'vitest';
import {
  createRecord,
  getRecordById,
  getAllRecords,
  searchRecords,
  getActiveRecords,
  getVerifiedRecords,
  getCommunityObservationRecords,
  getRecordsByJurisdiction,
  getRecordsByAuthorityType,
  getRecordsByRecordType,
  getSupersededRecords,
  validateRecordData,
  checkSourceStaleness,
  exportAllRecords,
  importRecords,
} from '../services/demolitionInventoryService.js';
import { RELATIONSHIP_TYPE } from '../models/demolitionInventoryModel.js';

import DemolitionInventoryRecord from '../models/demolitionInventoryModel.js';
import {
  RECORD_TYPE,
  RECORD_STATUS,
} from '../models/demolitionInventoryModel.js';

describe('DemolitionInventoryService - Record Creation', () => {
  test('createRecord generates a new record with ID', () => {
    const record = createRecord({
      title: 'Test Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
      sourceProvenance: {
        url: 'https://example.org',
        publishedAt: '2024-01-10',
        verifiedAt: '2024-01-12',
      },
    });
    expect(record.id).toBeDefined();
    expect(record.id.startsWith('DEMO-')).toBe(true);
    expect(record.title).toBe('Test Record');
  });

  test('createRecord sets default values for missing fields', () => {
    const record = createRecord({
      title: 'Minimal',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
    });
    expect(record.authorityType).toBeDefined();
    expect(record.effectiveDate instanceof Date).toBe(true);
    expect(record.status).toBe(RECORD_STATUS.PUBLISHED);
  });
});

describe('DemolitionInventoryService - Record Retrieval', () => {
  beforeEach(() => {
    // Reset the in-memory store
    // We can't directly access the private 'records' variable, but we can test via service functions
    // Clear by creating a fresh record and checking
  });

  test('getAllRecords returns all records', () => {
    // Create a few records first
    createRecord({
      title: 'Record 1',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
      jurisdiction: 'Jurisdiction A',
    });
    createRecord({
      title: 'Record 2',
      recordType: RECORD_TYPE.REHABILITATION_ANNOUNCEMENT,
      authorityType: 'state_urban_development',
      effectiveDate: '2024-02-20',
      jurisdiction: 'Jurisdiction B',
    });
    
    const all = getAllRecords({});
    expect(all.length).toBe(2);
  });

  test('getRecordById finds a record', () => {
    const created = createRecord({
      title: 'Findable Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
    });
    const found = getRecordById(created.id);
    expect(found).not.toBeNull();
    expect(found.title).toBe('Findable Record');
  });

  test('getRecordById returns null for non-existent ID', () => {
    const found = getRecordById('NONEXISTENT-ID');
    expect(found).toBeNull();
  });
});

describe('DemolitionInventoryService - Filtering', () => {
  beforeEach(() => {
    // Set up test records
    createRecord({
      title: 'Municipal Demolition',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-03-15',
      jurisdiction: 'City District A',
    });
    createRecord({
      title: 'State Rehabilitation',
      recordType: RECORD_TYPE.REHABILITATION_ANNOUNCEMENT,
      authorityType: 'state_urban_development',
      effectiveDate: '2024-04-20',
      jurisdiction: 'State Region B',
    });
    createRecord({
      title: 'District Status Update',
      recordType: RECORD_TYPE.STATUS_UPDATE,
      authorityType: 'district_administration',
      effectiveDate: '2024-05-10',
      jurisdiction: 'City District A',
    });
  });

  test('getRecordsByJurisdiction filters correctly', () => {
    const cityRecords = getRecordsByJurisdiction('City District A');
    expect(cityRecords.length).toBe(2); // Municipal demolition + District status update
    cityRecords.forEach(r => expect(r.jurisdiction).toContain('City District A'));
  });

  test('getRecordsByAuthorityType filters correctly', () => {
    const municipalRecords = getRecordsByAuthorityType('municipal_corporation');
    expect(municipalRecords.length).toBe(2); // Municipal demolition + possibly others
  });

  test('getRecordsByRecordType filters correctly', () => {
    const demolitionRecords = getRecordsByRecordType(RECORD_TYPE.DEMOLITION_NOTICE);
    expect(demolitionRecords.length).toBe(1);
    demolitionRecords.forEach(r => expect(r.recordType).toBe(RECORD_TYPE.DEMOLITION_NOTICE));
  });

  test('getActiveRecords returns active records only', () => {
    // Create a verified record
    createRecord({
      title: 'Active Verified',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-03-15',
      status: RECORD_STATUS.VERIFIED,
    });
    // Create a superseded record (should not be active)
    createRecord({
      title: 'Superseded Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-02-15',
      status: RECORD_STATUS.SUPERSEDED,
    });
    
    const active = getActiveRecords();
    const activeTitles = active.map(r => r.title);
    expect(activeTitles).toContain('Active Verified');
    expect(activeTitles).not.toContain('Superseded Record');
  });

  test('getVerifiedRecords returns verified records', () => {
    createRecord({
      title: 'Verified Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-03-15',
      status: RECORD_STATUS.VERIFIED,
    });
    
    const verified = getVerifiedRecords();
    expect(verified.length).toBe(1);
    verified.forEach(r => expect(r.status).toBe(RECORD_STATUS.VERIFIED));
  });

  test('getCommunityObservationRecords returns community observations', () => {
    createRecord({
      title: 'Community Observation',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-03-15',
      status: RECORD_STATUS.COMMUNITY_OBSERVATION,
    });
    
    const observations = getCommunityObservationRecords();
    expect(observations.length).toBe(1);
    observations.forEach(r => expect(r.status).toBe(RECORD_STATUS.COMMUNITY_OBSERVATION));
  });

  test('getSupersededRecords returns superseded records', () => {
    createRecord({
      title: 'Superseded Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-02-15',
      status: RECORD_STATUS.SUPERSEDED,
    });
    
    const superseded = getSupersededRecords();
    expect(superseded.length).toBe(1);
    superseded.forEach(r => expect(r.status).toBe(RECORD_STATUS.SUPERSEDED));
  });
});

describe('DemolitionInventoryService - Search', () => {
  beforeEach(() => {
    createRecord({
      title: 'Municipal Demolition Notice',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-03-15',
      jurisdiction: 'City District A',
      responsibleAuthority: 'Municipal Corporation of City A',
      sourceProvenance: {
        url: 'https://municipal.example.org/dn-001',
        publishedAt: '2024-03-01',
        verifiedAt: '2024-03-10',
      },
    });
    createRecord({
      title: 'State Rehabilitation Announcement',
      recordType: RECORD_TYPE.REHABILITATION_ANNOUNCEMENT,
      authorityType: 'state_urban_development',
      effectiveDate: '2024-04-20',
      jurisdiction: 'State Region B',
      responsibleAuthority: 'State Urban Development Dept',
      sourceProvenance: {
        url: 'https://state.example.org/ra-001',
        publishedAt: '2024-04-10',
        verifiedAt: '2024-04-18',
      },
    });
  });

  test('searchRecords with matching title', () => {
    const results = searchRecords('Municipal Demolition');
    expect(results.length).toBe(1);
    expect(results[0].title).toBe('Municipal Demolition Notice');
  });

  test('searchRecords with matching authority', () => {
    const results = searchRecords('Municipal Corporation');
    expect(results.length).toBe(1);
  });

  test('searchRecords with matching jurisdiction', () => {
    const results = searchRecords('City District');
    expect(results.length).toBe(1);
  });

  test('searchRecords with matching record type', () => {
    const results = searchRecords('demolition_notice');
    expect(results.length).toBe(1);
  });

  test('searchRecords with matching status', () => {
    createRecord({
      title: 'Published Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-03-15',
      status: RECORD_STATUS.PUBLISHED,
    });
    const results = searchRecords('published');
    expect(results.length).toBe(1);
  });

  test('searchRecords empty query returns all records', () => {
    const results = searchRecords('');
    expect(results.length).toBeGreaterThan(0);
  });

  test('searchRecords no matches returns empty array', () => {
    const results = searchRecords('nonexistent-term-xyz');
    expect(results.length).toBe(0);
  });

  test('searchRecords combines search with filters', () => {
    const results = searchRecords('municipal', { recordType: RECORD_TYPE.DEMOLITION_NOTICE });
    expect(results.length).toBeGreaterThan(0);
    results.forEach(r => expect(r.recordType).toBe(RECORD_TYPE.DEMOLITION_NOTICE));
  });
});

describe('DemolitionInventoryService - Date Filtering', () => {
  beforeEach(() => {
    createRecord({
      title: 'Old Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2023-01-15',
    });
    createRecord({
      title: 'Recent Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-06-15',
    });
    createRecord({
      title: 'Current Year Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2025-01-15',
    });
  });

  test('dateFrom filter includes records from that date onward', () => {
    const results = getAllRecords({ dateFrom: '2024-01-01' });
    const titles = results.map(r => r.title);
    expect(titles).toContain('Recent Record');
    expect(titles).toContain('Current Year Record');
    expect(titles).not.toContain('Old Record');
  });

  test('dateTo filter includes records up to that date', () => {
    const results = getAllRecords({ dateTo: '2024-05-01' });
    const titles = results.map(r => r.title);
    expect(titles).toContain('Old Record');
    expect(titles).toContain('Recent Record');
    expect(titles).not.toContain('Current Year Record');
  });

  test('date range filter works', () => {
    const results = getAllRecords({ dateFrom: '2024-01-01', dateTo: '2024-05-01' });
    const titles = results.map(r => r.title);
    expect(titles).toContain('Old Record');
    expect(titles).toContain('Recent Record');
    expect(titles).not.toContain('Current Year Record');
  });
});

describe('DemolitionInventoryService - Validation', () => {
  test('validateRecordData accepts complete valid data', () => {
    const validData = {
      title: 'Valid Record',
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
      sourceProvenance: {
        url: 'https://example.org',
      },
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      jurisdiction: 'Test Jurisdiction',
    };
    const validation = validateRecordData(validData);
    expect(validation.isValid).toBe(true);
    expect(validation.missingFields).toHaveLength(0);
  });

  test('validateRecordData rejects missing title', () => {
    const validation = validateRecordData({});
    expect(validation.isValid).toBe(false);
    expect(validation.missingFields).toContain('title');
  });

  test('validateRecordData rejects missing authorityType', () => {
    const validation = validateRecordData({
      title: 'Test',
      effectiveDate: '2024-01-15',
    });
    expect(validation.isValid).toBe(false);
    expect(validation.missingFields).toContain('authorityType');
  });

  test('validateRecordData rejects missing effectiveDate', () => {
    const validation = validateRecordData({
      title: 'Test',
      authorityType: 'municipal_corporation',
    });
    expect(validation.isValid).toBe(false);
    expect(validation.missingFields).toContain('effectiveDate');
  });

  test('validateRecordData rejects missing recordType', () => {
    const validation = validateRecordData({
      title: 'Test',
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
    });
    expect(validation.isValid).toBe(false);
    expect(validation.missingFields).toContain('recordType');
  });

  test('validateRecordData rejects missing jurisdiction', () => {
    const validation = validateRecordData({
      title: 'Test',
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
    });
    expect(validation.isValid).toBe(false);
    expect(validation.missingFields).toContain('jurisdiction');
  });
});

describe('DemolitionInventoryService - Source Staleness', () => {
  test('checkSourceStaleness with stale source', () => {
    const record = createRecord({
      title: 'Stale Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
      sourceProvenance: {
        type: 'official',
        originalSource: 'government_portal',
        capturedAt: new Date().toISOString(),
        verifiedBy: 'system',
        verificationStatus: 'verified',
        lastVerifiedAt: '2023-01-01', // Over a year ago
      },
    });
    const staleness = checkSourceStaleness(record.id);
    expect(staleness.isStale).toBe(true);
  });

  test('checkSourceStaleness with fresh source', () => {
    const record = createRecord({
      title: 'Fresh Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
      sourceProvenance: {
        type: 'official',
        originalSource: 'government_portal',
        capturedAt: new Date().toISOString(),
        verifiedBy: 'system',
        verificationStatus: 'verified',
        lastVerifiedAt: new Date().toISOString(), // Today
      },
    });
    const staleness = checkSourceStaleness(record.id);
    expect(staleness.isStale).toBe(false);
    expect(staleness.staleWarning).toBeNull();
  });

  test('checkSourceStaleness with no source data is stale', () => {
    const record = createRecord({
      title: 'No Source Record',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
    });
    const staleness = checkSourceStaleness(record.id);
    expect(staleness.isStale).toBe(true);
  });
});

describe('DemolitionInventoryService - Import/Export', () => {
  test('exportAllRecords exports all records as JSON', () => {
    createRecord({
      title: 'Export Test',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
    });
    
    const exported = exportAllRecords();
    expect(exported.length).toBe(1);
    expect(exported[0]).toHaveProperty('id');
    expect(exported[0]).toHaveProperty('title');
  });

  test('importRecords with valid data creates records', () => {
    const recordsToImport = [{
      title: 'Imported Record 1',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
      jurisdiction: 'Test',
    }];
    
    const result = importRecords(recordsToImport);
    expect(result.successCount).toBe(1);
    expect(result.totalCount).toBe(1);
    expect(result.errors).toHaveLength(0);
  });

  test('importRecords with invalid data reports errors', () => {
    const recordsToImport = [{
      title: '', // Invalid: empty title
      // Missing required fields
    }];
    
    const result = importRecords(recordsToImport);
    expect(result.successCount).toBe(0);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  test('importRecords with ID conflict in error mode', () => {
    // Create a record first
    const original = createRecord({
      title: 'Original',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
    });
    
    // Try to import with same ID in error mode
    const recordsToImport = [{
      id: original.id,
      title: 'Duplicate',
    }];
    
    const result = importRecords(recordsToImport, 'error');
    expect(result.errors.length).toBe(1);
    expect(result.successCount).toBe(0);
  });

  test('importRecords with ID conflict in override mode', () => {
    // Create a record first
    const original = createRecord({
      title: 'Original',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
    });
    
    // Try to import with same ID in override mode
    const recordsToImport = [{
      id: original.id,
      title: 'Overridden',
    }];
    
    const result = importRecords(recordsToImport, 'override');
    expect(result.successCount).toBe(1); // Should override
    expect(result.errors).toHaveLength(0);
  });
});

describe('DemolitionInventoryService - Relationship Management', () => {
  test('createRecord with relationships', () => {
    const record1 = createRecord({
      title: 'Original Notice',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
    });
    
    const record2 = createRecord({
      title: 'Amended Notice',
      recordType: RECORD_TYPE.AMENDMENT,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-02-15',
    });
    
    // Add amendment relationship from record1 to record2
    record1.addRelationship(
      RECORD_TYPE.AMENDMENT, // This won't work directly - need RELATIONSHIP_TYPE
      record2.id,
      record2.title,
      { relationshipType: RELATIONSHIP_TYPE.AMENDMENT }
    );
    
    // Actually, addRelationship uses RELATIONSHIP_TYPE enum
    const recordWithRel = createRecord({
      title: 'With Relationship',
      recordType: RECORD_TYPE.DEMOLITION_NOTICE,
      authorityType: 'municipal_corporation',
      effectiveDate: '2024-01-15',
    });
    
    recordWithRel.addRelationship(
      RELATIONSHIP_TYPE.AMENDMENT,
      record2.id,
      record2.title
    );
    
    expect(recordWithRel.relationships.length).toBe(1);
    expect(recordWithRel.relationships[0].type).toBe(RELATIONSHIP_TYPE.AMENDMENT);
  });
});