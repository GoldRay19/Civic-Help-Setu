/**
 * Localization strings for Issue #4291:
 * Municipal Water Tanker Allocation and Delivery Transparency Tracker.
 *
 * Uses the repository's existing translation conventions.
 * Do not silently machine-translate legal or procedural text as if it were an authoritative translation.
 */

export const locale = {
  title: 'Municipal Water Tanker Allocation & Delivery Transparency',
  subtitle: 'Inspect published tanker schedules, report missed deliveries, document allocation irregularities, and track ward-level resolution.',

  // Filters
  filters: {
    all: 'All',
    state: 'State',
    authority: 'Authority',
    ward: 'Ward / Locality',
    year: 'Tariff Year',
    status: 'Data Status',
    search: 'Search (authority, location, category, ID)',
    reset: 'Reset filters',
  },

  // Tabs
  tabs: {
    notices: 'Official Notices & Rules',
    journey: 'Journey & Checklists',
    progress: 'Private Progress',
    gaps: 'Service Gaps',
  },

  // Sections
  sections: {
    officialNotices: 'Official Interruption Notices & Tanker Rules',
    plainJourney: 'Plain-Language User Journey',
    checklists: 'Document Checklists',
    terminology: 'Contextual Terminology',
    privateTracking: 'Private Progress Tracking',
    serviceGaps: 'Service Gap Aggregates',
  },

  // Badges
  badges: {
    current: 'Current verified',
    ok: 'OK',
    warn: 'Warning',
    danger: 'Danger',
    unavailable: 'Unavailable',
    changed: 'Changed',
    conflicting: 'Conflicting',
  },

  // Disclaimer / privacy
  disclaimer: 'This is a transparency tracking tool. Nothing on this page guarantees tanker dispatch, water potability, fee waiver, or legal eligibility outcomes.',
  privacyNote: 'Citizen observations are unverified by default. Personal identifiers (Aadhaar, PAN, phone, OTP, bank details) are never stored or displayed.',

  // Language toggle
  plainToggle: 'Plain language',
  standardLabel: 'Standard',

  // Offline banner
  offlineBanner: 'Low-bandwidth text-lite mode enabled. Non-essential assets disabled.',

  // Announcements
  announcements: {
    languageChanged: 'Language changed to {lang}.',
    plainEnabled: 'Plain language explanations enabled.',
    standardEnabled: 'Standard terminology view enabled.',
    lowBandwidthEnabled: 'Low-bandwidth text-lite mode enabled.',
    standardViewEnabled: 'Standard visual layout enabled.',
    filtersReset: 'All jurisdiction and status filters reset.',
  },
};