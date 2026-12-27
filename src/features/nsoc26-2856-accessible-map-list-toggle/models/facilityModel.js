/**
 * src/features/nsoc26-2856-accessible-map-list-toggle/models/facilityModel.js
 *
 * Data model for nearby civic facilities with provenance tracking,
 * status management, and audit trail.
 *
 * Invariants:
 * - Sensitive location information (exact GPS coordinates) is never stored
 *   directly; only approximate area/grid references are kept
 * - Every facility has a source provenance trail
 * - Version dates and change history are preserved
 * - Status transitions (draft → submitted → official) are auditable
 */

// ---------------------------------------------------------------------------
// FACILITY DATA MODEL
// ---------------------------------------------------------------------------

/**
 * Represents a nearby civic facility with full provenance tracking.
 *
 * @property {string} facilityId - Unique facility identifier (e.g., CF-2026-WD3-001)
 * @property {string} title - Facility name (e.g., 'General Hospital', 'District Hospital')
 * @property {string} description - Description of the facility and services offered
 * @property {string} category - Category of civic facility (e.g., 'Health', 'Education', 'Post', 'Police')
 * @property {string} jurisdiction - Geographic jurisdiction (e.g., 'Delhi Ward 5', 'Mumbai South')
 * @property {string} submittedBy - User ID or 'citizen_local'
 * @property {Date} submittedAt - Timestamp of original submission
 * @property {string} status - Current status: 'draft', 'submitted', or 'official'
 * @property {Object} sourceProvenance - Source tracking metadata
 * @property {Date} versionLastVerified - When the record was last verified
 * @property {Array<Object>} changeHistory - Audit trail of modifications
 * @property {Object} location - Approximate location (area/grid, not exact coordinates)
 * @property {number} distance - Calculated distance from user's location (km), optional
 * @property {Array<Object>} statusTransitionHistory - History of status changes
 */
export class Facility {
  constructor(data = {}) {
    this.facilityId = data.facilityId || `CF-${Date.now()}-${Math.floor(10000 + Math.random() * 90000)}`;
    this.title = data.title || '';
    this.description = data.description || '';
    this.category = data.category || '';
    this.jurisdiction = data.jurisdiction || '';
    this.submittedBy = data.submittedBy || 'citizen_local';
    this.submittedAt = data.submittedAt ? new Date(data.submittedAt) : new Date();
    this.status = data.status || FACILITY_STATUS.DRAFT; // draft, submitted, official
    this.sourceProvenance = data.sourceProvenance || {
      type: 'citizen_submission',
      originalSource: 'user_input',
      capturedAt: new Date().toISOString(),
      verifiedBy: null,
      verificationStatus: 'pending',
      lastVerifiedAt: null,
    };
    this.versionLastVerified = data.versionLastVerified || new Date();
    this.changeHistory = data.changeHistory || [];
    this.location = data.location || { area: '', grid: '', formatted: '' };
    this.distance = data.distance || null; // in km, calculated from user location
    this.statusTransitionHistory = data.statusTransitionHistory || [];

    // Validate no forbidden PII in description
    if (hasForbiddenPII(this)) {
      throw new Error('Facility must not contain Aadhaar, PAN, or personal phone numbers.');
    }
  }

  /**
   * Creates a shallow copy with updated fields
   * @param {Object} fields - Fields to update
   * @returns {Facility} New Facility instance
   */
  update(fields) {
    const newObj = { ...this, ...fields };
    // Add to change history
    newObj.changeHistory = [...this.changeHistory, {
      timestamp: new Date().toISOString(),
      changedBy: fields.changedBy || 'system',
      changes: Object.keys(fields).filter(k => this[k] !== fields[k]),
    }];
    // Track status transition
    if (fields.status && fields.status !== this.status) {
      newObj.statusTransitionHistory = [...this.statusTransitionHistory, {
        from: this.status,
        to: fields.status,
        changedAt: new Date().toISOString(),
        changedBy: fields.changedBy || 'system',
      }];
    }
    return new Facility(newObj);
  }

  /**
   * Mark facility as submitted
   * @param {string} reviewerId - User ID or authority who submitted
   * @returns {Facility} New Facility instance with status 'submitted'
   */
  markSubmitted(reviewerId) {
    return this.update({
      status: FACILITY_STATUS.SUBMITTED,
      sourceProvenance: {
        ...this.sourceProvenance,
        verifiedBy: reviewerId,
        verificationStatus: 'submitted',
        lastVerifiedAt: new Date(),
      },
    });
  }

  /**
   * Mark facility as official (verified by authority)
   * @param {string} reviewerId - Authority reviewer ID
   * @returns {Facility} New Facility instance with status 'official'
   */
  markOfficial(reviewerId) {
    return this.update({
      status: FACILITY_STATUS.OFFICIAL,
      sourceProvenance: {
        ...this.sourceProvenance,
        verifiedBy: reviewerId,
        verificationStatus: 'verified',
        lastVerifiedAt: new Date(),
      },
    });
  }

  /**
   * Revert to draft status
   * @returns {Facility} New Facility instance with status 'draft'
   */
  revertToDraft() {
    return this.update({
      status: FACILITY_STATUS.DRAFT,
    });
  }

  /**
   * To JSON for serialization (strips methods, keeps data)
   * @returns {Object} JSON-compatible object
   */
  toJSON() {
    return {
      facilityId: this.facilityId,
      title: this.title,
      description: this.description,
      category: this.category,
      jurisdiction: this.jurisdiction,
      submittedBy: this.submittedBy,
      submittedAt: this.submittedAt.toISOString(),
      status: this.status,
      sourceProvenance: this.sourceProvenance,
      versionLastVerified: this.versionLastVerified.toISOString(),
      changeHistory: this.changeHistory,
      location: this.location,
      distance: this.distance,
      statusTransitionHistory: this.statusTransitionHistory,
    };
  }

  static fromJSON(json) {
    const facility = new Facility(json);
    // Ensure changeHistory is an array
    if (!Array.isArray(facility.changeHistory)) {
      facility.changeHistory = [];
    }
    // Convert date strings to Date objects
    if (typeof facility.versionLastVerified === 'string') {
      facility.versionLastVerified = new Date(facility.versionLastVerified);
    }
    if (typeof facility.submittedAt === 'string') {
      facility.submittedAt = new Date(facility.submittedAt);
    }
    if (facility.sourceProvenance && facility.sourceProvenance.lastVerifiedAt && typeof facility.sourceProvenance.lastVerifiedAt === 'string') {
      facility.sourceProvenance.lastVerifiedAt = new Date(facility.sourceProvenance.lastVerifiedAt);
    }
    // Ensure changeHistory entries have date objects
    facility.changeHistory = facility.changeHistory.map(entry => {
      if (entry.timestamp && typeof entry.timestamp === 'string') {
        return { ...entry, timestamp: new Date(entry.timestamp) };
      }
      return entry;
    });
    // Ensure statusTransitionHistory entries have date objects
    facility.statusTransitionHistory = facility.statusTransitionHistory.map(entry => {
      if (entry.changedAt && typeof entry.changedAt === 'string') {
        return { ...entry, changedAt: new Date(entry.changedAt) };
      }
      return entry;
    });
    return facility;
  }
}

// ---------------------------------------------------------------------------
// PII SANITIZATION
// ---------------------------------------------------------------------------

/**
 * Checks if input contains forbidden PII patterns.
 */
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/;

export function hasForbiddenPII(input) {
  const s = typeof input === 'string' ? input : JSON.stringify(input || {});
  return AADHAAR_RE.test(s) || PAN_RE.test(s) || PHONE_RE.test(s);
}

// Individual classes are exported at their definition point above.
// This section is intentionally left blank to avoid duplicate exports.

export const FACILITY_CATEGORIES = Object.freeze([
  'Health',
  'Education',
  'Post',
  'Police',
  'Fire',
  'Water',
  'Electricity',
  'Transport',
  'Waste',
  'Other',
]);

export const FACILITY_STATUS_LABELS = Object.freeze({
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  OFFICIAL: 'Official',
});