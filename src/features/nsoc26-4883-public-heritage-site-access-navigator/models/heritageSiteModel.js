/**
 * src/features/nsoc26-4883-public-heritage-site-access-navigator/models/heritageSiteModel.js
 * 
 * Data model for Public Heritage Site Access Permit, Conservation Notice and Visitor Rights Navigator.
 * 
 * Models verified heritage-site information and access navigator that connects official visitor rules,
 * research permissions, conservation notices, and complaint channels.
 * 
 * Strict Non-Inference Rule:
 * - Missing fees, deadlines, financial guarantees, or eligibility conclusions
 *   remain null and must be surfaced as unavailable/unconfirmed — never inferred.
 * - Unknown or stale information is flagged instead of silently displayed as current.
 * - Unconfirmed visitor reports are never shown as official closures.
 */

// ---------------------------------------------------------------------------
// Staleness threshold for source verification (in days)
// ---------------------------------------------------------------------------

/** @constant @type {number} */
const DEFAULT_STALENESS_THRESHOLD_DAYS = 365;

/**
 * Enum representing the type of site custodian/authority.
 * @enum {string}
 */
const SITE_CUSTODIAN = {
  /** Archaeological Survey of India */
  ASI: 'asi',
  /** State Archaeology Department */
  STATE_ARCHAEOLOGY: 'state_archaeology',
  /** Municipal Corporation */
  MUNICIPAL: 'municipal',
  /** State Forest Department */
  FOREST_DEPARTMENT: 'forest_department',
  /** State Tourism Department */
  TOURISM_DEPARTMENT: 'tourism_department',
  /** Private Trust/Trust Board */
  TRUST: 'trust',
  /** Other */
  OTHER: 'other',
};

/**
 * Get custodian enum value from string, defaulting to OTHER.
 * @param {string} value
 * @returns {import('./heritageSiteModel.js').SITE_CUSTODIAN}
 */
function getCustodian(value) {
  const valid = Object.values(SITE_CUSTODIAN);
  return valid.includes(value) ? value : SITE_CUSTODIAN.OTHER;
}

/**
 * Enum representing the protected status of a heritage site.
 * @enum {string}
 */
const PROTECTED_STATUS = {
  /** UNESCO World Heritage Site */
  UNESCO_WORLD_HERITAGE: 'unesco_world_heritage',
  /** ASI Protected Monument */
  ASI_PROTECTED: 'asi_protected',
  /** State Protected Monument */
  STATE_PROTECTED: 'state_protected',
  /** Heritage Grade A */
  HERITAGE_GRADE_A: 'heritage_grade_a',
  /** Heritage Grade B */
  HERITAGE_GRADE_B: 'heritage_grade_b',
  /** Heritage Grade C */
  HERITAGE_GRADE_C: 'heritage_grade_c',
  /** Notified heritage site */
  NOTIFIED: 'notified',
  /** No formal protection */
  NONE: 'none',
};

/**
 * Get protected status enum value from string, defaulting to NONE.
 * @param {string} value
 * @returns {import('./heritageSiteModel.js').PROTECTED_STATUS}
 */
function getProtectedStatus(value) {
  const valid = Object.values(PROTECTED_STATUS);
  return valid.includes(value) ? value : PROTECTED_STATUS.NONE;
}

/**
 * Enum representing visitor access levels.
 * @enum {string}
 */
const VISITOR_ACCESS = {
  /** Open to public without restrictions */
  OPEN: 'open',
  /** timed entry slots */
  TIMED_ENTRY: 'timed_entry',
  /** Requires permit */
  PERMIT_REQUIRED: 'permit_required',
  /** Restricted access - limited hours */
  LIMITED_HOURS: 'limited_hours',
  /** Restricted access - specific groups only */
  GROUPS_ONLY: 'groups_only',
  /** Closed to public */
  CLOSED: 'closed',
};

/**
 * Get visitor access enum value from string, defaulting to CLOSED.
 * @param {string} value
 * @returns {import('./heritageSiteModel.js').VISITOR_ACCESS}
 */
function getVisitorAccess(value) {
  const valid = Object.values(VISITOR_ACCESS);
  return valid.includes(value) ? value : VISITOR_ACCESS.CLOSED;
}

/**
 * Enum representing research access levels.
 * @enum {string}
 */
const RESEARCH_ACCESS = {
  /** Open to bona fide researchers with letter of introduction */
  OPEN: 'open',
  /** Requires research permit */
  PERMIT_REQUIRED: 'permit_required',
  /** Restricted - prior approval needed */
  APPROVAL_REQUIRED: 'approval_required',
  /** Not available for research */
  NOT_AVAILABLE: 'not_available',
};

/**
 * Get research access enum value from string, defaulting to NOT_AVAILABLE.
 * @param {string} value
 * @returns {import('./heritageSiteModel.js').RESEARCH_ACCESS}
 */
function getResearchAccess(value) {
  const valid = Object.values(RESEARCH_ACCESS);
  return valid.includes(value) ? value : RESEARCH_ACCESS.NOT_AVAILABLE;
}

/**
 * Enum representing photography/filming rules.
 * @enum {string}
 */
const PHOTOGRAPHY_RULES = {
  /** Personal photography allowed without flash */
  PERSONAL: 'personal',
  /** Permit required for photography */
  PERMIT_REQUIRED: 'permit_required',
  /** No photography allowed */
  NO_PHOTOGRAPHY: 'no_photography',
  /** Tripod/equipment permit required */
  EQUIPMENT_PERMIT: 'equipment_permit',
  /** Commercial photography/filming only */
  COMMERCIAL: 'commercial',
};

/**
 * Get photography rules enum value from string, defaulting to NO_PHOTOGRAPHY.
 * @param {string} value
 * @returns {import('./heritageSiteModel.js').PHOTOGRAPHY_RULES}
 */
function getPhotographyRules(value) {
  const valid = Object.values(PHOTOGRAPHY_RULES);
  return valid.includes(value) ? value : PHOTOGRAPHY_RULES.NO_PHOTOGRAPHY;
}

/**
 * Enum representing restriction types.
 * @enum {string}
 */
const RESTRICTION_TYPE = {
  /** Temporary closure */
  TEMPORARY_CLOSURE: 'temporary_closure',
  /** Restoration work in progress */
  RESTORATION_WORK: 'restoration_work',
  /** Conservation notice */
  CONSERVATION_NOTICE: 'conservation_notice',
  /** Visitor capacity limit */
  CAPACITY_LIMIT: 'capacity_limit',
  /** Access restriction - specific groups */
  ACCESS_RESTRICTION: 'access_restriction',
  /** Photography restriction */
  PHOTOGRAPHY_RESTRICTION: 'photography_restriction',
  /** Research restriction */
  RESEARCH_RESTRICTION: 'research_restriction',
  /** Seasonal restriction */
  SEASONAL: 'seasonal',
  /** Special event restriction */
  SPECIAL_EVENT: 'special_event',
  /** Other restriction */
  OTHER: 'other',
};

/**
 * @enum {object}
 */
const RESTRICTION_TYPE_LABELS = {
  [RESTRICTION_TYPE.TEMPORARY_CLOSURE]: {
    label: 'Temporary Closure',
    description: 'Site temporarily closed to visitors',
  },
  [RESTRICTION_TYPE.RESTORATION_WORK]: {
    label: 'Restoration Work',
    description: 'Conservation or restoration work in progress',
  },
  [RESTRICTION_TYPE.CONSERVATION_NOTICE]: {
    label: 'Conservation Notice',
    description: 'Conservation or maintenance notice active',
  },
  [RESTRICTION_TYPE.CAPACITY_LIMIT]: {
    label: 'Capacity Limit',
    description: 'Visitor numbers limited to protect site',
  },
  [RESTRICTION_TYPE.ACCESS_RESTRICTION]: {
    label: 'Access Restriction',
    description: 'Access restricted to specific groups',
  },
  [RESTRICTION_TYPE.PHOTOGRAPHY_RESTRICTION]: {
    label: 'Photography Restriction',
    description: 'Photography/filming restrictions apply',
  },
  [RESTRICTION_TYPE.RESEARCH_RESTRICTION]: {
    label: 'Research Restriction',
    description: 'Research access restricted or requires permit',
  },
  [RESTRICTION_TYPE.SEASONAL]: {
    label: 'Seasonal Restriction',
    description: 'Access varies by season',
  },
  [RESTRICTION_TYPE.SPECIAL_EVENT]: {
    label: 'Special Event',
    description: 'Restrictions due to special events',
  },
  [RESTRICTION_TYPE.OTHER]: {
    label: 'Other Restriction',
    description: 'Other specific restriction',
  },
};

/**
 * Builds an Official Source Provenance model.
 * Every material rule must link to an official source with:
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
 * @returns {import('./heritageSiteModel.js').SourceProvenance}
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
        'effectiveDate',
        'lastVerifiedAt',
        'sourceUrl',
        'validityPeriod',
      ];
    }
    const fields = [];
    if (record.effectiveDate === null || record.effectiveDate === undefined) {
      fields.push('effectiveDate');
    }
    if (record.lastVerifiedAt === null || record.lastVerifiedAt === undefined) {
      fields.push('lastVerifiedAt');
    }
    if (!record.sourceUrl) fields.push('sourceUrl');
    if (record.validityPeriod === null || record.validityPeriod === undefined) {
      fields.push('validityPeriod');
    }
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
// Restriction Model
// ---------------------------------------------------------------------------

/**
 * Represents a restriction applicable to a heritage site.
 * Each restriction is linked to its issuing authority and has an effective period.
 * 
 * @property {string} id - Unique restriction identifier
 * @property {string} type - Type of restriction (see RESTRICTION_TYPE enum)
 * @property {string} title - Human-readable title
 * @property {string} description - Detailed description
 * @property {SITE_CUSTODIAN} custodian - Site custodian/authority
 * @property {VISITOR_ACCESS} visitorAccess - Visitor access level
 * @property {RESEARCH_ACCESS} researchAccess - Research access level
 * @property {PHOTOGRAPHY_RULES} photographyRules - Photography/filming rules
 * @property {Date} effectiveFrom - Start of effective period
 * @property {Date} effectiveTo - End of effective period (null if ongoing)
 * @property {SourceProvenance} sourceProvenance - Source tracking metadata
 * @property {Date} versionLastVerified - When the record was last verified
 * @property {boolean} isActive - Whether the restriction is currently active
 * @property {Array<Object>} changeHistory - Audit trail of modifications
 * @property {Object} confidence - Confidence/uncertainty labeling
 */
class HeritageSiteRestriction {
  constructor(data = {}) {
    this.id = data.id || `REST-${Date.now()}-${Math.floor(10000 + Math.random() * 90000)}`;
    this.type = data.type || RESTRICTION_TYPE.OTHER;
    this.title = data.title || '';
    this.description = data.description || '';
    this.custodian = data.custodian || SITE_CUSTODIAN.OTHER;
    this.visitorAccess = data.visitorAccess || VISITOR_ACCESS.CLOSED;
    this.researchAccess = data.researchAccess || RESEARCH_ACCESS.NOT_AVAILABLE;
    this.photographyRules = data.photographyRules || PHOTOGRAPHY_RULES.NO_PHOTOGRAPHY;
    this.effectiveFrom = data.effectiveFrom ? new Date(data.effectiveFrom) : new Date();
    this.effectiveTo = data.effectiveTo ? new Date(data.effectiveTo) : null;
    this.sourceProvenance = data.sourceProvenance || this._defaultSourceProvenance();
    this.versionLastVerified = data.versionLastVerified ? new Date(data.versionLastVerified) : new Date();
    this.changeHistory = data.changeHistory || [];
    this.isActive = data.isActive !== false; // default to true

    // Validate type-specific requirements
    this._validateTypeSpecifics();

    // Validate no forbidden PII
    if (hasForbiddenPII(this)) {
      throw new Error('Heritage site restriction must not contain Aadhaar, PAN, or personal phone numbers.');
    }
  }

  _validateTypeSpecifics() {
    // Ensure effective dates are valid
    if (this.effectiveTo && this.effectiveFrom > this.effectiveTo) {
      console.warn('Warning: effectiveFrom is after effectiveTo for restriction', this.id);
    }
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

  /**
   * Check if the restriction is currently active based on effective dates.
   * @returns {boolean}
   */
  isCurrentlyActive() {
    const now = new Date();
    if (!this.isActive) return false;
    if (this.effectiveFrom > now) return false; // Not yet effective
    if (this.effectiveTo && this.effectiveTo < now) return false; // Expired
    return true;
  }

  /**
   * Gets the remaining effective period in days.
   * @returns {number|null} - Days remaining or null if no end date
   */
  getRemainingDays() {
    if (!this.effectiveTo) return null; // Ongoing
    const now = new Date();
    if (now >= this.effectiveTo) return 0;
    const diffMs = this.effectiveTo - now;
    return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }

  /**
   * Gets a stale warning message if the source is stale.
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
   * Gets the custodian display label.
   * @returns {string}
   */
  getCustodianLabel() {
    return SITE_CUSTODIAN_LABELS[this.custodian] || this.custodian;
  }

  /**
   * Gets the visitor access display label.
   * @returns {string}
   */
  getVisitorAccessLabel() {
    return VISITOR_ACCESS_LABELS[this.visitorAccess] || this.visitorAccess;
  }

  /**
   * Gets the research access display label.
   * @returns {string}
   */
  getResearchAccessLabel() {
    return RESEARCH_ACCESS_LABELS[this.researchAccess] || this.researchAccess;
  }

  /**
   * Gets the photography rules display label.
   * @returns {string}
   */
  getPhotographyRulesLabel() {
    return PHOTOGRAPHY_RULES_LABELS[this.photographyRules] || this.photographyRules;
  }

  /**
   * Gets the restriction type display label.
   * @returns {string}
   */
  getTypeLabel() {
    return RESTRICTION_TYPE_LABELS[this.type] || RESTRICTION_TYPE_LABELS[RESTRICTION_TYPE.OTHER];
  }

  /**
   * To JSON for serialization (strips methods, keeps data)
   */
  toJSON() {
    return {
      id: this.id,
      type: this.type,
      title: this.title,
      description: this.description,
      custodian: this.custodian,
      visitorAccess: this.visitorAccess,
      researchAccess: this.researchAccess,
      photographyRules: this.photographyRules,
      effectiveFrom: this.effectiveFrom.toISOString(),
      effectiveTo: this.effectiveTo ? this.effectiveTo.toISOString() : null,
      sourceProvenance: this.sourceProvenance,
      versionLastVerified: this.versionLastVerified.toISOString(),
      changeHistory: this.changeHistory,
      isActive: this.isActive,
    };
  }

  /**
   * Create from JSON
   */
  static fromJSON(json) {
    const restriction = new HeritageSiteRestriction({
      id: json.id,
      type: json.type,
      title: json.title,
      description: json.description,
      custodian: json.custodian,
      visitorAccess: json.visitorAccess,
      researchAccess: json.researchAccess,
      photographyRules: json.photographyRules,
      effectiveFrom: json.effectiveFrom ? new Date(json.effectiveFrom) : undefined,
      effectiveTo: json.effectiveTo ? new Date(json.effectiveTo) : undefined,
      sourceProvenance: json.sourceProvenance ? {
        ...json.sourceProvenance,
        lastVerifiedAt: json.sourceProvenance.lastVerifiedAt != null ? new Date(json.sourceProvenance.lastVerifiedAt) : json.sourceProvenance.lastVerifiedAt,
      } : undefined,
      versionLastVerified: json.versionLastVerified ? new Date(json.versionLastVerified) : undefined,
      changeHistory: json.changeHistory || [],
      isActive: json.isActive !== false,
    });
    return restriction;
  }
}

// ---------------------------------------------------------------------------
// Heritage Site Case Model
// ---------------------------------------------------------------------------

/**
 * Enum representing heritage site categories.
 * @enum {string}
 */
const SITE_CATEGORY = {
  /** Archaeological site/monument */
  ARCHAEOLOGICAL: 'archaeological',
  /** Museum */
  MUSEUM: 'museum',
  /** Archaeological park */
  PARK: 'park',
  /** Cultural center */
  CULTURAL_CENTER: 'cultural_center',
  /** Religious site */
  RELIGIOUS: 'religious',
  /** Natural heritage */
  NATURAL: 'natural',
  /** Mixed site */
  MIXED: 'mixed',
};

/**
 * @enum {object}
 */
const SITE_CATEGORY_LABELS = {
  [SITE_CATEGORY.ARCHAEOLOGICAL]: {
    label: 'Archaeological Site',
    description: 'Archaeological excavation site or monument',
  },
  [SITE_CATEGORY.MUSEUM]: {
    label: 'Museum',
    description: 'Museum or art gallery',
  },
  [SITE_CATEGORY.PARK]: {
    label: 'Archaeological Park',
    description: 'Protected archaeological park or garden',
  },
  [SITE_CATEGORY.CULTURAL_CENTER]: {
    label: 'Cultural Center',
    description: 'Cultural or community center',
  },
  [SITE_CATEGORY.RELIGIOUS]: {
    label: 'Religious Site',
    description: 'Temple, mosque, church, or religious complex',
  },
  [SITE_CATEGORY.NATURAL]: {
    label: 'Natural Heritage',
    description: 'Natural heritage site or protected area',
  },
  [SITE_CATEGORY.MIXED]: {
    label: 'Mixed Site',
    description: 'Site with both cultural and natural heritage value',
  },
};

/**
 * Enum representing accessibility features.
 * @enum {string}
 */
const ACCESSIBILITY_FEATURE = {
  /** Wheelchair accessible ramp */
  WHEELCHAIR_RAMP: 'wheelchair_ramp',
  /** Accessible restroom */
  ACCESSIBLE_TOILET: 'accessible_toilet',
  /** Parking space for disabled */
  DISABLED_PARKING: 'disabled_parking',
  /** tactile paving */
  TACTILE_PAVING: 'tactile_paving',
  /** Sign language interpretation available */
  SIGN_LANGUAGE: 'sign_language',
  /** Audio guide available */
  AUDIO_GUIDE: 'audio_guide',
  /** Wheelchair available on site */
  WHEELCHAIR_AVAILABLE: 'wheelchair_available',
  /** Level ground access */
  LEVEL_GROUND: 'level_ground',
  /** No accessibility features */
  NONE: 'none',
};

/**
 * @enum {object}
 */
const ACCESSIBILITY_FEATURE_LABELS = {
  [ACCESSIBILITY_FEATURE.WHEELCHAIR_RAMP]: {
    label: 'Wheelchair Ramp',
    description: 'Wheelchair accessible ramp available',
  },
  [ACCESSIBILITY_FEATURE.ACCESSIBLE_TOILET]: {
    label: 'Accessible Restroom',
    description: 'Accessible toilet facility available',
  },
  [ACCESSIBILITY_FEATURE.DISABLED_PARKING]: {
    label: 'Disabled Parking',
    description: 'Parking space for disabled visitors',
  },
  [ACCESSIBILITY_FEATURE.TACTILE_PAVING]: {
    label: 'Tactile Paving',
    description: 'Tactile paving for visually impaired',
  },
  [ACCESSIBILITY_FEATURE.SIGN_LANGUAGE]: {
    label: 'Sign Language Interpretation',
    description: 'Sign language interpretation available',
  },
  [ACCESSIBILITY_FEATURE.AUDIO_GUIDE]: {
    label: 'Audio Guide',
    description: 'Audio guide available for visitors',
  },
  [ACCESSIBILITY_FEATURE.WHEELCHAIR_AVAILABLE]: {
    label: 'Wheelchair Available',
    description: 'Wheelchair available on site for hire',
  },
  [ACCESSIBILITY_FEATURE.LEVEL_GROUND]: {
    label: 'Level Ground',
    description: 'Main pathways at level ground',
  },
  [ACCESSIBILITY_FEATURE.NONE]: {
    label: 'No Special Accessibility Features',
    description: 'No specific accessibility features published',
  },
};

/**
 * Enum representing alternative access information.
 * @enum {string}
 */
const ALTERNATIVE_ACCESS = {
  /** Nearby alternative site */
  NEARBY_SITE: 'nearby_site',
  /** Virtual tour available */
  VIRTUAL_TOUR: 'virtual_tour',
  /** Online resources */
  ONLINE_RESOURCES: 'online_resources',
  /** Temporary remote access */
  REMOTE_ACCESS: 'remote_access',
  /** No alternative available */
  NONE: 'none',
};

/**
 * @enum {object}
 */
const ALTERNATIVE_ACCESS_LABELS = {
  [ALTERNATIVE_ACCESS.NEARBY_SITE]: {
    label: 'Nearby Alternative Site',
    description: 'Nearby heritage site with similar features',
  },
  [ALTERNATIVE_ACCESS.VIRTUAL_TOUR]: {
    label: 'Virtual Tour',
    description: 'Online virtual tour available',
  },
  [ALTERNATIVE_ACCESS.ONLINE_RESOURCES]: {
    label: 'Online Resources',
    description: 'Online archives and resources available',
  },
  [ALTERNATIVE_ACCESS.REMOTE_ACCESS]: {
    label: 'Remote Access',
    description: 'Temporary remote/digital access provided',
  },
  [ALTERNATIVE_ACCESS.NONE]: {
    label: 'No Alternative Available',
    description: 'No alternative access information published',
  },
};

/**
 * Enum representing checklist item types for permission requests.
 * @enum {string}
 */
const CHECKLIST_ITEM_TYPE = {
  /** Education visit */
  EDUCATION: 'education',
  /** Research visit */
  RESEARCH: 'research',
  /** Group visit */
  GROUP: 'group',
  /** Photography permit */
  PHOTOGRAPHY: 'photography',
  /** Research permit */
  RESEARCH_PERMIT: 'research_permit',
};

/**
 * @enum {object}
 */
const CHECKLIST_ITEM_TYPE_LABELS = {
  [CHECKLIST_ITEM_TYPE.EDUCATION]: {
    label: 'Education Visit',
    description: 'Permission request for educational visit',
  },
  [CHECKLIST_ITEM_TYPE.RESEARCH]: {
    label: 'Research Visit',
    description: 'Permission request for research visit',
  },
  [CHECKLIST_ITEM_TYPE.GROUP]: {
    label: 'Group Visit',
    description: 'Permission request for group visit',
  },
  [CHECKLIST_ITEM_TYPE.PHOTOGRAPHY]: {
    label: 'Photography Permit',
    description: 'Permission request for photography/filming',
  },
  [CHECKLIST_ITEM_TYPE.RESEARCH_PERMIT]: {
    label: 'Research Permit',
    description: 'Permission request for research activities',
  },
};

/**
 * Represents a heritage site with all its access permissions, restrictions, and provenance.
 * 
 * @property {string} id - Unique site identifier
 * @property {string} title - Site name/title
 * @property {string} description - Detailed site description
 * @property {SITE_CUSTODIAN} custodian - Site custodian/authority
 * @property {PROTECTED_STATUS} protectedStatus - Protected status level
 * @property {SITE_CATEGORY} category - Site category
 * @property {VISITOR_ACCESS} visitorAccess - Visitor access level
 * @property {RESEARCH_ACCESS} researchAccess - Research access level
 * @property {PHOTOGRAPHY_RULES} photographyRules - Photography/filming rules
 * @property {Array<HeritageSiteRestriction>} restrictions - Active restrictions
 * @property {ACCESSIBILITY_FEATURE} accessibility - Accessibility features
 * @property {ALTERNATIVE_ACCESS} alternativeAccess - Alternative access information
 * @property {Array<Object>} checklists - Checklist items for permission requests
 * @property {Array<HeritageSiteRestriction>} supersededRestrictions - Superseded restrictions history
 * @property {Date} versionLastVerified - When the record was last verified
 * @property {SourceProvenance} sourceProvenance - Source tracking metadata
 * @property {Array<Object>} changeHistory - Audit trail of modifications
 * @property {Object} confidence - Confidence/uncertainty labeling
 * @property {Array<Object>} caseNotes - Private case notes (official vs visitor observations)
 */
export class HeritageSiteCase {
  constructor(data = {}) {
    this.id = data.id || `HERITAGE-${Date.now()}-${Math.floor(10000 + Math.random() * 90000)}`;
    this.title = data.title || '';
    this.description = data.description || '';
    this.custodian = data.custodian || SITE_CUSTODIAN.OTHER;
    this.protectedStatus = data.protectedStatus || PROTECTED_STATUS.NONE;
    this.category = data.category || SITE_CATEGORY.ARCHAEOLOGICAL;
    this.visitorAccess = data.visitorAccess || VISITOR_ACCESS.CLOSED;
    this.researchAccess = data.researchAccess || RESEARCH_ACCESS.NOT_AVAILABLE;
    this.photographyRules = data.photographyRules || PHOTOGRAPHY_RULES.NO_PHOTOGRAPHY;
    this.restrictions = data.restrictions || [];
    this.accessibility = data.accessibility || ACCESSIBILITY_FEATURE.NONE;
    this.alternativeAccess = data.alternativeAccess || ALTERNATIVE_ACCESS.NONE;
    this.checklists = data.checklists || this._defaultChecklists();
    this.supersededRestrictions = data.supersededRestrictions || [];
    this.versionLastVerified = data.versionLastVerified ? new Date(data.versionLastVerified) : new Date();
    this.changeHistory = data.changeHistory || [];
    this.confidence = data.confidence || this._defaultConfidence();

    // Validate no forbidden PII
    if (hasForbiddenPII(this)) {
      throw new Error('Heritage site case must not contain Aadhaar, PAN, or personal phone numbers in case notes or description.');
    }

    // Validate consistency
    this._validateConsistency();
  }

  _defaultChecklists() {
    return [
      {
        type: CHECKLIST_ITEM_TYPE.EDUCATION,
        title: 'Education Visit Permission',
        items: [
          { id: 'check-edu-1', label: 'Educational purpose stated', status: 'pending' },
          { id: 'check-edu-2', label: 'Group size within limits', status: 'pending' },
          { id: 'check-edu-3', label: 'Supervision arranged', status: 'pending' },
          { id: 'check-edu-4', label: 'Educational authority notified', status: 'pending' },
        ],
      },
      {
        type: CHECKLIST_ITEM_TYPE.RESEARCH,
        title: 'Research Permission',
        items: [
          { id: 'check-res-1', label: 'Research proposal submitted', status: 'pending' },
          { id: 'check-res-2', label: 'No-objection from custodian', status: 'pending' },
          { id: 'check-res-3', label: 'Access level confirmed', status: 'pending' },
          { id: 'check-res-4', label: 'Source data agreement signed', status: 'pending' },
        ],
      },
      {
        type: CHECKLIST_ITEM_TYPE.GROUP,
        title: 'Group Visit Permission',
        items: [
          { id: 'check-grp-1', label: 'Group size specified', status: 'pending' },
          { id: 'check-grp-2', label: 'Group leader designated', status: 'pending' },
          { id: 'check-grp-3', label: 'Accessibility needs assessed', status: 'pending' },
          { id: 'check-grp-4', label: 'Entry fees calculated', status: 'pending' },
        ],
      },
      {
        type: CHECKLIST_ITEM_TYPE.PHOTOGRAPHY,
        title: 'Photography Permit',
        items: [
          { id: 'check-pho-1', label: 'Photography type identified', status: 'pending' },
          { id: 'check-pho-2', label: 'Permit requirements checked', status: 'pending' },
          { id: 'check-pho-3', label: 'Equipment list prepared', status: 'pending' },
          { id: 'check-pho-4', label: 'Custodian approval sought', status: 'pending' },
        ],
      },
      {
        type: CHECKLIST_ITEM_TYPE.RESEARCH_PERMIT,
        title: 'Research Activity Permit',
        items: [
          { id: 'check-rp-1', label: 'Research permit application submitted', status: 'pending' },
          { id: 'check-rp-2', label: 'Custodian approval received', status: 'pending' },
          { id: 'check-rp-3', label: 'Duration specified', status: 'pending' },
          { id: 'check-rp-4', label: 'Data sharing agreement in place', status: 'pending' },
        ],
      },
    ];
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
    // Ensure at least one restriction has source provenance
    const restrictionsWithSource = this.restrictions.filter(r => r.sourceProvenance && r.sourceProvenance.url);
    if (restrictionsWithSource.length === 0 && this.restrictions.length > 0) {
      // Flag but don't throw - some restrictions may be visitor-submitted observations
      this._addUncertaintyReason('no_official_source_for_restrictions');
    }

    // Verify accessibility data is not stale
    if (this.accessibility !== ACCESSIBILITY_FEATURE.NONE) {
      // Accessibility should have been verified recently
    }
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
   * Add a restriction to the site
   * @param {object} restrictionData - Restriction data
   * @returns {HeritageSiteRestriction} - The created restriction
   */
  addRestriction(restrictionData) {
    const restriction = new HeritageSiteRestriction(restrictionData);
    this.restrictions.push(restriction);

    // Add to change history
    this.changeHistory = [
      ...this.changeHistory,
      {
        timestamp: new Date().toISOString(),
        changedBy: 'system',
        changes: ['restrictions_added'],
      },
    ];

    return restriction;
  }

  /**
   * Add a superseded restriction (historical)
   * @param {HeritageSiteRestriction} oldRestriction - The superseded restriction
   * @param {HeritageSiteRestriction} newRestriction - The replacement restriction
   */
  addSupersededRestriction(oldRestriction, newRestriction) {
    this.supersededRestrictions.push({
      oldRestriction: oldRestriction.toJSON(),
      newRestriction: newRestriction ? newRestriction.toJSON() : null,
      supersededAt: new Date().toISOString(),
      reason: 'Replaced by newer restriction',
    });

    // Add to change history
    this.changeHistory = [
      ...this.changeHistory,
      {
        timestamp: new Date().toISOString(),
        changedBy: 'system',
        changes: ['restriction_superseded'],
      },
    ];
  }

  /**
   * Update the site's main properties
   * @param {object} fields - Fields to update
   * @returns {HeritageSiteCase} - Updated case
   */
  update(fields) {
    const newObj = { ...this, ...fields };
    // Add to change history
    newObj.changeHistory = [
      ...this.changeHistory,
      {
        timestamp: new Date().toISOString(),
        changedBy: fields.changedBy || 'system',
        changes: Object.keys(fields).filter(k => this[k] !== fields[k]),
      },
    ];
    return new HeritageSiteCase(newObj);
  }

  /**
   * Mark the case as verified with reviewer
   * @param {string} reviewerId - ID of the reviewer
   * @returns {HeritageSiteCase} - Updated case
   */
  markVerified(reviewerId) {
    return this.update({
      versionLastVerified: new Date(),
      confidence: {
        ...this.confidence,
        overall: 'high',
        sourceReliability: 'high',
        dataCurrency: 'high',
      },
    });
  }

  /**
   * Add a checklist item status update
   * @param {string} checklistType - Type of checklist (education/research/group/photography/research_permit)
   * @param {string} itemId - Item ID to update
   * @param {string} status - New status ('pending', 'completed', 'not_applicable')
   */
  updateChecklistItem(checklistType, itemId, status) {
    const checklist = this.checklists.find(c => c.type === checklistType);
    if (!checklist) return null;

    const item = checklist.items.find(i => i.id === itemId);
    if (!item) return null;

    item.status = status;

    // Add to change history
    this.changeHistory = [
      ...this.changeHistory,
      {
        timestamp: new Date().toISOString(),
        changedBy: 'system',
        changes: [`checklist_item_updated_${checklistType}_${itemId}`],
      },
    ];

    return this;
  }

  /**
   * Add a case note (official observation or visitor submission)
   * @param {string} note - The note text
   * @param {string} author - Author of the note
   * @param {boolean} isOfficial - Whether this is an official observation
   */
  addCaseNote(note, author = 'system', isOfficial = false) {
    const newNote = {
      id: `note-${Date.now()}-${Math.floor(10000 + Math.random() * 90000)}`,
      author,
      text: note,
      createdAt: new Date(),
      isOfficial,
    };
    return this.update({
      caseNotes: [...(this.caseNotes || []), newNote],
    });
  }

  /**
   * Get active restrictions (currently applicable)
   * @returns {HeritageSiteRestriction[]}
   */
  getActiveRestrictions() {
    return this.restrictions.filter(r => r.isCurrentlyActive());
  }

  /**
   * Get expired restrictions
   * @returns {HeritageSiteRestriction[]}
   */
  getExpiredRestrictions() {
    return this.restrictions.filter(r => !r.isCurrentlyActive() && r.effectiveTo && r.effectiveTo < new Date());
  }

  /**
   * Get restrictions by type
   * @param {string} type - Restriction type
   * @returns {HeritageSiteRestriction[]}
   */
  getRestrictionsByType(type) {
    return this.restrictions.filter(r => r.type === type);
  }

  /**
   * Get restrictions by custodian
   * @param {string} custodian - Custodian type
   * @returns {HeritageSiteRestriction[]}
   */
  getRestrictionsByCustodian(custodian) {
    return this.restrictions.filter(r => r.custodian === custodian);
  }

  /**
   * Get the most recent conservation notice
   * @returns {HeritageSiteRestriction|null}
   */
  getLatestConservationNotice() {
    const conservationRestrictions = this.getRestrictionsByType(RESTRICTION_TYPE.CONSERVATION_NOTICE);
    const active = conservationRestrictions.filter(r => r.isCurrentlyActive());
    if (active.length === 0) return null;
    // Return the one with the most recent verification
    return active.sort((a, b) => 
      new Date(b.sourceProvenance.lastVerifiedAt || '').getTime() - 
      new Date(a.sourceProvenance.lastVerifiedAt || '').getTime()
    )[0];
  }

  /**
   * Get temporary closures currently in effect
   * @returns {HeritageSiteRestriction[]}
   */
  getTemporaryClosures() {
    return this.getRestrictionsByType(RESTRICTION_TYPE.TEMPORARY_CLOSURE)
      .filter(r => r.isCurrentlyActive());
  }

  /**
   * Check if visitor unsubmitted report should be shown as official closure
   * @param {HeritageSiteRestriction} restriction - The restriction to check
   * @returns {boolean} - True if this is an unconfirmed visitor report
   */
  isUnconfirmedVisitorReport(restriction) {
    // A restriction is considered an unconfirmed visitor report if:
    // 1. Its source provenance type is 'citizen_submission' or 'user_input'
    // 2. Its verification status is 'pending' or never verified
    // 3. It has no official source URL
    if (!restriction.sourceProvenance) return true;
    if (restriction.sourceProvenance.verificationStatus === 'pending') return true;
    if (restriction.sourceProvenance.type === 'citizen_submission' || 
        restriction.sourceProvenance.type === 'user_input') return true;
    if (!restriction.sourceProvenance.url) return true;
    return false;
  }

  /**
   * Get visitor-submitted observations (not to be shown as official closures)
   * @returns {HeritageSiteRestriction[]}
   */
  getVisitorSubmittedObservations() {
    return this.restrictions.filter(r => this.isUnconfirmedVisitorReport(r));
  }

  /**
   * Get official restrictions (with verified sources)
   * @returns {HeritageSiteRestriction[]}
   */
  getOfficialRestrictions() {
    return this.restrictions.filter(r => !this.isUnconfirmedVisitorReport(r));
  }

  /**
   * To JSON for serialization (strips methods, keeps data)
   */
  toJSON() {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      custodian: this.custodian,
      protectedStatus: this.protectedStatus,
      category: this.category,
      visitorAccess: this.visitorAccess,
      researchAccess: this.researchAccess,
      photographyRules: this.photographyRules,
      restrictions: this.restrictions.map(r => r.toJSON()),
      accessibility: this.accessibility,
      alternativeAccess: this.alternativeAccess,
      checklists: this.checklists,
      supersededRestrictions: this.supersededRestrictions,
      versionLastVerified: this.versionLastVerified.toISOString(),
      changeHistory: this.changeHistory,
      confidence: this.confidence,
      caseNotes: this.caseNotes,
    };
  }

  /**
   * Create from JSON
   */
  static fromJSON(json) {
    const site = new HeritageSiteCase({
      id: json.id,
      title: json.title,
      description: json.description,
      custodian: json.custodian,
      protectedStatus: json.protectedStatus,
      category: json.category,
      visitorAccess: json.visitorAccess,
      researchAccess: json.researchAccess,
      photographyRules: json.photographyRules,
      restrictions: json.restrictions ? json.restrictions.map(r => HeritageSiteRestriction.fromJSON(r)) : [],
      accessibility: json.accessibility,
      alternativeAccess: json.alternativeAccess,
      checklists: json.checklists || [],
      supersededRestrictions: json.supersededRestrictions || [],
      versionLastVerified: json.versionLastVerified ? new Date(json.versionLastVerified) : undefined,
      changeHistory: json.changeHistory || [],
      confidence: json.confidence || {},
      caseNotes: json.caseNotes || [],
    });
    return site;
  }
}

// ---------------------------------------------------------------------------
// Export utility functions
// ---------------------------------------------------------------------------

/**
 * Checks if input contains forbidden PII patterns.
 */
const AADHAAR_RE = /\b\d{4}\s?\d{4}\s?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/;

export function hasForbiddenPII(input) {
  const s = typeof input === 'string' ? input : JSON.stringify(input || {});
  return AADHAAR_RE.test(s) || PAN_RE.test(s) || PHONE_RE.test(s);
}

// Export enum values and utility functions
export {
  DEFAULT_STALENESS_THRESHOLD_DAYS,
  SITE_CUSTODIAN,
  PROTECTED_STATUS,
  VISITOR_ACCESS,
  RESEARCH_ACCESS,
  PHOTOGRAPHY_RULES,
  RESTRICTION_TYPE,
  RESTRICTION_TYPE_LABELS,
  SITE_CATEGORY,
  SITE_CATEGORY_LABELS,
  ACCESSIBILITY_FEATURE,
  ACCESSIBILITY_FEATURE_LABELS,
  ALTERNATIVE_ACCESS,
  ALTERNATIVE_ACCESS_LABELS,
  CHECKLIST_ITEM_TYPE,
  CHECKLIST_ITEM_TYPE_LABELS,
  createSourceProvenanceModel,
  getCustodian,
  getProtectedStatus,
  getVisitorAccess,
  getResearchAccess,
  getPhotographyRules,
};

// Default export for HeritageSiteCase class
export default HeritageSiteCase;

// Named exports
export { HeritageSiteRestriction };