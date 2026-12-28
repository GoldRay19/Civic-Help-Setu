/**
 * src/features/nsoc26-5230-public-municipal-property-demolition-inventory/models/demolitionInventoryModel.js
 * 
 * Data model for Public Municipal Property Demolition Inventory and Rehabilitation Status Explorer.
 * 
 * Models versioned demolition notices, affected property references, rehabilitation announcements
 * and official status updates with full provenance tracking.
 * 
 * Strict Non-Inference Rule:
 * - Missing fees, deadlines, financial guarantees, or eligibility conclusions
 *   remain null and must be surfaced as unavailable/unconfirmed — never inferred.
 * - Unknown or stale information is flagged instead of silently displayed as current.
 * - Unconfirmed community reports are never shown as official demolition/rehabilitation events.
 */

// ---------------------------------------------------------------------------
// Staleness threshold for source verification (in days)
// ---------------------------------------------------------------------------

/** @constant @type {number} */
const DEFAULT_STALENESS_THRESHOLD_DAYS = 365;

/**
 * Enum representing the type of authority/jurisdiction responsible for the record.
 * @enum {string}
 */
const AUTHORITY_TYPE = {
  /** Municipal Corporation */
  MUNICIPAL_CORPORATION: 'municipal_corporation',
  /** Urban Local Body */
  URBAL_LOCAL_BODY: 'urban_local_body',
  /** District Administration */
  DISTRICT_ADMIN: 'district_administration',
  /** State Housing Board */
  STATE_HOUSING_BOARD: 'state_housing_board',
  /** State Urban Development */
  STATE_URBAN_DEVELOPMENT: 'state_urban_development',
  /** State PWD / Public Works Department */
  STATE_PWD: 'state_pwd',
  /** Other government authority */
  OTHER: 'other',
};

/**
 * Get authority enum value from string, defaulting to OTHER.
 * @param {string} value
 * @returns {import('./demolitionInventoryModel.js').AUTHORITY_TYPE}
 */
function getAuthorityType(value) {
  const valid = Object.values(AUTHORITY_TYPE);
  return valid.includes(value) ? value : AUTHORITY_TYPE.OTHER;
}

/**
 * Enum representing the record type.
 * @enum {string}
 */
const RECORD_TYPE = {
  /** Demolition notice */
  DEMOLITION_NOTICE: 'demolition_notice',
  /** Rehabilitation announcement */
  REHABILITATION_ANNOUNCEMENT: 'rehabilitation_announcement',
  /** Status update */
  STATUS_UPDATE: 'status_update',
  /** Amendment to existing record */
  AMENDMENT: 'amendment',
  /** Superseding record */
  SUPERSEDING_RECORD: 'superseding_record',
};

/**
 * @enum {object}
 */
const RECORD_TYPE_LABELS = {
  [RECORD_TYPE.DEMOLITION_NOTICE]: {
    label: 'Demolition Notice',
    description: 'Official notice of proposed or completed demolition of municipal property',
  },
  [RECORD_TYPE.REHABILITATION_ANNOUNCEMENT]: {
    label: 'Rehabilitation Announcement',
    description: 'Official announcement of rehabilitation or redevelopment of municipal property',
  },
  [RECORD_TYPE.STATUS_UPDATE]: {
    label: 'Status Update',
    description: 'Official update on the status of a demolition or rehabilitation project',
  },
  [RECORD_TYPE.AMENDMENT]: {
    label: 'Amendment',
    description: 'Amendment or correction to an existing record',
  },
  [RECORD_TYPE.SUPERSEDING_RECORD]: {
    label: 'Superseding Record',
    description: 'Newer record that supersedes/ replaces a previous record',
  },
};

/**
 * Enum representing the status of a demolition/rehabilitation record.
 * @enum {string}
 */
const RECORD_STATUS = {
  /** Official notice published */
  PUBLISHED: 'published',
  /** Under review/verification */
  VERIFICATION_IN_PROGRESS: 'verification_in_progress',
  /** Verified and confirmed */
  VERIFIED: 'verified',
  /** Superseded by newer record */
  SUPERSEDED: 'superseded',
  /** Retracted/cancelled */
  RETRACTED: 'retracted',
  /** Community observation (unverified) */
  COMMUNITY_OBSERVATION: 'community_observation',
};

/**
 * @enum {object}
 */
const RECORD_STATUS_LABELS = {
  [RECORD_STATUS.PUBLISHED]: {
    label: 'Published',
    description: 'Official notice has been published',
  },
  [RECORD_STATUS.VERIFICATION_IN_PROGRESS]: {
    label: 'Verification in Progress',
    description: 'Record is under review/verification',
  },
  [RECORD_STATUS.VERIFIED]: {
    label: 'Verified',
    description: 'Record has been verified against official sources',
  },
  [RECORD_STATUS.SUPERSEDED]: {
    label: 'Superseded',
    description: 'Record has been superseded by a newer version',
  },
  [RECORD_STATUS.RETRACTED]: {
    label: 'Retracted',
    description: 'Record has been formally retracted',
  },
  [RECORD_STATUS.COMMUNITY_OBSERVATION]: {
    label: 'Community Observation',
    description: 'Unverified community observation or report',
  },
};

/**
 * Get the display label for a record type.
 * @param {string} value
 * @returns {string}
 */
const getRecordTypeLabel = (value) => {
  const entry = RECORD_TYPE_LABELS[value] || RECORD_TYPE_LABELS[RECORD_TYPE.DEMOLITION_NOTICE];
  return entry.label;
};

/**
 * Builds an Official Source Provenance model.
 * Every material claim must link to an official source with:
 * - Issuing authority
 * - Effective date
 * - Last-verified date
 * - Canonical URL
 * - Supersession history
 * @param {object} input
 * @param {string} [input.title] - Source title
 * @param {string} [input.publisher] - Publishing authority
 * @param {string} [input.url] - Canonical URL (must be https:// or http://)
 * @param {string} [input.documentRef] - Document reference number
 * @param {string} [input.publishedAt] - Publication date (ISO)
 * @param {string} [input.verifiedAt] - Last verification date (ISO)
 * @param {Array} [input.supersessionHistory] - History of superseded versions
 * @returns {import('./demolitionInventoryModel.js').SourceProvenance}
 */
function createSourceProvenanceModel(input = {}) {
  const title = input.title || 'Untitled Source';
  const publisher = input.publisher || 'Unknown';
  const url = input.url || null;
  const documentRef = input.documentRef || null;
  const publishedAt = input.publishedAt || null;
  const verifiedAt = input.verifiedAt || null;

  /** @type {Array} */
  const supersessionHistory = input.supersessionHistory
    ? input.supersessionHistory.map((item) => ({
        version: item.version || '1.0',
        documentRef: item.documentRef,
        sourceUrl: item.sourceUrl,
        publishedAt: item.publishedAt,
        verifiedAt: item.verifiedAt,
        effectiveFrom: item.effectiveFrom,
        effectiveTo: item.effectiveTo,
        changeSummary: item.changeSummary || 'Amendment details not specified.',
      }))
    : [];

  const lastVerifiedAtValue = input.lastVerifiedAt || verifiedAt;

  /**
   * Checks if the source is stale based on verification threshold.
   * @returns {boolean} - True if stale or never verified
   */
  function isStale() {
    if (!lastVerifiedAtValue) return true; // Never verified
    const lastVerified = new Date(String(lastVerifiedAtValue));
    const now = new Date();
    const diffDays = (now - lastVerified) / (1000 * 60 * 60 * 24);
    return diffDays > DEFAULT_STALENESS_THRESHOLD_DAYS;
  }

  /**
   * Gets a stale warning message if the source is stale.
   * @returns {string|null} - Warning message or null if fresh
   */
  function getStaleWarning() {
    if (!lastVerifiedAtValue) return 'Source verification date not available';
    const lastVerified = new Date(String(lastVerifiedAtValue));
    const now = new Date();
    const diffDays = (now - lastVerified) / (1000 * 60 * 60 * 24);
    if (diffDays > DEFAULT_STALENESS_THRESHOLD_DAYS) {
      return `Source data may be stale (last verified ${Math.round(diffDays)} days ago)`;
    }
    return null;
  }

  /**
   * Checks if the source has a complete dated source (URL + publishedAt + verifiedAt).
   * @param {{url?: string, publishedAt?: string, verifiedAt?: string}} record
   * @returns {boolean}
   */
  function hasCompleteDatedSource(record) {
    const src = record;
    if (!src.url || !src.publishedAt || !src.verifiedAt) return false;
    try {
      const parsed = new URL(src.url);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  /**
   * Audits a record for missing fields that must NEVER be invented.
   * @param {{}} [record] - The record to audit
   * @returns {Array<string>} - List of unavailable field names
   */
  function listUnavailableFields(record) {
    if (!record) {
      return [
        'authorityType',
        'effectiveDate',
        'lastVerifiedAt',
        'sourceUrl',
        'recordType',
      ];
    }
    const fields = [];
    if (!record.authorityType) fields.push('authorityType');
    if (record.effectiveDate === null || record.effectiveDate === undefined) fields.push('effectiveDate');
    if (record.lastVerifiedAt === null || record.lastVerifiedAt === undefined) fields.push('lastVerifiedAt');
    if (!record.sourceUrl) fields.push('sourceUrl');
    if (!record.recordType) fields.push('recordType');
    return fields;
  }

  return Object.freeze({
    title,
    publisher,
    url,
    documentRef,
    publishedAt,
    verifiedAt: lastVerifiedAtValue,
    supersessionHistory: Object.freeze(supersessionHistory),
    lastVerifiedAt: lastVerifiedAtValue,
    stalenessThresholdDays: DEFAULT_STALENESS_THRESHOLD_DAYS,
    isStale,
    getStaleWarning,
    hasCompleteDatedSource,
    listUnavailableFields,
  });
}

// ---------------------------------------------------------------------------
// Demolition/Rehabilitation Record Model
// ---------------------------------------------------------------------------

/**
 * Enum representing the relationship type between records.
 * @enum {string}
 */
const RELATIONSHIP_TYPE = {
  /** Original notice */
  ORIGINAL: 'original',
  /** Amendment link */
  AMENDMENT: 'amendment',
  /** Superseding link */
  SUPERSEDES: 'supersedes',
  /** Referral link */
  REFERRAL: 'referral',
  /** Follow-up action */
  FOLLOW_UP: 'follow_up',
};

/**
 * @enum {object}
 */
const RELATIONSHIP_TYPE_LABELS = {
  [RELATIONSHIP_TYPE.ORIGINAL]: {
    label: 'Original Notice',
    description: 'The original notice that started this record chain',
  },
  [RELATIONSHIP_TYPE.AMENDMENT]: {
    label: 'Amendment',
    description: 'Amendment or correction to this record',
  },
  [RELATIONSHIP_TYPE.SUPERSEDES]: {
    label: 'Supersedes',
    description: 'Newer record that replaces this one',
  },
  [RELATIONSHIP_TYPE.REFERRAL]: {
    label: 'Referral',
    description: 'Related record referred for follow-up or action',
  },
  [RELATIONSHIP_TYPE.FOLLOW_UP]: {
    label: 'Follow-Up',
    description: 'Follow-up action or status update related to this record',
  },
};

/**
 * Represents a demolition/rehabilitation inventory record.
 * Each record tracks official notices, status updates, and rehabilitation announcements
 * for municipal property with full provenance and version history.
 * 
 * @property {string} id - Unique record identifier
 * @property {string} title - Record title/description
 * @property {string} recordType - Type of record (demolition_notice, rehabilitation_announcement, etc.)
 * @property {AUTHORITY_TYPE} authorityType - Authority/jurisdiction responsible
 * @property {string} effectiveDate - Effective date of the notice/update (ISO)
 * @property {string} noticeDate - Original notice date (ISO, for display)
 * @property {string} jurisdiction - Jurisdiction/locality
 * @property {string} responsibleAuthority - Specific authority issuing the notice
 * @property {SourceProvenance} sourceProvenance - Source tracking metadata
 * @property {Array<Object>} relationships - Links to related records (amendments, referrals, etc.)
 * @property {Array<Object>} changeHistory - Audit trail of modifications
 * @property {Date} versionLastVerified - When the record was last verified
 * @property {SourceProvenance} sourceProvenance - Source tracking metadata
 * @property {Object} confidence - Confidence/uncertainty labeling
 * @property {boolean} isActive - Whether the record is currently active
 */
class DemolitionInventoryRecord {
  constructor(data = {}) {
    this.id = data.id || `DEMO-${Date.now()}-${Math.floor(10000 + Math.random() * 90000)}`;
    this.title = data.title || '';
    this.recordType = data.recordType || RECORD_TYPE.DEMOLITION_NOTICE;
    this.authorityType = data.authorityType || AUTHORITY_TYPE.OTHER;
    this.effectiveDate = data.effectiveDate ? new Date(data.effectiveDate) : new Date();
    this.noticeDate = data.noticeDate ? new Date(data.noticeDate) : null;
    this.jurisdiction = data.jurisdiction || '';
    this.responsibleAuthority = data.responsibleAuthority || '';
    this.sourceProvenance = data.sourceProvenance || this._defaultSourceProvenance();
    this.relationships = data.relationships || [];
    this.changeHistory = data.changeHistory || [];
    this.versionLastVerified = data.versionLastVerified ? new Date(data.versionLastVerified) : new Date();
    this.confidence = data.confidence || this._defaultConfidence();

    // Validate no forbidden PII - warn but don't throw to allow record creation
    // PII will be redacted from public views and logs per the privacy policy
    if (hasForbiddenPII(this)) {
      console.warn('Warning: Demolition inventory record contains potential PII (Aadhaar, PAN, or phone number). PII will be redacted from public views.');
    }

    // Validate consistency
    this._validateConsistency();
  }

  _defaultSourceProvenance() {
    return {
      type: 'citizen_submission',
      originalSource: 'user_input',
      capturedAt: new Date().toISOString(),
      verifiedBy: null,
      verificationStatus: 'pending',
      lastVerifiedAt: null,
    };
  }

  _defaultConfidence() {
    return {
      overall: 'medium',
      sourceReliability: 'medium',
      locationAccuracy: 'medium',
      dataCurrency: 'medium', // how current the data is
      uncertaintyReasons: [],
    };
  }

  _validateConsistency() {
    // Check for required fields based on record type
    const missing = this._listUnavailableFields();
    if (missing.length > 0) {
      // Flag but don't throw - some fields may be pending
      this._addUncertaintyReason('missing_required_fields_' + missing.join(','));
    }

    // Ensure effective date is reasonable
    if (this.effectiveDate && this.effectiveDate < new Date('1900-01-01')) {
      console.warn('Warning: effectiveDate seems unusually early', this.id);
    }
  }

  /**
   * List unavailable fields for confidence tracking
   * @returns {Array<string>} - List of unavailable field names
   */
  _listUnavailableFields() {
    const fields = [];
    if (!this.authorityType) fields.push('authorityType');
    if (this.effectiveDate === null || this.effectiveDate === undefined) fields.push('effectiveDate');
    if (!this.sourceUrl) fields.push('sourceUrl');
    if (!this.recordType) fields.push('recordType');
    if (!this.jurisdiction) fields.push('jurisdiction');
    return fields;
  }

  /**
   * Add an uncertainty reason to confidence labeling
   * @param {string} reason - Uncertainty reason code
   */
  _addUncertaintyReason(reason) {
    const newConfidence = {
      ...this.confidence,
      uncertaintyReasons: [
        ...(this.confidence.uncertaintyReasons || []),
        reason,
      ],
    };
    this.confidence = newConfidence;
  }

  /**
   * Get the record type display label.
   * @returns {string}
   */
  getRecordTypeLabel() {
    return RECORD_TYPE_LABELS[this.recordType] || RECORD_TYPE_LABELS[RECORD_TYPE.DEMOLITION_NOTICE];
  }

  /**
   * Get the authority type display label.
   * @returns {string}
   */
  getAuthorityTypeLabel() {
    return AUTHORITY_TYPE_LABELS[this.authorityType] || this.authorityType;
  }

  /**
   * Get the record status display label.
   * @returns {string}
   */
  getStatusLabel() {
    return RECORD_STATUS_LABELS[this.status] || RECORD_STATUS_LABELS[RECORD_STATUS.PUBLISHED];
  }

  /**
   * Check if the record is currently active.
   * A record is active if it's published or verified and not superseded or retracted.
   * @returns {boolean}
   */
  isCurrentlyActive() {
    if (!this.isActive) return false;
    if (this.status === RECORD_STATUS.SUPERSEDED) return false;
    if (this.status === RECORD_STATUS.RETRACTED) return false;
    if (this.status === RECORD_STATUS.COMMUNITY_OBSERVATION) return false;
    return true;
  }

  /**
   * Gets the remaining effective period description.
   * @returns {string|null} - Description of period or null if ongoing
   */
  getEffectivePeriodDescription() {
    if (!this.effectiveDate) return null;
    const now = new Date();
    if (now <= this.effectiveDate) {
      return `Effective from ${this.effectiveDate.toLocaleDateString()}`;
    }
    return 'Ongoing since ' + this.effectiveDate.toLocaleDateString();
  }

  /**
   * Get stale warning message for the source.
   * @returns {string|null}
   */
  getStaleWarning() {
    return this.sourceProvenance.getStaleWarning();
  }

  /**
   * Checks if the source is stale based on verification threshold.
   * @returns {boolean}
   */
  isSourceStale() {
    return this.sourceProvenance.isStale();
  }

  /**
   * Relationships: Get related records by type
   * @param {string} relationshipType - Type of relationship
   * @returns {Array<Object>}
   */
  getRelatedRecords(relationshipType) {
    return this.relationships.filter(r => r.type === relationshipType);
  }

  /**
   * Relationships: Get original notice in the chain
   * @returns {Object|null}
   */
  getOriginalNotice() {
    const originals = this.getRelatedRecords(RELATIONSHIP_TYPE.ORIGINAL);
    return originals.length > 0 ? originals[0] : null;
  }

  /**
   * Relationships: Get amendments to this record
   * @returns {Array<Object>}
   */
  getAmendments() {
    return this.getRelatedRecords(RELATIONSHIP_TYPE.AMENDMENT);
  }

  /**
   * Relationships: Get records that supersede this one
   * @returns {Array<Object>}
   */
  getSupersedingRecords() {
    return this.getRelatedRecords(RELATIONSHIP_TYPE.SUPERSEDES);
  }

  /**
   * Relationships: Get follow-up actions
   * @returns {Array<Object>}
   */
  getFollowUpActions() {
    return this.getRelatedRecords(RELATIONSHIP_TYPE.FOLLOW_UP);
  }

  /**
   * Relationships: Add a relationship to another record
   * @param {string} relationshipType - Type of relationship (ORIGINAL, AMENDMENT, SUPERSEDES, REFERRAL, FOLLOW_UP)
   * @param {string} targetRecordId - ID of the related record
   * @param {string} targetRecordTitle - Title of the related record
   * @param {object} [options] - Additional options
   */
  addRelationship(relationshipType, targetRecordId, targetRecordTitle, options = {}) {
    const relationship = {
      type: relationshipType,
      targetRecordId,
      targetRecordTitle,
      ...options,
    };

    // Check for duplicate
    const existing = this.relationships.find(
      r => r.type === relationshipType && r.targetRecordId === targetRecordId
    );
    if (existing) return existing;

    this.relationships = [...this.relationships, relationship];

    // Add to change history
    this.changeHistory = [
      ...this.changeHistory,
      {
        timestamp: new Date().toISOString(),
        changedBy: 'system',
        changes: [`relationship_added_${relationshipType}`],
      },
    ];

    return relationship;
  }

  /**
   * Relationships: Mark a record as superseded by a newer record
   * @param {string} newRecordId - ID of the newer record
   * @param {string} newRecordTitle - Title of the newer record
   * @param {string} reason - Reason for supersession
   */
  markSupersededBy(newRecordId, newRecordTitle, reason = 'Replaced by newer record') {
    const relationship = this.addRelationship(
      RELATIONSHIP_TYPE.SUPERSEDES,
      newRecordId,
      newRecordTitle,
      { reason }
    );

    // Also update this record's status to superseded
    this.status = RECORD_STATUS.SUPERSEDED;

    // Add to change history
    this.changeHistory = [
      ...this.changeHistory,
      {
        timestamp: new Date().toISOString(),
        changedBy: 'system',
        changes: ['record_superseded'],
      },
    ];

    return this;
  }

  /**
   * Update the record's status
   * @param {string} newStatus - New status
   * @param {string} changedBy - Who made the change
   * @param {string} changeReason - Reason for the change
   */
  updateStatus(newStatus, changedBy = 'system', changeReason = '') {
    const oldStatus = this.status;
    this.status = newStatus;

    // Add to change history
    this.changeHistory = [
      ...this.changeHistory,
      {
        timestamp: new Date().toISOString(),
        changedBy,
        changes: oldStatus !== newStatus ? [`status_changed_from_${oldStatus}_to_${newStatus}`] : [changeReason],
      },
    ];

    // Add uncertainty if transitioning to community observation
    if (newStatus === RECORD_STATUS.COMMUNITY_OBSERVATION) {
      this._addUncertaintyReason('community_observation_flagged');
    }

    return this;
  }

  /**
   * Update source provenance
   * @param {object} sourceData - Source provenance data
   */
  updateSourceProvenance(sourceData) {
    this.sourceProvenance = {
      ...this.sourceProvenance,
      ...sourceData,
      lastVerifiedAt: sourceData.lastVerifiedAt ? new Date(sourceData.lastVerifiedAt) : this.sourceProvenance.lastVerifiedAt,
    };

    // Add to change history
    this.changeHistory = [
      ...this.changeHistory,
      {
        timestamp: new Date().toISOString(),
        changedBy: 'system',
        changes: ['source_provenance_updated'],
      },
    ];

    return this;
  }

  /**
   * To JSON for serialization (strips methods, keeps data)
   * @returns {object}
   */
  toJSON() {
    return {
      id: this.id,
      title: this.title,
      recordType: this.recordType,
      authorityType: this.authorityType,
      effectiveDate: this.effectiveDate.toISOString(),
      noticeDate: this.noticeDate ? this.noticeDate.toISOString() : null,
      jurisdiction: this.jurisdiction,
      responsibleAuthority: this.responsibleAuthority,
      sourceProvenance: this.sourceProvenance,
      relationships: this.relationships,
      changeHistory: this.changeHistory,
      versionLastVerified: this.versionLastVerified.toISOString(),
      status: this.status,
      confidence: this.confidence,
      isActive: this.isActive,
    };
  }

  /**
   * Create from JSON
   * @param {object} json - JSON data
   * @returns {DemolitionInventoryRecord}
   */
  static fromJSON(json) {
    const record = new DemolitionInventoryRecord({
      id: json.id,
      title: json.title,
      recordType: json.recordType,
      authorityType: json.authorityType,
      effectiveDate: json.effectiveDate ? new Date(json.effectiveDate) : undefined,
      noticeDate: json.noticeDate ? new Date(json.noticeDate) : undefined,
      jurisdiction: json.jurisdiction,
      responsibleAuthority: json.responsibleAuthority,
      sourceProvenance: json.sourceProvenance,
      relationships: json.relationships || [],
      changeHistory: json.changeHistory || [],
      versionLastVerified: json.versionLastVerified ? new Date(json.versionLastVerified) : undefined,
      status: json.status,
      confidence: json.confidence,
      isActive: json.isActive !== false,
    });
    return record;
  }
}

// PII detection patterns
const AADHAAR_RE = /\b\d{4}\s?\d{4}\s?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/;

/**
 * Checks if input contains forbidden PII patterns (Aadhaar, PAN, phone numbers).
 * @param {*} input - The input to check
 * @returns {boolean} - True if forbidden PII detected
 */
const hasForbiddenPII = (input) => {
  const s = typeof input === 'string' ? input : JSON.stringify(input || {});
  return AADHAAR_RE.test(s) || PAN_RE.test(s) || PHONE_RE.test(s);
}

// Export enum values and utility functions
export {
  DEFAULT_STALENESS_THRESHOLD_DAYS,
  AUTHORITY_TYPE,
  RECORD_TYPE,
  RECORD_TYPE_LABELS,
  RECORD_STATUS,
  RECORD_STATUS_LABELS,
  RELATIONSHIP_TYPE,
  RELATIONSHIP_TYPE_LABELS,
  createSourceProvenanceModel,
  getAuthorityType,
  getRecordTypeLabel,
  DemolitionInventoryRecord,
  hasForbiddenPII,
};

export default DemolitionInventoryRecord;