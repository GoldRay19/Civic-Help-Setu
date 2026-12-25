/**
 * src/features/nsoc26-4340-fisher-community-landing-site-access/index.js
 * 
 * Feature index - exports models and utilities for the Fisher Community Landing-Site
 * Access and Coastal Permit Information Hub.
 */

export {
  // Models
  FisherSiteCase,
  
  // Enums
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
  
  // Constants
  DEFAULT_STALENESS_THRESHOLD_DAYS,
  
  // Services
  importRecords,
  getAllRecords,
  getRecord,
  searchRecords,
  getStaleSourceWarnings,
  getFilterOptions,
  exportRecords,
  deleteRecord,
  updateRecord,
  validateSourceProvenance,
  validateFisherSite,
};

export default {
  FisherSiteCase,
  importRecords,
  getAllRecords,
  searchRecords,
  getStaleSourceWarnings,
  getFilterOptions,
  exportRecords,
};
