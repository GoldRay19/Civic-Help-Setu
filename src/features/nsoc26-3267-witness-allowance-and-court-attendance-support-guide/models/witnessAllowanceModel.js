/**
 * src/features/nsoc26-3267-witness-allowance-and-court-attendance-support-guide/models/witnessAllowanceModel.js
 * 
 * Data model for Witness Allowance and Court-Attendance Support Information Guide.
 * 
 * Helps witnesses find official information about attendance directions,
 * travel allowance, diet allowance and available support, without revealing
 * witness identities or case-sensitive information.
 * 
 * Strict Non-Inference Rule:
 * - Missing fees, deadlines, allowance amounts, or eligibility conclusions
 *   remain null and must be surfaced as unavailable/unconfirmed — never inferred.
 * - Unknown or stale information is flagged instead of silently displayed as current.
 * - No case details, testimony, or witness identities are collected or stored.
 */

// ---------------------------------------------------------------------------
// Staleness threshold for source verification (in days)
// ---------------------------------------------------------------------------

/** @constant @type {number} */
const DEFAULT_STALENESS_THRESHOLD_DAYS = 365;

/**
 * Enum representing Indian states for court jurisdiction.
 * @enum {string}
 */
const STATE = {
  ANDHRA_PRADESH: 'andhra_pradesh',
  ARUNACHAL_PRADESH: 'arunachal_pradesh',
  ASSAM: 'assam',
  BIHAR: 'bihar',
  CHHATTISGARH: 'chhattisgarh',
  GOA: 'goa',
  GUJARAT: 'gujarat',
  HARYANA: 'haryana',
  HIMACHAL_PRADESH: 'himachal_pradesh',
  JHARKHAND: 'jharkhand',
  KARNATAKA: 'karnataka',
  KERALA: 'kerala',
  MADHYA_PRADESH: 'madya_pradesh',
  MAHARASHTRA: 'maharashtra',
  MANIPUR: 'manipur',
  MEGHALAYA: 'meghalaya',
  MIZORAM: 'mizoram',
  NAGALAND: 'nagaland',
  ODISHA: 'odisha',
  PUNJAB: 'punjab',
  RAJASTHAN: 'rajasthan',
  SIKKIM: 'sikkim',
  TAMIL_NADU: 'tamil_nadu',
  TELANGANA: 'telangana',
  TRIPURA: 'tripura',
  UTTAR_PRADESH: 'uttar_pradesh',
  UTTARAKHAND: 'uttarakhand',
  WEST_BENGAL: 'west_bengal',
  DELHI: 'delhi',
  CHANDIGARH: 'chandigarh',
  PUDUCHERRY: 'puducherry',
  UNKNOWN: 'unknown',
};

/**
 * Get state enum value from string, defaulting to UNKNOWN.
 * @param {string} value
 * @returns {import('./witnessAllowanceModel.js').STATE}
 */
function getState(value) {
  const valid = Object.values(STATE);
  return valid.includes(value) ? value : STATE.UNKNOWN;
}

/**
 * Enum representing court types.
 * @enum {string}
 */
const COURT_TYPE = {
  HIGH_COURT: 'high_court',
  DISTRICT_COURT: 'district_court',
  SESSIONS_COURT: 'sessions_court',
  MAGISTRATE_COURT: 'magistrate_court',
  FAMILY_COURT: 'family_court',
  CIVIL_COURT: 'civil_court',
  CRIMINAL_COURT: 'criminal_court',
  SUPREME_COURT: 'supreme_court',
  UNKNOWN: 'unknown',
};

/**
 * Get court type enum value from string, defaulting to UNKNOWN.
 * @param {string} value
 * @returns {import('./witnessAllowanceModel.js').COURT_TYPE}
 */
function getCourtType(value) {
  const valid = Object.values(COURT_TYPE);
  return valid.includes(value) ? value : COURT_TYPE.UNKNOWN;
}

/**
 * Enum representing allowance types.
 * @enum {string}
 */
const ALLOWANCE_TYPE = {
  TRAVEL_ALLOWANCE: 'travel_allowance',
  DIET_ALLOWANCE: 'diet_allowance',
  SUBSISTENCE_ALLOWANCE: 'subsistence_allowance',
  COMPENSATION: 'compensation',
  UNKNOWN: 'unknown',
};

/**
 * @enum {object}
 */
const ALLOWANCE_TYPE_LABELS = {
  [ALLOWANCE_TYPE.TRAVEL_ALLOWANCE]: {
    label: 'Travel Allowance',
    description: 'Reimbursement for travel expenses to court',
  },
  [ALLOWANCE_TYPE.DIET_ALLOWANCE]: {
    label: 'Diet Allowance',
    description: 'Daily subsistence for meals during court attendance',
  },
  [ALLOWANCE_TYPE.SUBSISTENCE_ALLOWANCE]: {
    label: 'Subsistence Allowance',
    description: 'Overall daily support for court attendance',
  },
  [ALLOWANCE_TYPE.COMPENSATION]: {
    label: 'Compensation',
    description: 'Additional compensation for extended attendance or hardship',
  },
};

/**
 * Enum representing verification status.
 * @enum {string}
 */
const VERIFICATION_STATUS = {
  VERIFIED: 'verified',
  UNVERIFIED: 'unverified',
  PENDING: 'pending',
  UNKNOWN: 'unknown',
};

/**
 * @enum {object}
 */
const VERIFICATION_STATUS_LABELS = {
  [VERIFICATION_STATUS.VERIFIED]: {
    label: 'Verified',
    description: 'Allowance rules confirmed from official source',
  },
  [VERIFICATION_STATUS.UNVERIFIED]: {
    label: 'Unverified',
    description: 'Allowance rules not yet confirmed; check with court office',
  },
  [VERIFICATION_STATUS.PENDING]: {
    label: 'Pending',
    description: 'Allowance rules being verified',
  },
  [VERIFICATION_STATUS.UNKNOWN]: {
    label: 'Unknown',
    description: 'No information available yet',
  },
};

/**
 * Builds an Official Source Provenance model.
 * Every material rule must link to an official source with:
 * - Issuing authority
 * - Effective date
 * - Last-verified date
 * - Canonical URL
 * @param {object} input
 * @param {string} [input.title] - Source title
 * @param {string} [input.publisher] - Publishing authority
 * @param {string} [input.url] - Canonical URL (must be https:// or http://)
 * @param {string} [input.documentRef] - Document reference number
 * @param {string} [input.publishedAt] - Publication date (ISO)
 * @param {string} [input.verifiedAt] - Last verification date (ISO)
 * @param {Array} [input.supersessionHistory] - History of superseded versions
 * @returns {import('./witnessAllowanceModel.js').SourceProvenance}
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
   * Checks if the source has a complete dated official source (URL + publishedAt + verifiedAt).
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
        'allowanceAmount',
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
    if (record.allowanceAmount === null || record.allowanceAmount === undefined) {
      fields.push('allowanceAmount');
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
// Witness Allowance Rule Model
// ---------------------------------------------------------------------------

/**
 * Enum representing attendance requirement sources.
 * @enum {string}
 */
const ATTENDANCE_SOURCE = {
  COURT_SUMMONS: 'court_summons',
  COURT_ORDER: 'court_order',
  NOTICE: 'notice',
  VOLUNTARY: 'voluntary',
  UNKNOWN: 'unknown',
};

/**
 * @enum {object}
 */
const ATTENDANCE_SOURCE_LABELS = {
  [ATTENDANCE_SOURCE.COURT_SUMMONS]: {
    label: 'Court Summons',
    description: 'Official court summons directing witness attendance',
  },
  [ATTENDANCE_SOURCE.COURT_ORDER]: {
    label: 'Court Order',
    description: 'Judicial order directing witness attendance',
  },
  [ATTENDANCE_SOURCE.NOTICE]: {
    label: 'Court Notice',
    description: 'Court notice informing of required attendance',
  },
  [ATTENDANCE_SOURCE.VOLUNTARY]: {
    label: 'Voluntary Attendance',
    description: 'Witness appearing voluntarily (not court-directed)',
  },
};

/**
 * Builds a Court Attendance Direction model.
 * Explains that the summons/order from the court controls attendance requirements.
 * @param {object} input
 * @param {string} [input.source] - Attendance source type
 * @param {string} [input.sourceReference] - Reference number from summons/order
 * @param {string} [input.courtName] - Name of the court
 * @param {string} [input.jurisdiction] - Court jurisdiction
 * @param {string} [input.effectiveDate] - When the attendance direction takes effect (ISO)
 * @param {string} [input.sourceUrl] - Official source URL
 * @param {string} [input.verifiedAt] - Last verification date (ISO)
 * @returns {import('./witnessAllowanceModel.js').CourtAttendanceDirection}
 */
function createCourtAttendanceDirectionModel(input = {}) {
  const source = Object.values(ATTENDANCE_SOURCE).includes(input.source)
    ? input.source
    : ATTENDANCE_SOURCE.UNKNOWN;

  return Object.freeze({
    source,
    sourceReference: input.sourceReference || null,
    courtName: input.courtName || null,
    jurisdiction: input.jurisdiction || null,
    effectiveDate: input.effectiveDate || null,
    sourceUrl: input.sourceUrl || null,
    verifiedAt: input.verifiedAt || null,
    lastVerifiedAt: input.verifiedAt || null,
    provenance: createSourceProvenanceModel({
      title: 'Court Attendance Direction',
      publisher: input.publisher || 'Court System',
      url: input.sourceUrl,
      documentRef: input.sourceReference,
      publishedAt: input.effectiveDate,
      verifiedAt: input.verifiedAt,
    }),
    isStale: () => {
      if (!input.verifiedAt) return true;
      const lastVerified = new Date(String(input.verifiedAt));
      const now = new Date();
      const diffDays = (now - lastVerified) / (1000 * 60 * 60 * 24);
      return diffDays > DEFAULT_STALENESS_THRESHOLD_DAYS;
    },
    getStaleWarning: () => {
      if (!input.verifiedAt) return 'Verification date not available';
      const lastVerified = new Date(String(input.verifiedAt));
      const now = new Date();
      const diffDays = (now - lastVerified) / (1000 * 60 * 60 * 24);
      if (diffDays > DEFAULT_STALENESS_THRESHOLD_DAYS) {
        return `Attendance direction data may be stale (last verified ${Math.round(diffDays)} days ago)`;
      }
      return null;
    },
  });
}

/**
 * Builds a Witness Allowance Rule model.
 * Provides state/court-specific allowance rules only when verified.
 * @param {object} input
 * @param {string} [input.state] - Indian state jurisdiction
 * @param {string} [input.courtType] - Type of court
 * @param {string} [input.allowanceType] - Type of allowance (travel, diet, etc.)
 * @param {number} [input.allowanceAmount] - Allowance amount (only when verified)
 * @param {string} [input.currency] - Currency (e.g., INR)
 * @param {string} [input.effectiveDate] - When the allowance rules take effect (ISO)
 * @param {string} [input.sourceUrl] - Official source URL
 * @param {string} [input.verifiedAt] - Last verification date (ISO)
 * @returns {import('./witnessAllowanceModel.js').WitnessAllowanceRule}
 */
function createWitnessAllowanceRuleModel(input = {}) {
  const state = Object.values(STATE).includes(input.state)
    ? input.state
    : STATE.UNKNOWN;
  const courtType = Object.values(COURT_TYPE).includes(input.courtType)
    ? input.courtType
    : COURT_TYPE.UNKNOWN;
  const allowanceType = Object.values(ALLOWANCE_TYPE).includes(input.allowanceType)
    ? input.allowanceType
    : ALLOWANCE_TYPE.UNKNOWN;

  const rule = Object.freeze({
    state,
    courtType,
    allowanceType,
    allowanceAmount: input.allowanceAmount || null,
    currency: input.currency || 'INR',
    effectiveDate: input.effectiveDate || null,
    sourceUrl: input.sourceUrl || null,
    verifiedAt: input.verifiedAt || null,
    provenance: createSourceProvenanceModel({
      title: 'Witness Allowance Rule',
      publisher: input.publisher || 'Court/Sate Authority',
      url: input.sourceUrl,
      documentRef: null,
      publishedAt: input.effectiveDate,
      verifiedAt: input.verifiedAt,
    }),
    verificationStatus: input.verifiedAt
      ? VERIFICATION_STATUS.VERIFIED
      : VERIFICATION_STATUS.UNVERIFIED,
    isStale: () => {
      if (!input.verifiedAt) return true;
      const lastVerified = new Date(String(input.verifiedAt));
      const now = new Date();
      const diffDays = (now - lastVerified) / (1000 * 60 * 60 * 24);
      return diffDays > DEFAULT_STALENESS_THRESHOLD_DAYS;
    },
    getStaleWarning: () => {
      if (!input.verifiedAt) return 'Verification date not available';
      const lastVerified = new Date(String(input.verifiedAt));
      const now = new Date();
      const diffDays = (now - lastVerified) / (1000 * 60 * 60 * 24);
      if (diffDays > DEFAULT_STALENESS_THRESHOLD_DAYS) {
        return `Allowance rule data may be stale (last verified ${Math.round(diffDays)} days ago)`;
      }
      return null;
    },
    // Critical: allowanceAmount must never be present when unverified
    getAllowanceAmount: function () {
      if (this.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
        return null; // Never infer or display unverified amounts
      }
      return this.allowanceAmount;
    },
  });

  // Attach provenance methods to the rule object
  rule.isStale = rule.isStale;
  rule.getStaleWarning = rule.getStaleWarning;

  return rule;
}

/**
 * Builds a Private Checklist model for court office.
 * Offers a private checklist of documents and questions for the court office.
 * No case-sensitive information is collected.
 * @param {object} input
 * @param {Array} [input.documents] - List of document questions
 * @param {Array} [input.questions] - List of questions for court office
 * @returns {import('./witnessAllowanceModel.js').PrivateChecklist}
 */
function createPrivateChecklistModel(input = {}) {
  const documents = input.documents || [
    'Summons or court order reference number',
    'Valid photo identification (Aadhaar, Passport, Voter ID)',
    'Address proof',
    'Any prior court attendance records',
    'Travel details (mode of transport, distance)',
  ];

  const questions = input.questions || [
    'What is the exact date and time of required attendance?',
    'Which court or tribunal is the summons issued from?',
    'Is travel allowance provided, and what is the claim process?',
    'Is diet allowance provided for daily court attendance?',
    'Are there any specific documents I need to carry?',
    'What are the consequences of missing the attendance date?',
    'Is there any support available for vulnerable witnesses?',
    'How can I confirm my attendance direction without revealing case details?',
  ];

  return Object.freeze({
    documents,
    questions,
    lastUpdated: new Date().toISOString(),
  });
}

// ---------------------------------------------------------------------------
// Safety and Confidentiality Model
// ---------------------------------------------------------------------------

/**
 * Builds a Safety Guidance model.
 * Includes safety and confidentiality guidance and avoids collecting testimony.
 * @returns {import('./witnessAllowanceModel.js').SafetyGuidance}
 */
function createSafetyGuidanceModel() {
  return Object.freeze({
    // Core principle: do not collect or store testimony, case details, or witness identities
    collectTestimony: false,
    collectCaseDetails: false,

    // Confidentiality guidance
    confidentiality: {
      // Do not share case numbers, court names, or witness identities in public or online
      avoidDisclosingCaseIdentifiers: true,
      // Keep summons/order reference numbers private
      protectReferenceNumbers: true,
      // Use generic guidance only - no case-specific advice
      provideGenericGuidanceOnly: true,
    },

    // Safety recommendations
    safety: {
      // Keep all court documents in a secure location
      secureDocumentStorage: true,
      // Do not discuss case details with unauthorized persons
      limitCaseDiscussions: true,
      // Be aware of potential risks when attending court
      courtAttendanceRisks: true,
      // Seek legal advice if feeling pressured or unsafe
      seekLegalAdvice: true,
    },

    // What to do if safety is a concern
    ifSafetyConcern: {
      contactLegalAid: 'Contact legal aid or lawyer immediately',
      courtSupportServices: ' inquire about witness support services at the court',
      policeAssistance: 'Contact police if feeling threatened',
      documentEverything: 'Keep records of any intimidation or harassment',
    },

    // Emergency contacts (generic, not case-specific)
    emergency: {
      legalAidHelpline: '15100 (India - National Legal Services Authority)',
      womenHelpline: '181 (India - Women Helpline)',
      generalEmergency: '112 (India - Emergency Services)',
    },
  });
}

/**
 * Exports all models and utilities for this guide.
 */

// Export utility functions
export {
  STATE,
  COURT_TYPE,
  ALLOWANCE_TYPE,
  ATTENDANCE_SOURCE,
  VERIFICATION_STATUS,
  createSourceProvenanceModel,
  createCourtAttendanceDirectionModel,
  createWitnessAllowanceRuleModel,
  createPrivateChecklistModel,
  createSafetyGuidanceModel,
  DEFAULT_STALENESS_THRESHOLD_DAYS,
};

// Note: ALLOWANCE_TYPE_LABELS, ATTENDANCE_SOURCE_LABELS, VERIFICATION_STATUS_LABELS
// are available via the namespace export above (export * from './witnessAllowanceModel.js').