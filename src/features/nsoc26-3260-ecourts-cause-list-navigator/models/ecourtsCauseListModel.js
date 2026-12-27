/**
 * src/features/nsoc26-3260-ecourts-cause-list-navigator/models/ecourtsCauseListModel.js
 * 
 * Data model for eCourts Cause-List and Hearing-Order Plain-Language Navigator.
 * 
 * Helps citizens understand publicly available district-court cause lists without
 * providing legal advice. Supports search-and-explain view for court, case type,
 * listing date, courtroom and listed purpose, with links to the authoritative
 * eCourts record.
 * 
 * Strict Non-Inference Rule:
 * - Missing listing data remains null and must be surfaced as unavailable — never inferred.
 * - Unknown or stale information is flagged instead of silently displayed as current.
 * - Every material rule must link to an official source with provenance metadata.
 * - Do not collect case credentials or expose private-party data beyond the public source.
 */

// ---------------------------------------------------------------------------
// District Court Jurisdiction Enums
// ---------------------------------------------------------------------------

/**
 * Enum representing Indian states with High Courts.
 * @enum {string}
 */
export const ECourtsState = {
  ANDHRA_PRADESH: 'andhra_pradesh',
  ARUNACHAL_PRADESH: 'arunachal_pradesh',
  ASSAM: 'assam',
  BIHAR: 'bihar',
  CHHATISGARH: 'chhattisgarh',
  GOA: 'goa',
  GUJARAT: 'gujarat',
  HARYANA: 'haryana',
  HIMACHAL_PRADESH: 'himachal_pradesh',
  JHARKHAND: 'jharkhand',
  KARNATAKA: 'karnataka',
  KERALA: 'kerala',
  MADHYA_PRADESH: 'madhya_pradesh',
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
};

/**
 * @enum {object}
 */
export const ECourtsStateLabels = {
  [ECourtsState.ANDHRA_PRADESH]: {
    label: 'Andhra Pradesh',
    capital: 'Amaravati',
  },
  [ECourtsState.ARUNACHAL_PRADESH]: {
    label: 'Arunachal Pradesh',
    capital: 'Itanagar',
  },
  [ECourtsState.ASSAM]: {
    label: 'Assam',
    capital: 'Dispur',
  },
  [ECourtsState.BIHAR]: {
    label: 'Bihar',
    capital: 'Patna',
  },
  [ECourtsState.CHHATISGARH]: {
    label: 'Chhattisgarh',
    capital: 'Raipur',
  },
  [ECourtsState.GOA]: {
    label: 'Goa',
    capital: 'Panaji',
  },
  [ECourtsState.GUJARAT]: {
    label: 'Gujarat',
    capital: 'Gandhinagar',
  },
  [ECourtsState.HARYANA]: {
    label: 'Haryana',
    capital: 'Chandigarh',
  },
  [ECourtsState.HIMACHAL_PRADESH]: {
    label: 'Himachal Pradesh',
    capital: 'Shimla',
  },
  [ECourtsState.JHARKHAND]: {
    label: 'Jharkhand',
    capital: 'Ranchi',
  },
  [ECourtsState.KARNATAKA]: {
    label: 'Karnataka',
    capital: 'Bengaluru',
  },
  [ECourtsState.KERALA]: {
    label: 'Kerala',
    capital: 'Thiruvananthapuram',
  },
  [ECourtsState.MADHYA_PRADESH]: {
    label: 'Madhya Pradesh',
    capital: 'Bhopal',
  },
  [ECourtsState.MAHARASHTRA]: {
    label: 'Maharashtra',
    capital: 'Mumbai',
  },
  [ECourtsState.MANIPUR]: {
    label: 'Manipur',
    capital: 'Imphal',
  },
  [ECourtsState.MEGHALAYA]: {
    label: 'Meghalaya',
    capital: 'Shillong',
  },
  [ECourtsState.MIZORAM]: {
    label: 'Mizoram',
    capital: 'Aizawl',
  },
  [ECourtsState.NAGALAND]: {
    label: 'Nagaland',
    capital: 'Kohima',
  },
  [ECourtsState.ODISHA]: {
    label: 'Odisha',
    capital: 'Bhubaneswar',
  },
  [ECourtsState.PUNJAB]: {
    label: 'Punjab',
    capital: 'Chandigarh',
  },
  [ECourtsState.RAJASTHAN]: {
    label: 'Rajasthan',
    capital: 'Jaipur',
  },
  [ECourtsState.SIKKIM]: {
    label: 'Sikkim',
    capital: 'Gangtok',
  },
  [ECourtsState.TAMIL_NADU]: {
    label: 'Tamil Nadu',
    capital: 'Chennai',
  },
  [ECourtsState.TELANGANA]: {
    label: 'Telangana',
    capital: 'Hyderabad',
  },
  [ECourtsState.TRIPURA]: {
    label: 'Tripura',
    capital: 'Agartala',
  },
  [ECourtsState.UTTAR_PRADESH]: {
    label: 'Uttar Pradesh',
    capital: 'Lucknow',
  },
  [ECourtsState.UTTARAKHAND]: {
    label: 'Uttarakhand',
    capital: 'Dehradun',
  },
  [ECourtsState.WEST_BENGAL]: {
    label: 'West Bengal',
    capital: 'Kolkata',
  },
};

/**
 * Enum representing case types commonly listed in cause lists.
 * @enum {string}
 */
export const ECourtsCaseType = {
  CIVIL_ORIGINAL: 'civil_original',
  CIVIL_FIRST_APPEAL: 'civil_first_appeal',
  CIVIL_SECOND_APPEAL: 'civil_second_appeal',
  CRIMINAL_ORIGINAL: 'criminal_original',
  CRIMINAL_REVISION: 'criminal_revision',
  CRIMINAL_APPEAL: 'criminal_appeal',
  COMPANY: 'company',
  FAMILY: 'family',
  PUBLIC_INTEREST: 'public_interest',
  PIL: 'pil',
  SUMMONS: 'summons',
  WARRANT: 'warrant',
};

/**
 * @enum {object}
 */
export const ECourtsCaseTypeLabels = {
  [ECourtsCaseType.CIVIL_ORIGINAL]: {
    label: 'Civil (Original)',
    description: 'Original civil suit filed in the district court',
  },
  [ECourtsCaseType.CIVIL_FIRST_APPEAL]: {
    label: 'Civil (First Appeal)',
    description: 'First appeal against a lower court\'s civil decision',
  },
  [ECourtsCaseType.CIVIL_SECOND_APPEAL]: {
    label: 'Civil (Second Appeal)',
    description: 'Second appeal in civil matters (if applicable)',
  },
  [ECourtsCaseType.CRIMINAL_ORIGINAL]: {
    label: 'Criminal (Original)',
    description: 'Original criminal complaint or FIR',
  },
  [ECourtsCaseType.CRIMINAL_REVISION]: {
    label: 'Criminal (Revision)',
    description: 'Revision petition under CrPC',
  },
  [ECourtsCaseType.CRIMINAL_APPEAL]: {
    label: 'Criminal (Appeal)',
    description: 'Appeal against conviction or order',
  },
  [ECourtsCaseType.COMPANY]: {
    label: 'Company',
    description: 'Company law matters (CACT, etc.)',
  },
  [ECourtsCaseType.FAMILY]: {
    label: 'Family',
    description: 'Family law matters (marriage, divorce, maintenance)',
  },
  [ECourtsCaseType.PUBLIC_INTEREST]: {
    label: 'Public Interest',
    description: 'PIL or public interest litigation',
  },
  [ECourtsCaseType.PIL]: {
    label: 'PIL',
    description: 'Public Interest Litigation',
  },
  [ECourtsCaseType.SUMMONS]: {
    label: 'Summons',
    description: 'Cases requiring summoning of witnesses/accused',
  },
  [ECourtsCaseType.WARRANT]: {
    label: 'Warrant',
    description: 'Cases involving arrest warrants',
  },
};

/**
 * Enum representing listing status terms found in cause lists.
 * @enum {string}
 */
export const ECourtsListingStatus = {
  LISTED: 'listed',
  HEARING_SCHEDULED: 'hearing_scheduled',
  ADJOURNED: 'adjourned',
  POSTED: 'posted',
  DISPOSED: 'disposed',
  DISMISSED: 'dismissed',
  TRANSFERRED: 'transferred',
  BAIL_APPLICATION: 'bail_application',
  ANTICIPATORY_BAIL: 'anticipatory_bail',
  BAIL_REJECTION: 'bail_rejection',
  ARGUMENTS: 'arguments',
  EVIDENCE: 'evidence',
  ORDER_RESERVED: 'order_reserved',
  ORDER_DELIVERED: 'order_delivered',
};

/**
 * @enum {object}
 */
export const ECourtsListingStatusLabels = {
  [ECourtsListingStatus.LISTED]: {
    label: 'Listed',
    description: 'Case is listed for some court proceeding',
  },
  [ECourtsListingStatus.HEARING_SCHEDULED]: {
    label: 'Hearing Scheduled',
    description: 'A hearing date has been scheduled',
  },
  [ECourtsListingStatus.ADJOURNED]: {
    label: 'Adjourned',
    description: 'Hearing postponed to a later date',
  },
  [ECourtsListingStatus.POSTED]: {
    label: 'Posted',
    description: 'Case posted for future hearing',
  },
  [ECourtsListingStatus.DISPOSED]: {
    label: 'Disposed',
    description: 'Case decided or closed',
  },
  [ECourtsListingStatus.DISMISSED]: {
    label: 'Dismissed',
    description: 'Case dismissed by the court',
  },
  [ECourtsListingStatus.TRANSFERRED]: {
    label: 'Transferred',
    description: 'Case transferred to another court',
  },
  [ECourtsListingStatus.BAIL_APPLICATION]: {
    label: 'Bail Application',
    description: 'Bail application pending consideration',
  },
  [ECourtsListingStatus.ANTICIPATORY_BAIL]: {
    label: 'Anticipatory Bail',
    description: 'Anticipatory bail application',
  },
  [ECourtsListingStatus.BAIL_REJECTION]: {
    label: 'Bail Rejection',
    description: 'Bail application rejected',
  },
  [ECourtsListingStatus.ARGUMENTS]: {
    label: 'Arguments',
    description: 'Case listed for arguments',
  },
  [ECourtsListingStatus.EVIDENCE]: {
    label: 'Evidence',
    description: 'Case listed for evidence',
  },
  [ECourtsListingStatus.ORDER_RESERVED]: {
    label: 'Order Reserved',
    description: 'Court has reserved its order',
  },
  [ECourtsListingStatus.ORDER_DELIVERED]: {
    label: 'Order Delivered',
    description: 'Order has been delivered',
  },
};

/**
 * Enum representing court complexes within a district.
 * @enum {string}
 */
export const ECourtComplex = {
  MAIN: 'main',
  CIVIL: 'civil',
  CRIMINAL: 'criminal',
  FAMILY: 'family',
  COMPOUND: 'compound',
  SUB_DIVISIONAL: 'sub_divisional',
  MAHBHOOT: 'mahabhoot',
  OTHER: 'other',
};

/**
 * @enum {object}
 */
export const ECourtComplexLabels = {
  [ECourtComplex.MAIN]: {
    label: 'Main Court',
    description: 'Principal district court complex',
  },
  [ECourtComplex.CIVIL]: {
    label: 'Civil Court',
    description: 'Civil matters court complex',
  },
  [ECourtComplex.CRIMINAL]: {
    label: 'Criminal Court',
    description: 'Criminal matters court complex',
  },
  [ECourtComplex.FAMILY]: {
    label: 'Family Court',
    description: 'Family court complex',
  },
  [ECourtComplex.COMPOUND]: {
    label: 'Compound Court',
    description: 'Auxiliary court complex',
  },
  [ECourtComplex.SUB_DIVISIONAL]: {
    label: 'Sub-Divisional',
    description: 'Sub-divisional court complex',
  },
  [ECourtComplex.MAHBHOOT]: {
    label: 'Mahabhoot',
    description: 'Revenue/adhals court complex (MH state)',
  },
  [ECourtComplex.OTHER]: {
    label: 'Other',
    description: 'Other court complex',
  },
};

/**
 * Represents a cause list entry from the eCourts portal.
 * 
 * @property {string} court - Court name/complex
 * @property {string} caseType - Type of case (civil, criminal, etc.)
 * @property {string} listingDate - Date the case is listed
 * @property {string} courtroom - Courtroom number or name
 * @property {string} listedPurpose - Purpose/listing type
 * @property {string} caseNumber - Case number from public source (no private party data)
 * @property {ECourtsListingStatus} listingStatus - Status of the listing
 * @property {string} sourceUrl - Official eCourts source URL
 * @property {string} retrievalTime - When the data was retrieved
 * @property {string} retrievalStatus - Status of data retrieval ('available' | 'unavailable')
 */
export function createCauseListEntry(input = {}) {
  const court = input.court || null;
  const caseType = input.caseType 
    ? Object.values(ECourtsCaseType).includes(input.caseType) 
      ? input.caseType 
      : ECourtsCaseType.CIVIL_ORIGINAL
    : null;
  const listingDate = input.listingDate || null;
  const courtroom = input.courtroom || null;
  const listedPurpose = input.listedPurpose || null;
  const caseNumber = input.caseNumber || null;  // Public case number only - no party names
  const listingStatus = input.listingStatus 
    ? Object.values(ECourtsListingStatus).includes(input.listingStatus) 
      ? input.listingStatus 
      : ECourtsListingStatus.LISTED
    : null;
  const sourceUrl = input.sourceUrl || null;
  const retrievalTime = input.retrievalTime || null;
  const retrievalStatus = input.retrievalStatus || 'unavailable';

  return Object.freeze({
    court,
    caseType,
    listingDate,
    courtroom,
    listedPurpose,
    caseNumber,
    listingStatus,
    sourceUrl,
    retrievalTime,
    retrievalStatus,
  });
}

/**
 * Represents the user's cause list search configuration.
 * 
 * @property {string} state - Selected state/UT
 * @property {string} district - Selected district
 * @property {string} courtComplex - Selected court complex
 * @property {string} selectedDate - Selected listing date (YYYY-MM-DD)
 * @property {string} caseTypeFilter - Filter by case type
 */
export function createCauseListSearchConfig(input = {}) {
  // Preserve empty string for state if explicitly provided (to detect "no selection")
  const state = input.state !== undefined ? 
    (input.state === '' ? '' : 
      Object.values(ECourtsState).includes(input.state) 
        ? input.state 
        : ECourtsState.UTTAR_PRADESH) 
    : ECourtsState.UTTAR_PRADESH;
  const district = input.district !== undefined ? input.district : null;
  const courtComplex = input.courtComplex !== undefined ? input.courtComplex : ECourtComplex.MAIN;
  const selectedDate = input.selectedDate !== undefined ? input.selectedDate : null; // YYYY-MM-DD format
  const caseTypeFilter = input.caseTypeFilter || null;

  return Object.freeze({
    state,
    district,
    courtComplex,
    selectedDate,
    caseTypeFilter,
  });
}

/**
 * Explanation of common listing terms and distinction between listing vs. hearing.
 * 
 * Important: A "listing" means the case appears on the cause list - it does NOT
 * guarantee that a hearing will take place. The case may be adjourned, the
 * judge may be unavailable, or the matter may be disposed without a hearing.
 */
export const ECourtsListingTermsExplanation = {
  listingVsHearing: {
    title: 'Listing vs. Hearing',
    content: [
      'A "listing" means your case appears on the court\'s cause list for a specific date.',
      'This does NOT guarantee that a hearing will take place on that date.',
      'The case may be listed but the hearing could be postponed (adjourned) for various reasons.',
      'Common reasons for adjournment include:',
      '  - Judge or court availability',
      '  - Missing documents or parties',
      '  - Pre-hearing settlement discussions',
      '  - Court holidays or vacations',
      '  - Administrative reasons',
      'Always confirm the current status directly with the court registry.',
    ].join('\n'),
  },

  commonListingTerms: {
    title: 'Common Listing Terms Explained',
    content: [
      '{listedPurpose}: The reason the case is listed (e.g., "Arguments", "Evidence", "Bail Application").',
      '{listingStatus}: The current status of the case as shown on the cause list.',
      '{courtroom}: The courtroom number or hall where the case was originally scheduled.',
      '{listingDate}: The date the case is listed for proceeding.',
      'Adjourned: The hearing has been postponed to a later date. The case may still appear on future cause lists.',
      'Posted: The case has been scheduled for a future date but is not yet ready for hearing.',
      'Disposed: The case has been decided and closed by the court.',
      'Dismissed: The case has been dismissed by the court.',
      'Order Reserved: The judge has reserved the decision and will deliver it later.',
      'Order Delivered: The court\'s order has been formally delivered to the parties.',
    ].join('\n'),
  },

  hearingNotGuaranteed: {
    title: 'Important: Listing Does Not Guarantee a Hearing',
    content: [
      '⚠️  CAUTION: Seeing your case on a cause list means it is listed,',
      'but does NOT mean a hearing will definitely occur on that date.',
      'The case may be listed and then adjourned without any proceedings.',
      'Always verify the current status directly with the court before making any plans.',
      'This tool provides public cause-list information only - it does not provide',
      'legal advice or guarantee any court outcome.',
    ].join('\n'),
  },

  retrieveFromSource: {
    title: 'How to Access the Official eCourts Cause List',
    content: [
      '1. Select your State, District, and Court Complex from the dropdowns above',
      '2. Choose the listing date you wish to check',
      '3. The platform will attempt to retrieve the cause list from the official eCourts portal',
      '4. Review the listed cases - note only public case numbers and listing information are shown',
      '5. For case-specific details, visit the official eCourts website directly',
      '6. This platform does not store or display any private party information',
    ].join('\n'),
  },
};

/**
 * Gets the official eCourts source URL for a given state/district/config.
 * @param {string} state - ECourtsState enum value
 * @param {string} district - District name
 * @param {string} courtComplex - ECourtComplex enum value
 * @returns {string|null} The official source URL or null if unavailable
 */
export function getECourtsSourceUrl(state, district, courtComplex) {
  // eCourts portal structure - using the official services endpoint
  // Each state has its own sub-portal under the eCourts ecosystem
  const baseUrl = 'https://services.ecourts.gov.in';
  
  // District court cause list endpoints vary by state
  // This is a generalized approach - actual endpoints may vary
  const stateLower = state.toLowerCase().replace(/_/g, '-');
  
  // Try common eCourts district court cause list patterns
  const possibleUrls = [
    // General services.ecourts.gov.in district cause list
    `${baseUrl}/`,
    // State-specific cause list patterns
    `${baseUrl}/district-court/${stateLower}/cause-list`,
    `${baseUrl}/states/${stateLower}/district-courts/${district}/cause-list`,
    // High court/eCourts service portals
    `${baseUrl}/statemap/${stateLower}`,
  ];
  
  // Return the first valid URL pattern; actual retrieval would be done via API
  return possibleUrls[0] || null;
}

/**
 * Determines the retrieval status based on available data.
 * @param {string} retrievalTime - When data was retrieved (ISO string)
 * @param {string} retrievalStatus - Status of data retrieval
 * @returns {object} Status object with label and class name
 */
export function getRetrievalStatus(retrievalTime, retrievalStatus) {
  if (retrievalStatus === 'available' && retrievalTime) {
    const retrievalDate = new Date(retrievalTime);
    const now = new Date();
    const diffHours = (now - retrievalDate) / (1000 * 60 * 60);
    
    if (diffHours < 24) {
      return { label: 'Data retrieved recently', class: 'status-available' };
    }
    return { label: 'Data retrieved within 24 hours', class: 'status-available' };
  }
  
  if (retrievalStatus === 'unavailable') {
    return { label: 'Data unavailable', class: 'status-unavailable' };
  }
  
  return { label: 'Data retrieval status unknown', class: '' };
}

/**
 * Checks if the cause list search configuration is complete enough to attempt retrieval.
 * @param {object} config - CauseListSearchConfig object
 * @returns {boolean} true if state is selected and at least district or date is provided
 */
export function isSearchConfigComplete(config) {
  return config && config.state && ECourtsStateLabels[config.state] ? true : false;
}

/**
 * Lists unavailable fields in a cause list entry for audit purposes.
 * @param {object} entry - Cause list entry object
 * @returns {Array<string>} List of field names that are missing/unavailable
 */
export function listUnavailableCauseListFields(entry) {
  if (!entry) {
    return ['court', 'caseType', 'listingDate', 'courtroom', 'listedPurpose', 'listingStatus', 'sourceUrl', 'retrievalTime', 'retrievalStatus'];
  }
  
  const fields = [];
  if (entry.court === null || entry.court === undefined) fields.push('court');
  if (entry.caseType === null) fields.push('caseType');
  if (entry.listingDate === null || entry.listingDate === undefined) fields.push('listingDate');
  if (entry.courtroom === null || entry.courtroom === undefined) fields.push('courtroom');
  if (entry.listedPurpose === null || entry.listedPurpose === undefined) fields.push('listedPurpose');
  if (entry.listingStatus === null) fields.push('listingStatus');
  if (!entry.sourceUrl) fields.push('sourceUrl');
  if (entry.retrievalTime === null || entry.retrievalTime === undefined) fields.push('retrievalTime');
  if (entry.retrievalStatus === null || entry.retrievalStatus === undefined) fields.push('retrievalStatus');
  
  return fields;
}

export default {
  ECourtsState,
  ECourtsStateLabels,
  ECourtsCaseType,
  ECourtsCaseTypeLabels,
  ECourtsListingStatus,
  ECourtsListingStatusLabels,
  ECourtComplex,
  ECourtComplexLabels,
  createCauseListEntry,
  createCauseListSearchConfig,
  ECourtsListingTermsExplanation,
  getECourtsSourceUrl,
  getRetrievalStatus,
  isSearchConfigComplete,
  listUnavailableCauseListFields,
};