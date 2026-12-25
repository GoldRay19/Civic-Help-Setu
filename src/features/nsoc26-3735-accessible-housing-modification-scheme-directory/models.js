//
// Accessible Housing Modification and Home-Retrofit Assistance Scheme Directory
// Feature #3735 | Level 3 Implementation
//
// Structured, jurisdiction-aware data for government grants, subsidies and local-body
// support funding accessibility modifications (ramps, accessible toilets, handrails,
// doorway changes, etc.). Verified official facts only.
//
// @see https://github.com/GoldRay19/Civic-Help-Setu/issues/3735
//

/**
 * AccessibleModificationScheme model representing a verified government scheme
 * for accessible housing modifications.
 * Verified official facts only.
 */
export type AccessibleModificationScheme = {
  /** Unique identifier for the scheme */
  id: string
  /** Name of the scheme */
  name: string
  /** The government body / issuing authority operating the scheme */
  authority: string
  /** The type of modification the scheme funds (ramp, toilet, handrail, doorway, etc.) */
  modificationType: 'ramp' | 'accessible-toilet' | 'handrail' | 'doorway' | 'widening' | 'bathroom-adaptation' | 'kitchen-adaptation' | 'other'
  /** eligible applicant categories (e.g., 'senior-citizens', 'persons-with-disabilities', 'low-income', 'renters', 'owners') */
  eligibleApplicants: string[]
  /** Property tenure rules (e.g., 'owners', 'renters', 'both', 'specific-conditions') */
  propertyTenure: 'owners' | 'renters' | 'both' | 'specific-conditions' | 'all'
  /** Approved works / eligible modification types */
  approvedWorks: string[]
  /** Inspection requirements */
  inspectionRequirements: {
    /** Whether an inspection is required before work begins */
    required: boolean
    /** Description of inspection process */
    description: string
  }
  /** Reimbursement process description */
  reimbursementProcess: string
  /** Effective/publication date (ISO) */
  effectiveDate: string
  /** Jurisdiction served (city, district, state, national) */
  jurisdiction: string
  /** Whether the scheme is currently active */
  isActive: boolean
  /** When the scheme was last verified (ISO date) */
  lastVerifiedAt: string
  /** Source URL where the scheme was confirmed */
  sourceUrl: string
  /** Version date when this record was created */
  versionDate: string
  /** Change history for provenance tracking */
  history: Array<{
    version: number
    at: string
    by: string
    action: 'created' | 'edited' | 'published' | 'withdrawn'
    changes: Array<{ field: string; from: string; to: string }>
  }>
  /** Status label for display */
  statusLabel: 'active' | 'expired' | 'paused' | 'unavailable' | 'verified' | 'unverified'
  /** Plain-language summary */
  plainLanguageSummary: string
}

/**
 * AccessibleModificationChecklistItem model representing a home-needs checklist item.
 */
export type AccessibleModificationChecklistItem = {
  /** Unique identifier */
  id: string
  /** Checklist question/description */
  text: string
  /** Whether the item has been addressed/checked off */
  completed: boolean
  /** Which scheme(s) this item maps to (by scheme ID) */
  schemeIds: string[]
  /** Jurisdiction filter */
  jurisdiction?: string
}

/**
 * AccessibleModificationQueryParams model for querying schemes.
 */
export type AccessibleModificationQueryParams = {
  /** Optional modification type filter */
  modificationType?: 'ramp' | 'accessible-toilet' | 'handrail' | 'doorway' | 'widening' | 'bathroom-adaptation' | 'kitchen-adaptation' | 'other'
  /** Optional authority filter */
  authority?: string
  /** Optional jurisdiction filter */
  jurisdiction?: string
  /** Optional eligibility filter */
  eligibleApplicants?: string[]
  /** Optional status filter */
  status?: 'active' | 'expired' | 'paused' | 'unavailable' | 'verified' | 'unverified'
  /** Whether to include inactive schemes */
  includeInactive: boolean
  /** Whether to include unverified schemes */
  includeUnverified: boolean
}

/**
 * VerificationStatus enum for tracking verification state of all records.
 */
export type VerificationStatus = 'verified' | 'unverified' | 'stale' | 'expired' | 'paused' | 'withdrawn'

/**
 * Locale strings for localization support.
 * Keys correspond to UI text that may be localized.
 */
export type LocaleStrings = {
  [key: string]: string
  /** Empty state message when no schemes available */
  emptyStateNoSchemes: string
  /** Empty state message when no schemes match filters */
  emptyStateNoSchemesMatch: string
  /** Error state message */
  errorStateFailed: string
  /** Warning state message for stale data */
  warningStateStaleData: string
  /** Info state message for expired/paused/unavailable */
  infoStateExpired: string
  /** Info state message for paused */
  infoStatePaused: string
  /** Info state message for unavailable */
  infoStateUnavailable: string
  /** Info state message for unverified */
  infoStateUnverified: string
  /** Label for verification status verified */
  verificationStatusVerified: string
  /** Label for verification status unverified */
  verificationStatusUnverified: string
  /** Label for verification status stale */
  verificationStatusStale: string
  /** Label for verification status expired */
  verificationStatusExpired: string
  /** Label for verification status paused */
  verificationStatusPaused: string
  /** Label for verification status unavailable */
  verificationStatusUnavailable: string
  /** Label for modification type ramp */
  modificationTypeRamp: string
  /** Label for modification type accessible-toilet */
  modificationTypeAccessibleToilet: string
  /** Label for modification type handrail */
  modificationTypeHandrail: string
  /** Label for modification type doorway */
  modificationTypeDoorway: string
  /** Label for modification type widening */
  modificationTypeWidening: string
  /** Label for modification type bathroom-adaptation */
  modificationTypeBathroomAdaptation: string
  /** Label for modification type kitchen-adaptation */
  modificationTypeKitchenAdaptation: string
  /** Label for modification type other */
  modificationTypeOther: string
  /** Label for property tenure owners */
  propertyTenureOwners: string
  /** Label for property tenure renters */
  propertyTenureRenters: string
  /** Label for property tenure both */
  propertyTenureBoth: string
  /** Label for property tenure specific-conditions */
  propertyTenureSpecificConditions: string
  /** Label for property tenure all */
  propertyTenureAll: string
  /** Checklist item text */
  checklistItem: string
  /** Checklist completed label */
  checklistCompleted: string
  /** Checklist not completed label */
  checklistNotCompleted: string
  /** Last verified label */
  lastVerified: string
  /** Empty state message below verification threshold */
  emptyStateBelowVerification: string
  /** Help text for adding a new scheme */
  addSchemeHelp: string
  /** Scheme name field label */
  schemeName: string
  /** Authority field label */
  authorityField: string
  /** Modification type field label */
  modificationTypeField: string
  /** Eligible applicants field label */
  eligibleApplicantsField: string
  /** Property tenure field label */
  propertyTenureField: string
  /** Approved works field label */
  approvedWorksField: string
  /** Inspection requirements field label */
  inspectionRequirementsField: string
  /** Reimbursement process field label */
  reimbursementProcessField: string
  /** Effective date field label */
  effectiveDateField: string
  /** Jurisdiction field label */
  jurisdictionField: string
  /** Status field label */
  statusField: string
  /** Plain language summary field label */
  plainLanguageSummaryField: string
  /** Save button label */
  saveButton: string
  /** Cancel button label */
  cancelButton: string
  /** Delete confirmation text */
  deleteConfirmation: string
  /** Publish button label */
  publishButton: string
  /** Withdraw button label */
  withdrawButton: string
}

/**
 * Default locale strings (English).
 */
export const defaultLocale: LocaleStrings = {
  emptyStateNoSchemes: 'No accessible housing modification schemes available',
  emptyStateNoSchemesMatch: 'No schemes match your search criteria',
  errorStateFailed: 'Failed to load directory data',
  warningStateStaleData: 'Stale data - some entries may be outdated',
  infoStateExpired: 'This scheme has expired',
  infoStatePaused: 'This scheme is currently paused',
  infoStateUnavailable: 'This scheme is currently unavailable',
  infoStateUnverified: 'This scheme information is unverified',
  verificationStatusVerified: 'Verified',
  verificationStatusUnverified: 'Unverified',
  verificationStatusStale: 'Stale',
  verificationStatusExpired: 'Expired',
  verificationStatusPaused: 'Paused',
  verificationStatusUnavailable: 'Unavailable',
  modificationTypeRamp: 'Ramp',
  modificationTypeAccessibleToilet: 'Accessible toilet',
  modificationTypeHandrail: 'Handrail',
  modificationTypeDoorway: 'Doorway modification',
  modificationTypeWidening: 'Width widening',
  modificationTypeBathroomAdaptation: 'Bathroom adaptation',
  modificationTypeKitchenAdaptation: 'Kitchen adaptation',
  modificationTypeOther: 'Other',
  propertyTenureOwners: 'Home owners',
  propertyTenureRenters: 'Renters',
  propertyTenureBoth: 'Both',
  propertyTenureSpecificConditions: 'Specific conditions apply',
  propertyTenureAll: 'All',
  checklistItem: 'Home modification need',
  checklistCompleted: 'Completed',
  checklistNotCompleted: 'Not completed',
  lastVerified: 'Last Verified',
  emptyStateBelowVerification: 'No schemes within the selected filter range',
  addSchemeHelp: 'Add a verified government scheme for accessible housing modifications',
  schemeName: 'Scheme name',
  authorityField: 'Authority / issuing body',
  modificationTypeField: 'Modification type',
  eligibleApplicantsField: 'Eligible applicants',
  propertyTenureField: 'Property tenure rules',
  approvedWorksField: 'Approved works / eligible modifications',
  inspectionRequirementsField: 'Inspection requirements',
  reimbursementProcessField: 'Reimbursement process',
  effectiveDateField: 'Effective/publication date',
  jurisdictionField: 'Jurisdiction',
  statusField: 'Status',
  plainLanguageSummaryField: 'Plain-language summary',
  saveButton: 'Save',
  cancelButton: 'Cancel',
  deleteConfirmation: 'Are you sure you want to delete this scheme? This cannot be undone.',
  publishButton: 'Publish',
  withdrawButton: 'Withdraw',
}