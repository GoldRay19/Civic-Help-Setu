/**
 * src/features/nsoc26-5230-public-municipal-property-demolition-inventory/services/demolitionInventoryService.js
 * 
 * Service layer for the Public Municipal Property Demolition Inventory and Rehabilitation Status Explorer.
 * Handles data operations, validation, filtering, and provenance management.
 */

import DemolitionInventoryRecord from '../models/demolitionInventoryModel.js';
import { DEFAULT_STALENESS_THRESHOLD_DAYS } from '../models/demolitionInventoryModel.js';

// In-memory store for records (in production, this would be replaced with API calls)
let records = [];
let nextIdCounter = 1;

/**
 * Generate a stable unique ID for a new record.
 * @returns {string}
 */
function generateRecordId() {
  const id = `DEMO-${String(nextIdCounter).padStart(6, '0')}-${Date.now().toString(36).padStart(4, '0')}`;
  nextIdCounter++;
  return id;
}

/**
 * Create a new demolition/rehabilitation inventory record.
 * @param {object} recordData - Record creation data
 * @returns {DemolitionInventoryRecord} - The created record
 */
function createRecord(recordData = {}) {
  const id = generateRecordId();
  const record = new DemolitionInventoryRecord({
    ...recordData,
    id,
    sourceProvenance: recordData.sourceProvenance || {
      type: 'citizen_submission',
      originalSource: 'user_input',
      capturedAt: new Date().toISOString(),
      verifiedBy: null,
      verificationStatus: 'pending',
      lastVerifiedAt: null,
    },
  });

  records = [...records, record];

  // Add to change history
  record.changeHistory = [
    ...record.changeHistory,
    {
      timestamp: new Date().toISOString(),
      changedBy: 'system',
      changes: ['record_created'],
    },
  ];

  return record;
}

/**
 * Get a record by its ID.
 * @param {string} id - Record ID
 * @returns {DemolitionInventoryRecord|null} - The record or null if not found
 */
function getRecordById(id) {
  return records.find(r => r.id === id) || null;
}

/**
 * Get all records, optionally filtered.
 * @param {object} filters - Optional filter criteria
 * @param {string} [filters.jurisdiction] - Filter by jurisdiction
 * @param {string} [filters.authorityType] - Filter by authority type
 * @param {string} [filters.recordType] - Filter by record type
 * @param {string} [filters.status] - Filter by status
 * @param {string} [filters.dateFrom] - Filter from date (ISO)
 * @param {string} [filters.dateTo] - Filter to date (ISO)
 * @returns {Array<DemolitionInventoryRecord>} - Matching records
 */
function getAllRecords(filters = {}) {
  let result = [...records];

  // Filter by jurisdiction
  if (filters.jurisdiction && filters.jurisdiction.trim()) {
    const jurisdictionLower = filters.jurisdiction.trim().toLowerCase();
    result = result.filter(r =>
      r.jurisdiction.toLowerCase().includes(jurisdictionLower)
    );
  }

  // Filter by authority type
  if (filters.authorityType && filters.authorityType.trim()) {
    const authorityLower = filters.authorityType.trim().toLowerCase();
    result = result.filter(r =>
      r.authorityType.toLowerCase().includes(authorityLower)
    );
  }

  // Filter by record type
  if (filters.recordType && filters.recordType.trim()) {
    const recordTypeLower = filters.recordType.trim().toLowerCase();
    result = result.filter(r =>
      r.recordType.toLowerCase().includes(recordTypeLower)
    );
  }

  // Filter by status
  if (filters.status && filters.status.trim()) {
    const statusLower = filters.status.trim().toLowerCase();
    result = result.filter(r =>
      r.status.toLowerCase().includes(statusLower)
    );
  }

  // Filter by date range
  if (filters.dateFrom) {
    const fromDate = new Date(filters.dateFrom);
    result = result.filter(r => new Date(r.effectiveDate) >= fromDate);
  }

  if (filters.dateTo) {
    const toDate = new Date(filters.dateTo);
    result = result.filter(r => new Date(r.effectiveDate) <= toDate);
  }

  // Sort deterministically: most recent first, then by ID
  result.sort((a, b) => {
    // First by effective date (newest first)
    const dateCompare = new Date(b.effectiveDate) - new Date(a.effectiveDate);
    if (dateCompare !== 0) return dateCompare;
    // Then by ID
    return a.id.localeCompare(b.id);
  });

  return result;
}

/**
 * Search records with plain-language and official-term search.
 * @param {string} query - Search query
 * @param {object} [filters] - Additional filter criteria
 * @returns {Array<DemolitionInventoryRecord>} - Matching records
 */
function searchRecords(query, filters = {}) {
  if (!query || query.trim().length === 0) {
    return getAllRecords(filters);
  }

  const searchTerm = query.trim().toLowerCase();
  const allRecords = getAllRecords(filters);

  return allRecords.filter(record => {
    // Search in title
    const titleMatch =
      (record.title && record.title.toLowerCase().includes(searchTerm)) ||
      // Search in responsible authority
      (record.responsibleAuthority &&
        record.responsibleAuthority.toLowerCase().includes(searchTerm)) ||
      // Search in jurisdiction
      (record.jurisdiction &&
        record.jurisdiction.toLowerCase().includes(searchTerm)) ||
      // Search in record type labels
      Object.values(RECORD_TYPE_LABELS)
        .some(label => label.toLowerCase().includes(searchTerm)) ||
      // Search in status labels
      Object.values(RECORD_STATUS_LABELS)
        .some(label => label.toLowerCase().includes(searchTerm)) ||
      // Search in source URL (document ref)
      (record.sourceProvenance &&
        record.sourceProvenance.documentRef &&
        record.sourceProvenance.documentRef.toLowerCase().includes(searchTerm));

    // Search in source URL
    const urlMatch =
      record.sourceProvenance && record.sourceProvenance.url
        ? record.sourceProvenance.url.toLowerCase().includes(searchTerm)
        : false;

    return titleMatch || urlMatch;
  });
}

/**
 * Get records that are currently active (published or verified, not superseded/retracted).
 * @returns {Array<DemolitionInventoryRecord>}
 */
function getActiveRecords() {
  return records.filter(r => r.isCurrentlyActive());
}

/**
 * Get records by jurisdiction.
 * @param {string} jurisdiction - Jurisdiction to filter by
 * @returns {Array<DemolitionInventoryRecord>}
 */
function getRecordsByJurisdiction(jurisdiction) {
  return getAllRecords({ jurisdiction });
}

/**
 * Get records by authority type.
 * @param {string} authorityType - Authority type to filter by
 * @returns {Array<DemolitionInventoryRecord>}
 */
function getRecordsByAuthorityType(authorityType) {
  return getAllRecords({ authorityType });
}

/**
 * Get records by record type.
 * @param {string} recordType - Record type to filter by
 * @returns {Array<DemolitionInventoryRecord>}
 */
function getRecordsByRecordType(recordType) {
  return getAllRecords({ recordType });
}

/**
 * Get superseded records (those that have been replaced).
 * @returns {Array<DemolitionInventoryRecord>}
 */
function getSupersededRecords() {
  return records.filter(r => r.status === RECORD_STATUS.SUPERSEDED);
}

/**
 * Get verified records (those that have been verified against official sources).
 * @returns {Array<DemolitionInventoryRecord>}
 */
function getVerifiedRecords() {
  return records.filter(r => r.status === RECORD_STATUS.VERIFIED);
}

/**
 * Get community observation records (unverified reports).
 * @returns {Array<DemolitionInventoryRecord>}
 */
function getCommunityObservationRecords() {
  return records.filter(r => r.status === RECORD_STATUS.COMMUNITY_OBSERVATION);
}

/**
 * Update an existing record.
 * @param {string} id - Record ID to update
 * @param {object} updateData - Data to update
 * @param {string} [updateData.status] - New status
 * @param {string} [updateData.title] - New title
 * @param {object} [updateData.sourceProvenance] - New source provenance
 * @param {Array} [updateData.relationships] - New relationships
 * @param {string} [updateData.changedBy] - Who made the change
 * @returns {DemolitionInventoryRecord|null} - The updated record or null if not found
 */
function updateRecord(id, updateData = {}, changedBy = 'system') {
  const index = records.findIndex(r => r.id === id);
  if (index === -1) return null;

  const record = records[index];

  // Update fields
  if (updateData.title !== undefined) record.title = updateData.title;
  if (updateData.effectiveDate !== undefined)
    record.effectiveDate = new Date(updateData.effectiveDate);
  if (updateData.noticeDate !== undefined)
    record.noticeDate = updateData.noticeDate ? new Date(updateData.noticeDate) : null;
  if (updateData.jurisdiction !== undefined) record.jurisdiction = updateData.jurisdiction;
  if (updateData.responsibleAuthority !== undefined)
    record.responsibleAuthority = updateData.responsibleAuthority;
  if (updateData.status !== undefined) record.updateStatus(updateData.status, changedBy);
  if (updateData.sourceProvenance !== undefined)
    record.updateSourceProvenance(updateData.sourceProvenance);
  if (updateData.relationships !== undefined) record.relationships = updateData.relationships;

  // Add to change history
  record.changeHistory = [
    ...record.changeHistory,
    {
      timestamp: new Date().toISOString(),
      changedBy,
      changes: ['record_updated'],
    },
  ];

  records[index] = record;
  return record;
}

/**
 * Delete/remove a record (soft delete - mark as retracted).
 * @param {string} id - Record ID to retract
 * @param {string} [changedBy] - Who made the change
 * @returns {DemolitionInventoryRecord|null} - The retracted record or null if not found
 */
function retractRecord(id, changedBy = 'system') {
  const record = getRecordById(id);
  if (!record) return null;

  record.updateStatus(RECORD_STATUS.RETRACTED, changedBy, 'Record formally retracted');

  records = records.filter(r => r.id !== id);

  // Add to change history
  if (record.changeHistory) {
    record.changeHistory = [
      ...record.changeHistory,
      {
        timestamp: new Date().toISOString(),
        changedBy,
        changes: ['record_retracted'],
      },
    ];
  }

  return record;
}

/**
 * Validate a record for required fields.
 * @param {object} recordData - Record data to validate
 * @returns {object} - Validation result with isValid and missingFields
 */
function validateRecordData(recordData) {
  const missingFields = [];

  if (!recordData.title || recordData.title.trim().length === 0) {
    missingFields.push('title');
  }

  if (!recordData.authorityType) {
    missingFields.push('authorityType');
  }

  if (!recordData.effectiveDate) {
    missingFields.push('effectiveDate');
  }

  if (!recordData.sourceUrl && recordData.sourceProvenance?.url === undefined) {
    missingFields.push('sourceUrl');
  }

  if (!recordData.recordType) {
    missingFields.push('recordType');
  }

  if (!recordData.jurisdiction) {
    missingFields.push('jurisdiction');
  }

  return {
    isValid: missingFields.length === 0,
    missingFields,
    errorMessage:
      missingFields.length > 0
        ? `Missing required fields: ${missingFields.join(', ')}`
        : null,
  };
}

/**
 * Check if a record source is stale.
 * @param {string} id - Record ID
 * @returns {object} - Staleness check result
 */
function checkSourceStaleness(id) {
  const record = getRecordById(id);
  if (!record) {
    return { isStale: true, error: 'Record not found' };
  }

  const isStale = record.isSourceStale();
  const staleWarning = record.getStaleWarning();

  return {
    isStale,
    staleWarning,
    lastVerified: record.sourceProvenance.lastVerifiedAt,
    daysSinceVerified:
      record.sourceProvenance.lastVerifiedAt
        ? Math.floor(
            (new Date() - new Date(record.sourceProvenance.lastVerifiedAt)) /
              (1000 * 60 * 60 * 24)
          )
        : null,
  };
}

/**
 * Export all records as JSON (for backup/export purposes).
 * @returns {Array<object>}
 */
function exportAllRecords() {
  return records.map(r => r.toJSON());
}

/**
 * Import records from JSON (for restoration/bulk import).
 * @param {Array<object)} jsonRecords - Records to import
 * @param {string} [conflictMode='error'] - How to handle conflicts ('error', 'override', 'merge')
 * @returns {object} - Import result with success count and errors
 */
function importRecords(jsonRecords, conflictMode = 'error') {
  let successCount = 0;
  const errors = [];
  const warnings = [];

  for (const jsonRecord of jsonRecords) {
    try {
      // Validate the record
      const validation = validateRecordData({
        title: jsonRecord.title,
        authorityType: jsonRecord.authorityType,
        effectiveDate: jsonRecord.effectiveDate,
        sourceUrl: jsonRecord.sourceProvenance?.url,
        recordType: jsonRecord.recordType,
        jurisdiction: jsonRecord.jurisdiction,
      });

      if (!validation.isValid) {
        errors.push({
          recordId: jsonRecord.id || 'unknown',
          error: `Validation failed: ${validation.errorMessage}`,
        });
        continue;
      }

      // Check for duplicate IDs
      const existingId = records.find(r => r.id === jsonRecord.id);
      if (existingId) {
        if (conflictMode === 'error') {
          errors.push({
            recordId: jsonRecord.id,
            error: 'Record with this ID already exists',
          });
          continue;
        } else if (conflictMode === 'override') {
          // Overwrite existing record
          const record = updateRecord(jsonRecord.id, {
            title: jsonRecord.title,
            authorityType: jsonRecord.authorityType,
            effectiveDate: jsonRecord.effectiveDate,
            noticeDate: jsonRecord.noticeDate,
            jurisdiction: jsonRecord.jurisdiction,
            responsibleAuthority: jsonRecord.responsibleAuthority,
            sourceProvenance: jsonRecord.sourceProvenance,
            recordType: jsonRecord.recordType,
            status: jsonRecord.status,
            relationships: jsonRecord.relationships,
          }, 'import_system');
          successCount++;
          continue;
        } else if (conflictMode === 'merge') {
          warnings.push({
            recordId: jsonRecord.id,
            warning: 'Record ID conflict - merging with existing',
          });
          // Merge: update existing record with new data
          const record = updateRecord(jsonRecord.id, {
            title: jsonRecord.title,
            authorityType: jsonRecord.authorityType,
            effectiveDate: jsonRecord.effectiveDate,
            noticeDate: jsonRecord.noticeDate,
            jurisdiction: jsonRecord.jurisdiction,
            responsibleAuthority: jsonRecord.responsibleAuthority,
            sourceProvenance: jsonRecord.sourceProvenance,
            recordType: jsonRecord.recordType,
            status: jsonRecord.status,
            relationships: [...record.relationships, ...(jsonRecord.relationships || [])],
          }, 'import_system');
          successCount++;
          continue;
        }
      }

      // Create new record
      const record = createRecord({
        title: jsonRecord.title,
        recordType: jsonRecord.recordType,
        authorityType: jsonRecord.authorityType,
        effectiveDate: jsonRecord.effectiveDate,
        noticeDate: jsonRecord.noticeDate,
        jurisdiction: jsonRecord.jurisdiction,
        responsibleAuthority: jsonRecord.responsibleAuthority,
        sourceProvenance: jsonRecord.sourceProvenance,
        relationships: jsonRecord.relationships || [],
      });
      successCount++;
    } catch (error) {
      errors.push({
        recordId: jsonRecord.id || 'unknown',
        error: error.message || 'Import failed',
      });
    }
  }

  return {
    successCount,
    totalCount: jsonRecords.length,
    errors,
    warnings,
  };
}

// Export all service functions
export {
  createRecord,
  getRecordById,
  getAllRecords,
  searchRecords,
  getActiveRecords,
  getRecordsByJurisdiction,
  getRecordsByAuthorityType,
  getRecordsByRecordType,
  getSupersededRecords,
  getVerifiedRecords,
  getCommunityObservationRecords,
  updateRecord,
  retractRecord,
  validateRecordData,
  checkSourceStaleness,
  exportAllRecords,
  importRecords,
};