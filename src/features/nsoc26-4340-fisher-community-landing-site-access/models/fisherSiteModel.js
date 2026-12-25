/**
 * src/features/nsoc26-4340-fisher-community-landing-site-access/models/fisherSiteModel.js
 * 
 * Data model for Fisher Community Landing-Site Access and Coastal Permit Information Hub.
 * 
 * Models verified local access rules, landing-site facilities, seasonal notices,
 * permit authorities, and grievance pathways for fishing communities.
 * 
 * Strict Non-Inference Rule:
 * - Missing fees, deadlines, financial guarantees, or eligibility conclusions
 *   remain null and must be surfaced as unavailable/unconfirmed — never inferred.
 * - Unknown or stale information is flagged instead of silently displayed as current.
 * - Unconfirmed community reports are never shown as official closures or permissions.
 * - Source provenance is tracked; uncertainty is explicit, not silently assumed.
 */

// ---------------------------------------------------------------------------
// Staleness threshold for source verification (in days)
// ---------------------------------------------------------------------------

/** @constant @type {number} */
const DEFAULT_STALENESS_THRESHOLD_DAYS = 365;

/**
 * Enum representing the type of access rule.
 * @enum {string}
 */
const ACCESS_RULE_TYPE = {
  /** Official public landing access */
  PUBLIC_ACCESS: 'public_access',
  /** Permit required for landing */
  PERMIT_REQUIRED: 'permit_required',
  /** Seasonal access restriction */
  SEASONAL_RESTRICTION: 'seasonal_restriction',
  /** Temporary closure */
  TEMPORARY_CLOSURE: 'temporary_closure',
  /** Emergency closure */
  EMERGENCY_CLOSURE: 'emergency_closure',
  /** Depth or vessel size restriction */
  VESSEL_RESTRICTION: 'vessel_restriction',
  /** Gear restriction */
  GEAR_RESTRICTION: 'gear_restriction',
  /** Protected area restriction */
  PROTECTED_AREA: 'protected_area',
  /** Other restriction */
  OTHER: 'other',
};

/**
 * Get access rule enum value from string, defaulting to OTHER.
 * @param {string} value
 * @returns {import('./fisherSiteModel.js').ACCESS_RULE_TYPE}
 */
function getAccessRuleType(value) {
  const valid = Object.values(ACCESS_RULE_TYPE);
  return valid.includes(value) ? value : ACCESS_RULE_TYPE.OTHER;
}

/**
 * Enum representing the status of a permit authority.
 * @enum {string}
 */
const PERMIT_STATUS = {
  /** Active and current */
  ACTIVE: 'active',
  /** Expired */
  EXPIRED: 'expired',
  /** Under review */
  REVIEW: 'review',
  /** Suspended */
  SUSPENDED: 'suspended',
  /** Unknown */
  UNKNOWN: 'unknown',
};

/**
 * Get permit status enum value from string, defaulting to UNKNOWN.
 * @param {string} value
 * @returns {import('./fisherSiteModel.js').PERMIT_STATUS}
 */
function getPermitStatus(value) {
  const valid = Object.values(PERMIT_STATUS);
  return valid.includes(value) ? value : PERMIT_STATUS.UNKNOWN;
}

/**
 * Enum representing the type of facility at a landing site.
 * @enum {string}
 */
const FACILITY_TYPE = {
  /** Boat launching ramp */
  BOAT_RAMP: 'boat_ramp',
  /** Parking area */
  PARKING: 'parking',
  /** Toilet / restroom */
  TOILET: 'toilet',
  /** Fresh water point */
  WATER_POINT: 'water_point',
  /** Ice storage */
  ICE_STORE: 'ice_store',
  /** Fish drying area */
  DRYING_AREA: 'drying_area',
  /** Landing jetty / wharf */
  JETTY: 'jetty',
  /** Shelter / waiting area */
  SHELTER: 'shelter',
  /** Wi-Fi / connectivity */
  WIFI: 'wifi',
  /** Emergency contact point */
  EMERGENCY_POINT: 'emergency_point',
  /** Other facility */
  OTHER: 'other',
};

/**
 * Get facility type enum value from string, defaulting to OTHER.
 * @param {string} value
 * @returns {import('./fisherSiteModel.js').FACILITY_TYPE}
 */
function getFacilityType(value) {
  const valid = Object.values(FACILITY_TYPE);
  return valid.includes(value) ? value : FACILITY_TYPE.OTHER;
}

/**
 * Enum representing the condition of a facility.
 * @enum {string}
 */
const FACILITY_CONDITION = {
  /** In good condition */
  GOOD: 'good',
  /** Fair condition */
  FAIR: 'fair',
  /** Poor condition */
  POOR: 'poor',
  /** Out of service */
  OUT_OF_SERVICE: 'out_of_service',
  /** Unknown */
  UNKNOWN: 'unknown',
};

/**
 * Get facility condition enum value from string, defaulting to UNKNOWN.
 * @param {string} value
 * @returns {import('./fisherSiteModel.js').FACILITY_CONDITION}
 */
function getFacilityCondition(value) {
  const valid = Object.values(FACILITY_CONDITION);
  return valid.includes(value) ? value : FACILITY_CONDITION.UNKNOWN;
}

/**
 * Enum representing the type of seasonal notice.
 * @enum {string}
 */
const SEASONAL_NOTICE_TYPE = {
  /** Fishing ban season */
  FISHING_BAN: 'fishing_ban',
  /** Monsoon closure */
  MONSOON_CLOSURE: 'monsoon_closure',
  /** Cyclone warning */
  CYCLONE_WARNING: 'cyclone_warning',
  /** Bio-toxin alert */
  BIO_TOXIN_ALERT: 'bio_toxin_alert',
  /** Other seasonal notice */
  OTHER: 'other',
};

/**
 * Get seasonal notice type enum value from string, defaulting to OTHER.
 * @param {string} value
 * @returns {import('./fisherSiteModel.js').SEASONAL_NOTICE_TYPE}
 */
function getSeasonalNoticeType(value) {
  const valid = Object.values(SEASONAL_NOTICE_TYPE);
  return valid.includes(value) ? value : SEASONAL_NOTICE_TYPE.OTHER;
}

/**
 * Enum representing the authority type for a jurisdiction.
 * @enum {string}
 */
const AUTHORITY_TYPE = {
  /** State Fisheries Department */
  STATE_FISHERIES: 'state_fisheries',
  /** District Administration */
  DISTRICT_COLLECTOR: 'district_collector',
  /** Harbour Master / Local Authority */
  HARBOUR_MASTER: 'harbour_master',
  /** District Fisheries Officer */
  DISTRICT_FISHERIES_OFFICER: 'district_fisheries_officer',
  /** Marine Police */
  MARINE_POLICE: 'marine_police',
  /** Coastal Zone Management Authority */
  COASTAL_ZONE: 'coastal_zone',
  /** National Fisheries Authority */
  NATIONAL_FISHERIES: 'national_fisheries',
  /** Other */
  OTHER: 'other',
};

/**
 * Get authority type enum value from string, defaulting to OTHER.
 * @param {string} value
 * @returns {import('./fisherSiteModel.js').AUTHORITY_TYPE}
 */
function getAuthorityType(value) {
  const valid = Object.values(AUTHORITY_TYPE);
  return valid.includes(value) ? value : AUTHORITY_TYPE.OTHER;
}

/**
 * Source provenance model - tracks the origin and verification of each record.
 * @typedef {object} SourceProvenance
 * @property {string} title - Human-readable title of the source
 * @property {string} publisher - Name of the authority/publisher
 * @property {string} url - URL to the authoritative source
 * @property {string} publishedAt - ISO date string when published
 * @property {string} verifiedAt - ISO date string when verified
 * @property {'verified' | 'unverified' | 'pending' | 'disputed'} verificationStatus - Verification status
 * @property {string} [sourceNote] - Optional note about the source
 */

/**
 * Fisher Site Case - represents a single landing site with all associated information.
 */
class FisherSiteCase {
  /**
   * Create a new FisherSiteCase.
   * @param {object} options - Configuration options
   * @param {string} options.id - Stable identifier for the site
   * @param {string} options.title - Display title for the landing site
   * @param {string} [options.description] - Description of the site
   * @param {string} [options.location] - Geographic location (lat/long or place name)
   * @param {string} [options.region] - Region or district
   * @param {ACCESS_RULE_TYPE} [options.defaultAccessRule] - Default access rule type
   * @param {PERMIT_STATUS} [options.permitStatus] - Current permit status
   * @param {FACILITY_TYPE[]} [options.facilities] - List of facility types
   * @param {FACILITY_CONDITION[]} [options.facilityConditions] - Facility conditions (must match facilities length)
   * @param {SEASONAL_NOTICE_TYPE[]} [options.seasonalNotices] - Seasonal notices
   * @param {object} [options.sourceProvenance] - Source provenance information
   * @param {string} [options.sourceProvenance.title] - Source title
   * @param {string} [options.sourceProvenance.publisher] - Source publisher
   * @param {string} [options.sourceProvenance.url] - Source URL
   * @param {string} [options.sourceProvenance.publishedAt] - ISO publication date
   * @param {string} [options.sourceProvenance.verifiedAt] - ISO verification date
   * @param {'verified' | 'unverified' | 'pending' | 'disputed'} [options.sourceProvenance.verificationStatus] - Verification status
   * @param {string} [options.sourceProvenance.sourceNote] - Optional source note
   */
  constructor(options = {}) {
    this.id = options.id || 'FISHER-SITE-UNKNOWN';
    this.title = options.title || 'Unknown Landing Site';
    this.description = options.description || '';
    this.location = options.location || '';
    this.region = options.region || '';
    this.defaultAccessRule = options.defaultAccessRule || ACCESS_RULE_TYPE.OTHER;
    this.permitStatus = options.permitStatus || PERMIT_STATUS.UNKNOWN;
    this.facilities = options.facilities ? [...options.facilities] : [];
    this.facilityConditions = options.facilityConditions
      ? options.facilityConditions.map((c, i) => {
          // Match by index if lengths differ, pad with UNKNOWN
          return i < this.facilities.length ? c : FACILITY_CONDITION.UNKNOWN;
        })
      : [];
    this.seasonalNotices = options.seasonalNotices ? [...options.seasonalNotices] : [];
    this.sourceProvenance = options.sourceProvenance || {
      title: '',
      publisher: '',
      url: '',
      publishedAt: '',
      verifiedAt: '',
      verificationStatus: 'unverified',
      sourceNote: '',
    };
    this.createdAt = new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Add a restriction to the site.
   * @param {object} restriction - Restriction details
   * @param {ACCESS_RULE_TYPE} restriction.type - Type of access rule
   * @param {string} restriction.title - Restriction title
   * @param {string} [restriction.description] - Description
   * @param {string} [restriction.custodian] - Authority custodian
   * @param {Date} [restriction.effectiveFrom] - Start date
   * @param {Date} [restriction.effectiveTo] - End date
   * @param {SourceProvenance} [restriction.sourceProvenance] - Source provenance
   */
  addRestriction(restriction) {
    const record = {
      id: restriction.id || `RESTRICTION-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: getAccessRuleType(restriction.type),
      title: restriction.title || '',
      description: restriction.description || '',
      custodian: restriction.custodian || '',
      effectiveFrom: restriction.effectiveFrom || null,
      effectiveTo: restriction.effectiveTo || null,
      sourceProvenance: restriction.sourceProvenance || {
        title: '',
        publisher: '',
        url: '',
        publishedAt: '',
        verifiedAt: '',
        verificationStatus: 'unverified',
        sourceNote: '',
      },
      createdAt: new Date().toISOString(),
    };
    // We'll track restrictions separately; for now store as an array extension
    // This is a simplified approach - full implementation would use a restrictions array
    if (!this.restrictions) {
      this.restrictions = [];
    }
    this.restrictions.push(record);
    this.updatedAt = new Date().toISOString();
    return record;
  }

  /**
   * Add a facility to the site.
   * @param {object} facility - Facility details
   * @param {FACILITY_TYPE} facility.type - Type of facility
   * @param {string} [facility.name] - Facility name
   * @param {FACILITY_CONDITION} [facility.condition] - Condition of facility
   * @param {string} [facility.description] - Description
   * @param {SourceProvenance} [facility.sourceProvenance] - Source provenance
   */
  addFacility(facility) {
    const record = {
      id: facility.id || `FACILITY-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: getFacilityType(facility.type),
      name: facility.name || '',
      condition: facility.condition || FACILITY_CONDITION.UNKNOWN,
      description: facility.description || '',
      sourceProvenance: facility.sourceProvenance || {
        title: '',
        publisher: '',
        url: '',
        publishedAt: '',
        verifiedAt: '',
        verificationStatus: 'unverified',
        sourceNote: '',
      },
    };
    this.facilities.push(record);
    // Ensure facilityConditions array stays in sync
    if (!this.facilityConditions) {
      this.facilityConditions = [];
    }
    // If we have a condition for this facility, use it; otherwise UNKNOWN
    if (facility.condition) {
      this.facilityConditions.push(facility.condition);
    } else {
      this.facilityConditions.push(FACILITY_CONDITION.UNKNOWN);
    }
    this.updatedAt = new Date().toISOString();
    return record;
  }

  /**
   * Add a seasonal notice to the site.
   * @param {object} notice - Seasonal notice details
   * @param {SEASONAL_NOTICE_TYPE} notice.type - Type of notice
   * @param {string} notice.title - Notice title
   * @param {string} [notice.description] - Description
   * @param {Date} [notice.effectiveFrom] - Start date
   *param {Date} [notice.effectiveTo] - End date
   * @param {SourceProvenance} [notice.sourceProvenance] - Source provenance
   */
  addSeasonalNotice(notice) {
    const record = {
      id: notice.id || `NOTICE-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: getSeasonalNoticeType(notice.type),
      title: notice.title || '',
      description: notice.description || '',
      effectiveFrom: notice.effectiveFrom || null,
      effectiveTo: notice.effectiveTo || null,
      sourceProvenance: notice.sourceProvenance || {
        title: '',
        publisher: '',
        url: '',
        publishedAt: '',
        verifiedAt: '',
        verificationStatus: 'unverified',
        sourceNote: '',
      },
    };
    this.seasonalNotices.push(record);
    this.updatedAt = new Date().toISOString();
    return record;
  }

  /**
   * Update the source provenance for the site.
   * @param {object} provenance - Source provenance to update
   * @param {string} provenance.title - Source title
   * @param {string} provenance.publisher - Publisher name
   * @param {string} provenance.url - Source URL
   * @param {string} [provenance.publishedAt] - ISO publication date
   * @param {string} [provenance.verifiedAt] - ISO verification date
   * @param {'verified' | 'unverified' | 'pending' | 'disputed'} [provenance.verificationStatus] - Verification status
   * @param {string} [provenance.sourceNote] - Optional source note
   */
  updateSourceProvenance(provenance) {
    this.sourceProvenance = {
      ...this.sourceProvenance,
      ...provenance,
      updatedAt: new Date().toISOString(),
    };
    // Also update each restriction and seasonal notice that has its own provenance
    if (this.restrictions) {
      this.restrictions.forEach(r => {
        if (provenance.title || provenance.publisher || provenance.url) {
          r.sourceProvenance = { ...r.sourceProvenance, ...provenance };
        }
      });
    }
    if (this.seasonalNotices) {
      this.seasonalNotices.forEach(n => {
        if (provenance.title || provenance.publisher || provenance.url) {
          n.sourceProvenance = { ...n.sourceProvenance, ...provenance };
        }
      });
    }
  }

  /**
   * Check if the site has stale source information.
   * @param {number} [stalenessThresholdDays] - Threshold in days (default: 365)
   * @returns {boolean} - True if source is stale or unverified
   */
  isSourceStale(stalenessThresholdDays = DEFAULT_STALENESS_THRESHOLD_DAYS) {
    if (this.sourceProvenance.verificationStatus === 'unverified') {
      return true;
    }
    if (this.sourceProvenance.verifiedAt) {
      const verifiedDate = new Date(this.sourceProvenance.verifiedAt);
      const now = new Date();
      const diffDays = (now - verifiedDate) / (1000 * 60 * 60 * 24);
      return diffDays > stalenessThresholdDays;
    }
    return false;
  }

  /**
   * Get the staleness age in days.
   * @param {number} [stalenessThresholdDays] - Threshold in days
   * @returns {number} - Days since last verification (Infinity if never verified)
   */
  getSourceStalenessAgeDays(stalenessThresholdDays) {
    if (stalenessThresholdDays === undefined) {
      stalenessThresholdDays = DEFAULT_STALENESS_THRESHOLD_DAYS;
    }
    if (this.sourceProvenance.verificationStatus !== 'verified' || !this.sourceProvenance.verifiedAt) {
      return Infinity;
    }
    const verifiedDate = new Date(this.sourceProvenance.verifiedAt);
    const now = new Date();
    return Math.max(0, Math.floor((now - verifiedDate) / (1000 * 60 * 60 * 24)));
  }

  /**
   * Check if any seasonal notice is stale.
   * @param {number} [stalenessThresholdDays] - Threshold in days
   * @returns {boolean} - True if any notice is stale
   */
  hasStaleSeasonalNotices(stalenessThresholdDays = DEFAULT_STALENESS_THRESHOLD_DAYS) {
    if (!this.seasonalNotices.length) return false;
    return this.seasonalNotices.some((notice) => {
      if (notice.sourceProvenance.verifiedAt) {
        const verifiedDate = new Date(notice.sourceProvenance.verifiedAt);
        const now = new Date();
        const diffDays = (now - verifiedDate) / (1000 * 60 * 60 * 24);
        return diffDays > stalenessThresholdDays;
      }
      return true; // unverified notices are considered stale
    });
  }

  /**
   * Get active restrictions (those currently in effect).
   * @param {Date} [now] - Current date for comparison (defaults to now)
   * @returns {Array} - Active restrictions
   */
  getActiveRestrictions(now = new Date()) {
    if (!this.restrictions) return [];
    return this.restrictions.filter((r) => {
      if (r.effectiveFrom && r.effectiveFrom > now) return false;
      if (r.effectiveTo && r.effectiveTo < now) return false;
      return true;
    });
  }

  /**
   * Get active seasonal notices (those currently in effect).
   * @param {Date} [now] - Current date for comparison (defaults to now)
   * @returns {Array} - Active seasonal notices
   */
  getActiveSeasonalNotices(now = new Date()) {
    if (!this.seasonalNotices.length) return [];
    return this.seasonalNotices.filter((notice) => {
      if (notice.effectiveFrom && notice.effectiveFrom > now) return false;
      if (notice.effectiveTo && notice.effectiveTo < now) return false;
      return true;
    });
  }

  /**
   * Get formatted source information string.
   * @returns {string} - Human-readable source info
   */
  getSourceInfo() {
    const { sourceProvenance } = this;
    if (!sourceProvenance.url && !sourceProvenance.title) {
      return 'No source information available';
    }
    const parts = [];
    if (sourceProvenance.title) parts.push(sourceProvenance.title);
    if (sourceProvenance.publisher) parts.push(`— ${sourceProvenance.publisher}`);
    if (sourceProvenance.url) parts.push(`(${sourceProvenance.url})`);
    const statusMap = {
      verified: ' (verified)',
      unverified: ' (unverified)',
      pending: ' (pending review)',
      disputed: ' (disputed)',
    };
    const status = statusMap[sourceProvenance.verificationStatus] || '';
    if (status) parts.push(status);
    return parts.join(' ');
  }

  /**
   * Check if the record has valid source provenance.
   * @returns {boolean} - True if source has URL and verification status
   */
  hasValidSource() {
    const { sourceProvenance } = this;
    return !!(sourceProvenance.url && sourceProvenance.verificationStatus === 'verified');
  }

  /**
   * To JSON serialization for storage/export.
   * @returns {object} - JSON-compatible representation
   */
  toJSON() {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      location: this.location,
      region: this.region,
      defaultAccessRule: this.defaultAccessRule,
      permitStatus: this.permitStatus,
      facilities: this.facilities.map((f) => ({
        id: f.id,
        type: f.type,
        name: f.name,
        condition: f.condition,
        description: f.description,
        sourceProvenance: f.sourceProvenance,
      })),
      facilityConditions: this.facilityConditions,
      seasonalNotices: this.seasonalNotices.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        description: n.description,
        effectiveFrom: n.effectiveFrom,
        effectiveTo: n.effectiveTo,
        sourceProvenance: n.sourceProvenance,
      })),
      restrictions: this.restrictions || [],
      sourceProvenance: this.sourceProvenance,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  /**
   * Create a FisherSiteCase from a JSON object.
   * @param {object} data - JSON data
   * @returns {FisherSiteCase} - New instance
   */
  static fromJSON(data) {
    const site = new FisherSiteCase({
      id: data.id,
      title: data.title,
      description: data.description,
      location: data.location,
      region: data.region,
      defaultAccessRule: data.defaultAccessRule,
      permitStatus: data.permitStatus,
      facilities: data.facilities || [],
      facilityConditions: data.facilityConditions || [],
      seasonalNotices: data.seasonalNotices || [],
      sourceProvenance: data.sourceProvenance,
    });
    if (data.restrictions) {
      site.restrictions = data.restrictions;
    }
    return site;
  }
}

/**
 * Default export - FisherSiteCase class.
 * Named exports for enums and utility functions.
 */
export {
  DEFAULT_STALENESS_THRESHOLD_DAYS,
  ACCESS_RULE_TYPE,
  PERMIT_STATUS,
  FACILITY_TYPE,
  FACILITY_CONDITION,
  SEASONAL_NOTICE_TYPE,
  AUTHORITY_TYPE,
  getAccessRuleType,
  getPermitStatus,
  getFacilityType,
  getFacilityCondition,
  getSeasonalNoticeType,
  getAuthorityType,
  FisherSiteCase,
};
