/**
 * School Management Committee Meeting Notice, Minutes and Parent Participation Tracker
 * Business logic engine — separates data access, business rules, and state management
 * Feature #3178 - NSOC26 Level 3
 */

import {
  SMC_SOURCE_CATALOG,
  SMC_CATALOG_VERSION,
  SMC_SCHEMA_VERSION,
  SMC_SUPPORTED_AREAS,
  SMC_ALIASES,
  isValidIsoDate,
  validDate,
  indexRecords,
  searchRecords,
  validateSourceRecord,
  getSourceStatus,
  redactPII,
} from './schema.js';
import {
  SMCMeetingNotice,
  SMCMeetingMinutes,
  SMCParentParticipation,
  isValidStatusTransition,
} from './schema.js';

/**
 * Engine state constants
 */
export const ENGINE_STATE = {
  LOADING: 'loading',
  READY: 'ready',
  ERROR: 'error',
  EMPTY: 'empty',
};

/**
 * SMC Engine — core business logic
 * Separates: data access (catalog queries), business rules (status transitions, validation),
 * and presentation (summaries, formatting).
 */
export class SMCEngine {
  constructor(options = {}) {
    // Data source — in production this would be an API/client
    this.sourceCatalog = options.sourceCatalog || SMC_SOURCE_CATALOG;
    this.area = options.area || 'central';
    this._state = ENGINE_STATE.LOADING;
    this._error = null;
    this._records = [];
    this._filteredRecords = [];
    this._page = 1;
    this._pageSize = options.pageSize || 20;
    this._sortBy = options.sortBy || 'id';
    this._sortOrder = options.sortOrder || 'asc';
  }

  /** ==================== Data Access ==================== */

  /**
   * Load all records from the source catalog, with indexing and validation.
   * @returns {Promise<Array>} Array of validated SMCMeetingNotice instances
   */
  async loadRecords() {
    try {
      this._state = ENGINE_STATE.LOADING;
      this._error = null;

      // Index records (validates, deduplicates, sorts)
      const indexed = indexRecords(this.sourceCatalog);
      this._records = indexed.map((record) => SMCMeetingNotice.fromPlain(record));
      this._filteredRecords = [...this._records];

      // Apply area filter if not central
      if (this.area !== 'central') {
        this.setArea(this.area);
      }

      this._state = ENGINE_STATE.READY;
      return this._records;
    } catch (err) {
      this._state = ENGINE_STATE.ERROR;
      this._error = err.message || 'Failed to load SMC records';
      throw new Error(this._error);
    }
  }

  /**
   * Set the geographical/area filter (state/UT).
   * @param {string} area - State/UT from SMC_SUPPORTED_AREAS or 'central'
   */
  setArea(area) {
    this.area = area;
    this._filteredRecords = this._records.filter((record) => {
      const recordJurisdiction = record.jurisdiction?.scope;
      return recordJurisdiction === area || area === 'central';
    });
    // Reset to first page after filtering
    this._page = 1;
  }

  /**
   * Set the page for pagination.
   * @param {number} page - 1-based page number
   */
  setPage(page) {
    if (page < 1) page = 1;
    this._page = page;
    const start = (this._page - 1) * this._pageSize;
    const end = start + this._pageSize;
    this._pagedRecords = this._filteredRecords.slice(start, end);
  }

  /**
   * Set sorting criteria.
   * @param {string} field - Field to sort by (e.g., 'id', 'title', 'lastVerifiedDate')
   * @param {'asc' | 'desc'} order - Sort order
   */
  setSort(field, order = 'asc') {
    this._sortBy = field;
    this._sortOrder = order;
    this._filteredRecords.sort((a, b) => {
      const aVal = a.get ? a.get(field) || '' : String(a[field] || '');
      const bVal = b.get ? b.get(field) || '' : String(b[field] || '');
      if (this._sortOrder === 'asc') return aVal.localeCompare(bVal);
      return bVal.localeCompare(aVal);
    });
    this._page = 1; // reset to first page after sort
    this.setPage(1);
  }

  /** ==================== Business Rules ==================== */

  /**
   * Search records by phrase, optionally filtered by area and/or issue types.
   * @param {string} phrase - Search phrase
   * @param {Object} [options] - Search options
   * @param {string} [options.area] - Filter by state/area
   * @param {Array} [options.issueTypes] - Filter by supported issue types
   * @returns {Array} Matching records (SMCMeetingNotice instances)
   */
  search(phrase, { area, issueTypes } = {}) {
    const searchResults = searchRecords(this._filteredRecords || this._records, {
      area,
      phrase,
      issueTypes,
    });

    // Return as SMCMeetingNotice instances
    return searchResults.map((r) => SMCMeetingNotice.fromPlain(r));
  }

  /**
   * Get the status of a specific record.
   * @param {string} recordId - The record ID
   * @param {string} [today] - Today's date in YYYY-MM-DD format
   * @returns {Object} Status information
   */
  getRecordStatus(recordId, today = new Date().toISOString().slice(0, 10)) {
    const record = this._filteredRecords.find((r) => r.id === recordId);
    if (!record) return { status: 'not-found', error: `Record ${recordId} not found` };
    return record.getStatus(today);
  }

  /**
   * Check if a record is accessible (not stale, not expired, verified).
   * @param {string} recordId - The record ID
   * @param {string} [today] - Today's date in YYYY-MM-DD format
   * @returns {boolean} true if accessible
   */
  isRecordAccessible(recordId, today = new Date().toISOString().slice(0, 10)) {
    const record = this._filteredRecords.find((r) => r.id === recordId);
    if (!record) return false;
    return record.isAccessible(today);
  }

  /**
   * Get a summary for a specific record.
   * @param {string} recordId - The record ID
   * @returns {Object} Display summary
   */
  getRecordSummary(recordId) {
    const record = this._filteredRecords.find((r) => r.id === recordId);
    if (!record) return { error: `Record ${recordId} not found` };
    return record.getSummary();
  }

  /** ==================== Status Transitions ==================== */

  /**
   * Validate that a status transition is allowable.
   * @param {string} from - Current status
   * @param {string} to - Target status
   * @param {string} category - 'notice' | 'minutes' | 'participation' | 'verification'
   * @returns {boolean} true if transition is allowed
   */
  canTransition(from, to, category = 'verification') {
    return isValidStatusTransition(from, to, category);
  }

  /**
   * Apply a status transition to a record, with validation.
   * This is a pure business-rule operation; actual persistence is handled by the data layer.
   * @param {string} recordId - The record ID
   * @param {string} to - Target status
   * @param {string} category - 'notice' | 'minutes' | 'participation' | 'verification'
   * @returns {Object} { valid, error, from, to }
   */
  transitionStatus(recordId, to, category = 'verification') {
    const record = this._filteredRecords.find((r) => r.id === recordId);
    if (!record) return { valid: false, error: `Record ${recordId} not found`, from: null, to };

    const from = record.getStatus().status;

    if (!this.canTransition(from, to, category)) {
      return {
        valid: false,
        error: `Transition from "${from}" to "${to}" is not allowed for category "${category}"`,
        from,
        to,
      };
    }

    // Apply the transition — update the record's verificationStatus
    // Note: this is a business-rule mutation; actual DB/persistence is separate
    record.verificationStatus = to;

    return {
      valid: true,
      error: null,
      from,
      to,
      message: `Status transitioned from "${from}" to "${${"to"} ${to}"}`,
    };
  }

  /** ==================== PII Redaction ==================== */

  /**
   * Redact any PII from a record or summary.
   * @param {string} recordId - The record ID
   * @returns {Object} Redacted summary
   */
  redactRecordPII(recordId) {
    const record = this._filteredRecords.find((r) => r.id === recordId);
    if (!record) return { error: `Record ${recordId} not found` };

    // Redact the source URL and any PII in the record
    const redactedSource = redactPII(record.source);
    record.source = { ...record.source, url: redactedSource.url || record.source.url };

    // Return a redacted summary
    return {
      id: record.id,
      title: record.title,
      jurisdiction: record.jurisdiction?.scope,
      verificationStatus: record.verificationStatus,
      lastVerified: record.lastVerifiedDate,
      published: record.publicationDate,
      sourceUrl: redactedSource.url,
      safeToDisplay: true,
    };
  }

  /** ==================== Parent Participation ==================== */

  /**
   * Create a new parent participation record.
   * @param {Object} params - Participation parameters
   * @param {string} params.parentId - Internal tracking ID (no PII)
   * @param {string} params.schoolId - School identifier
   * @param {Array} [params.meetingIds=[]] - IDs of SMC meetings attended
   * @param {Array} [params.agendaItemsRaised=[]] - IDs of agenda items raised
   * @param {string} [params.feedbackProvided=''] - PII-free feedback
   * @param {string} [params.preferredContactMethod='school'] - Contact method preference
   * @param {string} [params.lastMeetingDate] - Last meeting date YYYY-MM-DD
   * @param {number} [params.totalMeetings=0] - Total meetings attended
   * @param {number} [params.participationRate=0] - Participation percentage
   * @param {string} [params.verificationStatus='tracked'] - Status
   * @returns {SMCParentParticipation} New participation instance
   */
  createParentParticipation({
    parentId,
    schoolId,
    meetingIds = [],
    agendaItemsRaised = [],
    feedbackProvided = '',
    preferredContactMethod = 'school',
    lastMeetingDate,
    totalMeetings = 0,
    participationRate = 0,
    verificationStatus = 'tracked',
  }) {
    return new SMCParentParticipation({
      parentId,
      schoolId,
      meetingIds,
      agendaItemsRaised,
      feedbackProvided,
      preferredContactMethod,
      lastMeetingDate,
      totalMeetings,
      participationRate,
      verificationStatus,
    });
  }

  /**
   * Update a parent participation record with new data.
   * @param {SMCParentParticipation} participation - Existing participation instance
   * @param {Object} updates - Partial updates
   * @returns {SMCParentParticipation} Updated instance
   */
  updateParentParticipation(participation, updates) {
    const fields = {
      ...participation.toJSON(),
      ...updates,
    };

    // Re-create the instance with validated fields
    return SMCParentParticipation.fromPlain(fields);
  }

  /** ==================== Getters for presentation ==================== */

  /**
   * Get the current state of the engine.
   * @returns {string} One of ENGINE_STATE values
   */
  get state() {
    return this._state;
  }

  /**
   * Get any error message.
   * @returns {string | null} Error message or null
   */
  get error() {
    return this._error;
  }

  /**
   * Get the current page of records.
   * @returns {Array} Current page of SMCMeetingNotice instances
   */
  getCurrentPage() {
    return this._pagedRecords || [];
  }

  /**
   * Get pagination information.
   * @returns {Object} { page, pageSize, totalRecords, totalPages }
   */
  getPaginationInfo() {
    const totalRecords = this._filteredRecords.length;
    const totalPages = Math.ceil(totalRecords / this._pageSize) || 1;
    return {
      page: this._page,
      pageSize: this._pageSize,
      totalRecords,
      totalPages,
    };
  }

  /**
   * Get filtered records count.
   * @returns {number} Number of filtered records
   */
  getFilteredCount() {
    return this._filteredRecords.length;
  }

  /**
   * Get all unique areas/states available in the catalog.
   * @returns {Array} List of supported areas
   */
  getAreas() {
    return [...SMC_SUPPORTED_AREAS];
  }

  /**
   * Get all unique verification statuses available.
   * @returns {Array} List of verification statuses
   */
  getVerificationStatuses() {
    return ['verified', 'partial', 'unverified', 'conflicting', 'expired', 'missing'];
  }

  /**
   * Get search suggestions/phrases based on catalog aliases.
   * @returns {Array} Search phrase suggestions
   */
  getSearchSuggestions() {
    return Object.values(SMC_ALIASES);
  }
}
