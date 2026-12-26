/**
 * src/features/3142-road-cut-permission-tracker/models/permitModel.js
 * 
 * Data model for road-cut permits with provenance tracking.
 * 
 * Invariants:
 * - Permit IDs are unique and immutable once created
 * - Sensitive contractor contact details are never stored or exposed
 * - Every permit has source provenance trail
 * - Version dates and change history are preserved
 * - Restoration defects are tracked separately from original excavation records
 */

// ---------------------------------------------------------------------------
// PERMIT DATA MODEL
// ---------------------------------------------------------------------------

/**
 * Represents a road-cut permit issued for utility excavation.
 * 
 * @property {string} permitId - Unique permit identifier (e.g., 'PERMIT-2026-CHEN-001')
 * @property {string} roadSegment - Road segment or location description
 * @property {string} utilityPurpose - Type of utility (e.g., 'water', 'sewer', 'electricity', 'telecom')
 * @property {string} issuingAuthority - Authority that issued the permit
 * @property {string} validityStart - Permit start date
 * @property {string} validityEnd - Permit end date / expiration
 * @property {Object} sourceProvenance - Source tracking metadata
 * @property {Date} versionLastVerified - When the record was last verified
 * @property {Array<Object>} changeHistory - Audit trail of modifications
 * @property {boolean} isActive - Whether the permit is still active
 */
export class Permit {
  constructor(data = {}) {
    this.permitId = data.permitId || `PERMIT-${Date.now()}-${Math.floor(10000 + Math.random() * 90000)}`;
    this.roadSegment = data.roadSegment || '';
    this.utilityPurpose = data.utilityPurpose || '';
    this.issuingAuthority = data.issuingAuthority || '';
    this.validityStart = data.validityStart || '';
    this.validityEnd = data.validityEnd || '';
    
    // Source provenance tracking
    this.sourceProvenance = data.sourceProvenance || {
      type: 'authority_register',
      originalSource: 'municipal_record',
      capturedAt: new Date().toISOString(),
      verifiedBy: null,
      verificationStatus: 'pending',
      lastVerifiedAt: null,
    };
    
    // Version tracking
    this.versionLastVerified = data.versionLastVerified || new Date();
    
    // Change history for audit trail
    this.changeHistory = data.changeHistory || [];
    
    // Status
    this.isActive = data.isActive !== false; // default to true
    
    // Validate required fields
    if (!this.permitId || !this.roadSegment || !this.utilityPurpose || !this.issuingAuthority) {
      throw new Error('Permit must have permitId, roadSegment, utilityPurpose, and issuingAuthority.');
    }
    
    // Validate date format if provided
    if (this.validityStart && !/^\d{4}-\d\d-\d\d$/.test(this.validityStart)) {
      throw new Error('validityStart must be in YYYY-MM-DD format.');
    }
    if (this.validityEnd && !/^\d{4}-\d\d-\d\d$/.test(this.validityEnd)) {
      throw new Error('validityEnd must be in YYYY-MM-DD format.');
    }
    
    // Validate no forbidden PII (contractor details)
    if (hasForbiddenPII(this)) {
      throw new Error('Permit must not contain contractor contact details, phone numbers, or personal identifiers.');
    }
  }
  
  /**
   * Creates a shallow copy with updated fields
   */
  update(fields) {
    const newObj = { ...this, ...fields };
    // Add to change history
    newObj.changeHistory = [...this.changeHistory, {
      timestamp: new Date().toISOString(),
      changedBy: fields.changedBy || 'system',
      changes: Object.keys(fields).filter(k => this[k] !== fields[k]),
    }];
    return new Permit(newObj);
  }
  
  /**
   * Mark as verified with an authority
   */
  markVerified(authorityId) {
    return this.update({
      versionLastVerified: new Date(),
      sourceProvenance: {
        ...this.sourceProvenance,
        verifiedBy: authorityId,
        verificationStatus: 'verified',
        lastVerifiedAt: new Date(),
      },
    });
  }
  
  /**
   * Expire the permit (mark as inactive)
   */
  expire() {
    return this.update({ isActive: false });
  }
  
  /**
   * To JSON for serialization (strips methods, keeps data)
   */
  toJSON() {
    return {
      permitId: this.permitId,
      roadSegment: this.roadSegment,
      utilityPurpose: this.utilityPurpose,
      issuingAuthority: this.issuingAuthority,
      validityStart: this.validityStart,
      validityEnd: this.validityEnd,
      sourceProvenance: this.sourceProvenance,
      versionLastVerified: this.versionLastVerified.toISOString(),
      changeHistory: this.changeHistory,
      isActive: this.isActive,
    };
  }
  
  static fromJSON(json) {
    const permit = new Permit(json);
    // Ensure changeHistory is an array
    if (!Array.isArray(permit.changeHistory)) {
      permit.changeHistory = [];
    }
    // Convert date strings to Date objects
    if (typeof permit.versionLastVerified === 'string') {
      permit.versionLastVerified = new Date(permit.versionLastVerified);
    }
    if (permit.sourceProvenance && permit.sourceProvenance.lastVerifiedAt && typeof permit.sourceProvenance.lastVerifiedAt === 'string') {
      permit.sourceProvenance.lastVerifiedAt = new Date(permit.sourceProvenance.lastVerifiedAt);
    }
    // Ensure changeHistory entries have date objects
    permit.changeHistory = permit.changeHistory.map(entry => {
      if (entry.timestamp && typeof entry.timestamp === 'string') {
        return { ...entry, timestamp: new Date(entry.timestamp) };
      }
      return entry;
    });
    return permit;
  }
}

// ---------------------------------------------------------------------------
// RESTORATION DEFECT MODEL
// ---------------------------------------------------------------------------

/**
 * Represents a post-restoration defect observation for a road-cut excavation.
 * 
 * Defects are tracked separately from the original permit record, with a
 * reference to the originating permit ID. Location is bounded to the road
 * segment for privacy and searchability.
 * 
 * @property {string} defectId - Unique defect identifier
 * @property {string} permitId - Reference to the originating permit
 * @property {string} roadSegment - Road segment where defect observed
 * @property {string} defectDescription - Description of the restoration defect
 * @property {string} reportedDate - When the defect was reported
 * @property {string} restorationDeadline - Planned restoration completion date
 * @property {string} inspectionOutcome - Inspection result ('passed', 'failed', 'pending')
 * @property {Object} sourceProvenance - Source tracking metadata
 * @property {Date} versionLastVerified - When the record was last verified
 * @property {Array<Object>} changeHistory - Audit trail of modifications
 * @property {boolean} isActive - Whether the defect record is active
 */
export class RestorationDefect {
  constructor(data = {}) {
    this.defectId = data.defectId || `DEFECT-${Date.now()}-${Math.floor(10000 + Math.random() * 90000)}`;
    this.permitId = data.permitId || ''; // Reference to originating permit
    this.roadSegment = data.roadSegment || '';
    this.defectDescription = data.defectDescription || '';
    this.reportedDate = data.reportedDate || new Date().toISOString().slice(0, 10);
    this.restorationDeadline = data.restorationDeadline || ''; // Planned restoration completion date
    this.inspectionOutcome = data.inspectionOutcome || 'pending'; // 'passed', 'failed', 'pending'
    
    // Source provenance tracking
    this.sourceProvenance = data.sourceProvenance || {
      type: 'citizen_observation',
      originalSource: 'user_submission',
      capturedAt: new Date().toISOString(),
      verifiedBy: null,
      verificationStatus: 'pending',
      lastVerifiedAt: null,
    };
    
    // Version tracking
    this.versionLastVerified = data.versionLastVerified || new Date();
    
    // Change history for audit trail
    this.changeHistory = data.changeHistory || [];
    
    // Status
    this.isActive = data.isActive !== false; // default to true
    
    // Validate required fields
    if (!this.defectId || !this.roadSegment || !this.defectDescription) {
      throw new Error('Defect must have defectId, roadSegment, and defectDescription.');
    }
    
    // Validate date format if restorationDeadline provided
    if (this.restorationDeadline && !/^\d{4}-\d\d-\d\d$/.test(this.restorationDeadline)) {
      throw new Error('restorationDeadline must be in YYYY-MM-DD format.');
    }
    
    // Validate no forbidden PII
    if (hasForbiddenPII(this)) {
      throw new Error('Defect must not contain contractor contact details, phone numbers, or personal identifiers.');
    }
  }
  
  /**
   * Creates a shallow copy with updated fields
   */
  update(fields) {
    const newObj = { ...this, ...fields };
    // Add to change history
    newObj.changeHistory = [...this.changeHistory, {
      timestamp: new Date().toISOString(),
      changedBy: fields.changedBy || 'system',
      changes: Object.keys(fields).filter(k => this[k] !== fields[k]),
    }];
    return new RestorationDefect(newObj);
  }
  
  /**
   * Mark as verified (inspection completed)
   */
  markVerified() {
    return this.update({
      versionLastVerified: new Date(),
      sourceProvenance: {
        ...this.sourceProvenance,
        verifiedBy: 'authority_inspector',
        verificationStatus: 'verified',
        lastVerifiedAt: new Date(),
      },
      inspectionOutcome: this.inspectionOutcome,
    });
  }
  
  /**
   * Close the defect record (resolved)
   */
  close() {
    return this.update({ isActive: false });
  }
  
  /**
   * To JSON for serialization (strips methods, keeps data)
   */
  toJSON() {
    return {
      defectId: this.defectId,
      permitId: this.permitId,
      roadSegment: this.roadSegment,
      defectDescription: this.defectDescription,
      reportedDate: this.reportedDate,
      restorationDeadline: this.restorationDeadline,
      inspectionOutcome: this.inspectionOutcome,
      sourceProvenance: this.sourceProvenance,
      versionLastVerified: this.versionLastVerified.toISOString(),
      changeHistory: this.changeHistory,
      isActive: this.isActive,
    };
  }
  
  static fromJSON(json) {
    const defect = new RestorationDefect(json);
    // Ensure changeHistory is an array
    if (!Array.isArray(defect.changeHistory)) {
      defect.changeHistory = [];
    }
    // Convert date strings to Date objects
    if (typeof defect.versionLastVerified === 'string') {
      defect.versionLastVerified = new Date(defect.versionLastVerified);
    }
    if (defect.sourceProvenance && defect.sourceProvenance.lastVerifiedAt && typeof defect.sourceProvenance.lastVerifiedAt === 'string') {
      defect.sourceProvenance.lastVerifiedAt = new Date(defect.sourceProvenance.lastVerifiedAt);
    }
    // Ensure changeHistory entries have date objects
    defect.changeHistory = defect.changeHistory.map(entry => {
      if (entry.timestamp && typeof entry.timestamp === 'string') {
        return { ...entry, timestamp: new Date(entry.timestamp) };
      }
      return entry;
    });
    return defect;
  }
}

// ---------------------------------------------------------------------------
// PII SANITIZATION
// ---------------------------------------------------------------------------

/**
 * Checks if input contains forbidden PII patterns.
 * Patterns adapted from civicCaseDuplicateDetectorService.js
 */
const AADHAAR_RE = /\b\d{4}[\s]?\d{4}[\s]?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/;

export function hasForbiddenPII(input) {
  const s = typeof input === 'string' ? input : JSON.stringify(input || {});
  return AADHAAR_RE.test(s) || PAN_RE.test(s) || PHONE_RE.test(s);
}

// Individual classes are exported at their definition point above.
// This section is intentionally left blank to avoid duplicate exports.