/**
 * src/features/nsoc26-4883-public-heritage-site-access-navigator/index.js
 * 
 * Feature index - exports models and utilities for the heritage site access navigator.
 */

export {
  // Models
  HeritageSiteCase,
  HeritageSiteRestriction,
  
  // Enums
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
  
  // Utility functions
  createSourceProvenanceModel,
  hasForbiddenPII,
  getCustodian,
  getProtectedStatus,
  getVisitorAccess,
  getResearchAccess,
  getPhotographyRules,
  
  // Constants
  DEFAULT_STALENESS_THRESHOLD_DAYS,
};

export default {
  HeritageSiteCase,
  HeritageSiteRestriction,
};