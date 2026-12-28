/**
 * Public District Legal Aid Panel Lawyer Availability and Referral Feedback Directory
 * NSOC26 Level3 Feature (#5229)
 *
 * Data provenance & non-fabrication rules (mirroring Legal Services Authorities Act, 1987):
 * - Official portal URLs listed here are verified repo references to .gov.in / .nic.in domains.
 * - Unknown/unpublished local details (room numbers, personal lawyer contacts, local landlines,
 *   unconfirmed weekend hours, or live seat availability) are explicitly `null` / `NOT_PUBLISHED`
 *   and must NEVER be fabricated.
 * - Panel rosters never expose personal lawyer contact details, private addresses, or case files.
 * - Private legal service advertisements are structurally separated and excluded from official
 *   panel lawyer listings.
 * - Referral processes are explained without promising or guaranteeing an appointment slot.
 * - Private user notes / feedback remain private by default; only moderated summaries may be
 *   surface-transparently if explicitly authorised.
 * - Stale or broken contacts are flagged and can be reported; source expiry is tracked.
 */

// Stable directory schema version — bump on breaking data structure changes
export const DIRECTORY_SCHEMA_VERSION = 'chs-legal-aid-panel-directory/v1';

// Default reference date used for freshness/evaluation when none provided
export const DEFAULT_REFERENCE_DATE = '2026-12-28';

// How many days after which a record is considered stale (no last-verified update)
export const DIRECTORY_STALE_AFTER_DAYS = 90;

// How many days after which a panel roster is considered stale
export const ROSTER_STALE_AFTER_DAYS = 180;

// Listing type distinction: official panel vs private advertising
export const LISTING_TYPES = Object.freeze({
  OFFICIAL_PANEL_LISTING: 'OFFICIAL_PANEL_LISTING',
  PRIVATE_ADVERTISING: 'PRIVATE_ADVERTISING',
});

// Verification tier for source reliability
export const VERIFICATION_TIERS = Object.freeze({
  VERIFIED_PORTAL_REFERENCE: 'VERIFIED_PORTAL_REFERENCE', // .gov.in/.nic.in repo reference, last checked
  SNAPSHOT_REQUIRES_LIVE_CHECK: 'SNAPSHOT_REQUIRES_LIVE_CHECK', // published snapshot; user must verify live
  EXCLUDED_PRIVATE_AD: 'EXCLUDED_PRIVATE_AD', // commercial/paid ads excluded from official listing
});

// Link health status for source URLs
export const LINK_HEALTH_STATUS = Object.freeze({
  HEALTHY: 'healthy',
  REDIRECTED: 'redirected',
  BROKEN: 'broken',
  TIMEOUT: 'timeout',
  UNCHECKED: 'unchecked',
  UNAVAILABLE: 'unavailable',
});

// Status states for a directory record
export const RECORD_STATUS = Object.freeze({
  ACTIVE: 'active',
  STALE: 'stale',
  EXPIRED: 'expired',
  SUPERSEDED: 'superseded',
  MISSING: 'missing',
});

// Private note visibility
export const PRIVATE_NOTE_VISIBILITY = Object.freeze({
  PRIVATE: 'private',       // Only visible to the author/moderator
  AUTHOR_ONLY: 'author_only', // Visible only to the record author
  MODERATED: 'moderated',     // May be shown in moderated summary (redacted)
});

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// District boundary change records — helps resolve jurisdiction aliasing (e.g., Thane → Palghar)
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export const DISTRICT_BOUNDARY_CHANGES = Object.freeze([
  {
    id: 'bc-mh-thane-palghar-2014',
    stateCode: 'MH',
    state: 'Maharashtra',
    changeType: 'district_split',
    previousDistrict: 'Thane',
    successorDistricts: ['Thane', 'Palghar'],
    redirectTargetDistrict: 'Palghar',
    effectiveDate: '2014-08-01',
    publicationDate: '2014-06-13',
    lastVerifiedDate: '2026-12-10',
    aliases: ['palghar', 'thane west', 'thane (undivided)', 'vasai-virar', 'dahanu'],
    summary:
      'Palghar district was carved out of undivided Thane district effective 1 August 2014. Historical pre-2014 Thane records covering Palghar taluks now fall under Palghar DLSA; verify exact taluk jurisdiction with MSLSA before visiting.',
    sourceUrl: 'https://legalservices.maharashtra.gov.in/',
    sourceLabel: 'Maharashtra State Legal Services Authority (MSLSA)',
  },
  {
    id: 'bc-ka-bengaluru-alias',
    stateCode: 'KA',
    state: 'Karnataka',
    changeType: 'name_standardisation',
    previousDistrict: 'Bangalore',
    successorDistricts: ['Bengaluru Urban', 'Bengaluru Rural'],
    redirectTargetDistrict: 'Bengaluru Urban',
    effectiveDate: '2014-11-01',
    publicationDate: '2014-10-31',
    lastVerifiedDate: '2026-12-08',
    aliases: ['bangalore', 'bangalore urban', 'bengaluru'],
    summary:
      'Official district name standardised from "Bangalore" to "Bengaluru Urban" / "Bengaluru Rural". Confirm whether your court complex falls under Bengaluru Urban DLSA or Bengaluru Rural DLSA.',
    sourceUrl: 'https://kslsa.kar.nic.in/',
    sourceLabel: 'Karnataka State Legal Services Authority (KSLSA)',
  },
]);

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// FACILITY RECORDS — district legal aid offices, panel lawyer referral points, feedback routes
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

/**
 * Core facility record representing a district legal aid panel office,
 * lawyer referral procedure, or feedback route.
 *
 * Key fields:
 * - id: stable unique identifier (prefixed with facility ID pattern)
 * - listingType: OFFICIAL_PANEL_LISTING or PRIVATE_ADVERTISING
 * - verificationTier: tier of source verification
 * - authorityLevel: NALSA / SLSA / DLSA / HCLSC / Mediation Centre / TLSC
 * - name: official name of the authority/office
 * - state, stateCode, district: jurisdiction
 * - jurisdictionLabel: plain-language jurisdiction description
 * - serviceCategories: what legal services are offered (panel_lawyer, mediation, etc.)
 * - contact: published contact info (helpline, officePhone, email, address) — personal data NEVER published
 * - officeHours: published office hours; undefined = verify before visiting
 * - languageSupport: published languages; undefined = confirm with authority
 * - accessibilitySupport: published accessibility features; undefined = confirm on site
 * - sourceUrl: primary government/statutory source URL
 * - applicationUrl: official application portal (e.g., LSAMS)
 * - complaintUrl: official complaint/escalation channel
 * - linkHealth: last-checked URL health status
 * - publicationDate: when this record snapshot was published
 * - effectiveDate: when this record becomes/effective from
 * - effectiveTo: when this record expires (null = ongoing)
 * - lastVerifiedDate: when the source was last verified/checked
 * - rosterVersions: version history of panel lawyer allocations (anonymized category counts only)
 * - referralProcedure: plain-language description of how to request a panel lawyer
 * - feedbackRoute: how applicants can submit feedback/complaints about the panel lawyer service
 * - privateNotes: author‑scoped notes (never persisted to public view; moderated separately)
 * - status: ACTIVE / STALE / EXPIRED / SUPERSEDED / MISSING
 * - conflictNotes: transparent notes about conflicting or missing information
 * - supersedes: ID of this record supersedes a previous version (for amendment tracking)
 * - supersededBy: ID of the record this replaces (for amendment tracking)
 */

export const FACILITY_RECORDS = Object.freeze([
  // --- Maharastra Pune DLSA (illustrative official panel listing) ---
  {
    id: 'fac-mh-pune-dlsa',
    listingType: LISTING_TYPES.OFFICIAL_PANEL_LISTING,
    verificationTier: VERIFICATION_TIERS.SNAPSHOT_REQUIRES_LIVE_CHECK,
    authorityLevel: 'DLSA',
    name: 'District Legal Services Authority (DLSA), Pune',
    state: 'Maharashtra',
    stateCode: 'MH',
    district: 'Pune',
    jurisdictionLabel: 'Pune District (District Court Complex, Maharashtra)',
    serviceCategories: [
      'panel_lawyer',
      'ladc',
      'mediation',
      'lok_adalat',
      'permanent_lok_adalat',
      'victim_support',
      'plv_outreach',
    ],
    contact: {
      helpline: '15100 (NALSA Toll-Free)',
      officePhone: null, // Never published — verify on official portal
      email: null, // Never published — verify on official portal
      address: 'Not published in this snapshot — verify exact District Court wing/room on pune.dcourts.gov.in',
    },
    officeHours: {
      published: false,
      summary: 'Not published in verified snapshot — verify working hours and Lok Adalat Saturday schedule on pune.dcourts.gov.in.',
      weekdays: null,
      weekends: null,
    },
    languageSupport: {
      published: true,
      languages: ['Marathi', 'English', 'Hindi'],
      sourceNote: 'Standard court/SLSA working languages; confirm interpreter availability before visit.',
    },
    accessibilitySupport: {
      published: true,
      features: ['wheelchair_ramp', 'ground_floor_desk', 'sign_language_on_request'],
      sourceNote: 'Confirm current ramp/lift access and interpreter scheduling with the DLSA front office.',
    },
    sourceUrl: 'https://pune.dcourts.gov.in/',
    applicationUrl: 'https://nalsa.gov.in/lsams/',
    complaintUrl: 'https://legalservices.maharashtra.gov.in/',
    linkHealth: {
      status: LINK_HEALTH_STATUS.HEALTHY,
      checkedDate: '2026-12-18',
      httpStatus: 200,
      note: 'Verified repo reference URL to Pune District Court portal.',
    },
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-01',
    effectiveTo: null,
    lastVerifiedDate: '2026-12-18',
    rosterVersions: [
      {
        version: 'v1.0',
        status: 'superseded',
        publishedDate: '2024-01-15',
        effectiveDate: '2024-02-01',
        effectiveTo: '2026-03-31',
        lastVerifiedDate: '2025-11-10',
        sourceUrl: 'https://legalservices.maharashtra.gov.in/',
        changeSummary:
          'Initial anonymized roster structure recorded for revision tracking (no personal advocate data stored).',
        note:
          'Superseded by revised 2026 panel cycle; verify current individual advocate assignments at the DLSA front office.',
        seatCounts: {
          civil: 12,
          criminal_ladc: 6,
          family: 6,
          lok_adalat: 4,
          mediation: 8,
          victim_support: 2,
          juvenile_child_rights: 3,
        },
        isSeatCountPublished: false,
      },
      {
        version: 'v2.0',
        status: 'active',
        publishedDate: '2026-04-01',
        effectiveDate: '2026-04-01',
        effectiveTo: '2027-03-31',
        lastVerifiedDate: '2026-12-18',
        sourceUrl: 'https://pune.dcourts.gov.in/',
        changeSummary:
          'Revised panel appointment snapshot: expanded LADC and mediation categories; replaced v1.0 cycle.',
        note:
          'Illustrative anonymized category counts only (personal advocate names intentionally omitted). Verify live roster at pune.dcourts.gov.in.',
        seatCounts: {
          civil: 14,
          criminal_ladc: 9,
          family: 6,
          lok_adalat: 4,
          mediation: 11,
          victim_support: 4,
          juvenile_child_rights: 3,
        },
        isSeatCountPublished: false,
      },
    ],
    referralProcedure:
      'Eligible applicants may visit the DLSA front office during working hours or call the NALSA helpline 15100 to request panel lawyer representation. The front office verifies eligibility (Section 12, Legal Services Authorities Act, 1987) and assigns an available panel lawyer from the current roster. Assignment is based on workload and expertise match — no guaranteed slot is promised. Walk-in requests are accepted; prior appointment is recommended.',
    feedbackRoute:
      'Applicants may submit written feedback or a complaint about panel lawyer service to the DLSA Member Secretary. Complaints are logged reference-numbered and escalated to the SLSA or NALSA helpline 15100. Free legal aid carries zero advocate fee from eligible applicants. Feedback is recorded privately; only moderated summaries (redacted of personal identifiers) may appear in future directory updates.',
    privateNotes: null, // Author‑scoped; never rendered in public view
    status: 'current',
    conflictNotes: null,
    supersedes: null,
    supersededBy: null,
  },

  // --- Maharashtra Palghar DLSA (post-2014 Thane split) ---
  {
    id: 'fac-mh-palghar-dlsa',
    listingType: LISTING_TYPES.OFFICIAL_PANEL_LISTING,
    verificationTier: VERIFICATION_TIERS.SNAPSHOT_REQUIRES_LIVE_CHECK,
    authorityLevel: 'DLSA',
    name: 'District Legal Services Authority (DLSA), Palghar (Post-2014 Thane Split)',
    state: 'Maharashtra',
    stateCode: 'MH',
    district: 'Palghar',
    jurisdictionLabel:
      'Palghar District (carved out of undivided Thane district, effective 2014-08-01)',
    serviceCategories: ['front_office', 'panel_lawyer', 'mediation', 'lok_adalat', 'plv_outreach'],
    contact: {
      helpline: '15100 (NALSA Toll-Free)',
      officePhone: null,
      email: null,
      address: 'Not published in this snapshot — confirm exact Taluk/District office via legalservices.maharashtra.gov.in',
    },
    officeHours: {
      published: false,
      summary: 'Not published in this snapshot — verify timings with MSLSA or helpline 15100.',
      weekdays: null,
      weekends: null,
    },
    languageSupport: {
      published: false,
      languages: [],
      sourceNote: 'Official published language support list not confirmed in this snapshot.',
    },
    accessibilitySupport: {
      published: false,
      features: [],
      sourceNote: 'Official building accessibility list not published in this snapshot.',
    },
    sourceUrl: 'https://legalservices.maharashtra.gov.in/',
    applicationUrl: 'https://nalsa.gov.in/lsams/',
    complaintUrl: 'https://legalservices.maharashtra.gov.in/',
    linkHealth: {
      status: LINK_HEALTH_STATUS.HEALTHY,
      checkedDate: '2026-12-12',
      httpStatus: 200,
      note: 'Verified repo reference URL to MSLSA portal.',
    },
    publicationDate: '2025-02-10',
    effectiveDate: '2025-02-10',
    effectiveTo: null,
    lastVerifiedDate: '2026-07-01',
    rosterVersions: [
      {
        version: 'v1.0',
        status: 'active',
        publishedDate: '2024-06-01',
        effectiveDate: '2024-06-01',
        effectiveTo: '2026-05-31',
        lastVerifiedDate: '2025-05-15',
        sourceUrl: 'https://legalservices.maharashtra.gov.in/',
        changeSummary:
          'Older roster cycle past effectiveTo — flagged for maintainer review against latest MSLSA circular.',
        note:
          'Outdated/stale snapshot fixture: verify whether a revised panel list has been notified.',
        seatCounts: {
          civil: 6,
          criminal_ladc: 0,
          family: 3,
          lok_adalat: 2,
          mediation: 4,
          victim_support: 1,
        },
        isSeatCountPublished: false,
      },
    ],
    referralProcedure:
      'Eligible applicants may visit the DLSA front office or call the NALSA helpline 15100 to request panel lawyer representation. The front office verifies eligibility and assigns an available panel lawyer from the current roster. Walk-in requests are accepted; prior appointment is recommended. District boundary alias resolution applies: pre‑2014 Thane records for Palghar taluks now fall under Palghar DLSA.',
    feedbackRoute:
      'Applicants may submit written feedback or a complaint about panel lawyer service to the DLSA Member Secretary. Complaints are logged reference-numbered and escalated to the SLSA or NALSA helpline 15100. Feedback is recorded privately; only moderated summaries (redacted of personal identifiers) may appear in future directory updates.',
    privateNotes: null,
    status: 'current',
    conflictNotes: null,
    supersedes: null,
    supersededBy: null,
  },

  // --- Uttar Pradesh Lucknow DLSA ---
  {
    id: 'fac-up-lucknow-dlsa',
    listingType: LISTING_TYPES.OFFICIAL_PANEL_LISTING,
    verificationTier: VERIFICATION_TIERS.SNAPSHOT_REQUIRES_LIVE_CHECK,
    authorityLevel: 'DLSA',
    name: 'District Legal Services Authority (DLSA), Lucknow',
    state: 'Uttar Pradesh',
    stateCode: 'UP',
    district: 'Lucknow',
    jurisdictionLabel: 'Lucknow District (Uttar Pradesh — UPSLSA)',
    serviceCategories: ['front_office', 'panel_lawyer', 'ladc', 'mediation', 'lok_adalat', 'custody_aid'],
    contact: {
      helpline: '15100 (NALSA Toll-Free)',
      officePhone: null,
      email: null,
      address: 'Not published in this snapshot — verify location on lucknow.dcourts.gov.in',
    },
    officeHours: {
      published: false,
      summary: 'Not published in this snapshot — confirm office timings on lucknow.dcourts.gov.in.',
      weekdays: null,
      weekends: null,
    },
    languageSupport: {
      published: true,
      languages: ['Hindi', 'English'],
      sourceNote: 'Verify regional/sign-language support prior to appointment.',
    },
    accessibilitySupport: {
      published: true,
      features: ['wheelchair_ramp', 'separate_waiting_area'],
      sourceNote: 'Confirm current physical accessibility accommodations at front desk.',
    },
    sourceUrl: 'https://lucknow.dcourts.gov.in/',
    applicationUrl: 'https://nalsa.gov.in/lsams/',
    complaintUrl: 'https://upslsa.up.nic.in/',
    linkHealth: {
      status: LINK_HEALTH_STATUS.BROKEN,
      checkedDate: '2026-12-22',
      httpStatus: 404,
      note:
        'Legacy panel-list deep link flagged broken (HTTP 404); fallback to upslsa.up.nic.in or helpline 15100.',
    },
    publicationDate: '2025-05-14',
    effectiveDate: '2025-05-14',
    effectiveTo: null,
    lastVerifiedDate: '2026-08-01',
    rosterVersions: [
      {
        version: 'v1.0',
        status: 'active',
        publishedDate: '2025-05-14',
        effectiveDate: '2025-05-14',
        effectiveTo: '2026-11-30',
        lastVerifiedDate: '2026-04-10',
        sourceUrl: 'https://upslsa.up.nic.in/',
        changeSummary:
          'Panel roster expired 2026-11-30 and deep link returned HTTP 404; awaiting updated UPSLSA circular.',
        note:
          'Do not rely on expired panel cycles; confirm active counsel assignment with DLSA Front Office / 15100.',
        seatCounts: {
          civil: 10,
          criminal_ladc: 5,
          family: 4,
          lok_adalat: 3,
          mediation: 6,
          victim_support: 2,
        },
        isSeatCountPublished: false,
      },
    ],
    referralProcedure:
      'Eligible applicants may visit the DLSA front office or call the NALSA helpline 15100 to request panel lawyer representation. The front office verifies eligibility (Section 12, Legal Services Authorities Act, 1987) and assigns an available panel lawyer from the current roster. Assignment is based on workload and expertise — no guaranteed slot is promised. If the deep link is broken, fallback to the UPSLSA portal or call 15100.',
    feedbackRoute:
      'Applicants may submit written feedback or a complaint about panel lawyer service to the DLSA Member Secretary. Complaints are logged reference-numbered and escalated to the UPSLSA or NALSA helpline 15100. Feedback is recorded privately; only moderated summaries (redacted of personal identifiers) may appear in future directory updates.',
    privateNotes: null,
    status: 'current',
    conflictNotes: null,
    supersedes: null,
    supersededBy: null,
  },

  // --- Karnataka Bengaluru Urban DLSA ---
  {
    id: 'fac-ka-bengaluru-dlsa',
    listingType: LISTING_TYPES.OFFICIAL_PANEL_LISTING,
    verificationTier: VERIFICATION_TIERS.SNAPSHOT_REQUIRES_LIVE_CHECK,
    authorityLevel: 'DLSA',
    name: 'District Legal Services Authority (DLSA), Bengaluru Urban',
    state: 'Karnataka',
    stateCode: 'KA',
    district: 'Bengaluru Urban',
    jurisdictionLabel: 'Bengaluru Urban District (Karnataka — KSLSA)',
    serviceCategories: ['front_office', 'panel_lawyer', 'mediation', 'lok_adalat', 'permanent_lok_adalat', 'victim_support'],
    contact: {
      helpline: '15100 (NALSA Toll-Free)',
      officePhone: null,
      email: null,
      address: 'Not published in this snapshot — verify address via kslsa.kar.nic.in',
    },
    officeHours: {
      published: false,
      summary: 'Not published in this snapshot — verify office hours on kslsa.kar.nic.in.',
      weekdays: null,
      weekends: null,
    },
    languageSupport: {
      published: true,
      languages: ['Kannada', 'English', 'Hindi'],
      sourceNote: 'Confirm interpreter support with the mediation centre coordinator.',
    },
    accessibilitySupport: {
      published: true,
      features: ['wheelchair_ramp', 'video_conference_desk', 'multilingual_desk'],
      sourceNote: 'Hybrid/video mediation subject to coordinator approval.',
    },
    sourceUrl: 'https://kslsa.kar.nic.in/',
    applicationUrl: 'https://nalsa.gov.in/lsams/',
    complaintUrl: 'https://kslsa.kar.nic.in/',
    linkHealth: {
      status: LINK_HEALTH_STATUS.HEALTHY,
      checkedDate: '2026-12-19',
      httpStatus: 200,
      note: 'Verified repo reference URL to KSLSA portal.',
    },
    publicationDate: '2026-06-01',
    effectiveDate: '2026-06-01',
    effectiveTo: null,
    lastVerifiedDate: '2026-12-19',
    rosterVersions: [
      {
        version: 'v1.0',
        status: 'superseded',
        publishedDate: '2025-01-10',
        effectiveDate: '2025-02-01',
        effectiveTo: '2026-05-31',
        lastVerifiedDate: '2026-01-10',
        sourceUrl: 'https://kslsa.kar.nic.in/',
        changeSummary:
          '2025–2026 panel cycle prior to mid‑2026 revision.',
        note:
          'Superseded by v1.1 revision.',
        seatCounts: {
          civil: 11,
          criminal_ladc: 4,
          family: 5,
          lok_adalat: 4,
          mediation: 9,
          victim_support: 2,
        },
        isSeatCountPublished: false,
      },
      {
        version: 'v1.1',
        status: 'active',
        publishedDate: '2026-06-01',
        effectiveDate: '2026-06-01',
        effectiveTo: '2027-05-31',
        lastVerifiedDate: '2026-12-19',
        sourceUrl: 'https://kslsa.kar.nic.in/',
        changeSummary:
          'Revised roster snapshot: updated mediation and victim-support seat allocations.',
        note:
          'Anonymized illustrative categories; verify active advocate names directly via KSLSA.',
        seatCounts: {
          civil: 11,
          criminal_ladc: 6,
          family: 5,
          lok_adalat: 4,
          mediation: 12,
          victim_support: 4,
        },
        isSeatCountPublished: false,
      },
    ],
    referralProcedure:
      'Eligible applicants may visit the DLSA front office or call the NALSA helpline 15100 to request panel lawyer representation. The front office verifies eligibility and assigns an available panel lawyer from the current roster. Assignment is based on workload and expertise — no guaranteed slot is promised. Hybrid/video mediation may be available subject to coordinator approval.',
    feedbackRoute:
      'Applicants may submit written feedback or a complaint about panel lawyer service to the DLSA Member Secretary. Complaints are logged reference-numbered and escalated to the KSLSA or NALSA helpline 15100. Feedback is recorded privately; only moderated summaries (redacted of personal identifiers) may appear in future directory updates.',
    privateNotes: null,
    status: 'current',
    conflictNotes: null,
    supersedes: null,
    supersededBy: null,
  },

  // --- Tamil Nadu Chennai DLSA ---
  {
    id: 'fac-tn-chennai-dlsa',
    listingType: LISTING_TYPES.OFFICIAL_PANEL_LISTING,
    verificationTier: VERIFICATION_TIERS.SNAPSHOT_REQUIRES_LIVE_CHECK,
    authorityLevel: 'DLSA',
    name: 'District Legal Services Authority (DLSA), Chennai',
    state: 'Tamil Nadu',
    stateCode: 'TN',
    district: 'Chennai',
    jurisdictionLabel: 'Chennai District (Tamil Nadu — TNSLSA)',
    serviceCategories: ['front_office', 'panel_lawyer', 'mediation', 'lok_adalat', 'custody_aid'],
    contact: {
      helpline: '15100 (NALSA Toll-Free)',
      officePhone: null,
      email: null,
      address: 'Not published in this snapshot — verify address via tnlegalservices.tn.gov.in',
    },
    officeHours: {
      published: false,
      summary: 'Not published in this snapshot — confirm timings on tnlegalservices.tn.gov.in.',
      weekdays: null,
      weekends: null,
    },
    languageSupport: {
      published: true,
      languages: ['Tamil', 'English'],
      sourceNote: 'Confirm additional language interpretation before attending.',
    },
    accessibilitySupport: {
      published: true,
      features: ['wheelchair_ramp', 'ground_floor_desk', 'large_print_or_braille'],
      sourceNote: 'Confirm current availability with TNSLSA front office.',
    },
    sourceUrl: 'https://www.tnlegalservices.tn.gov.in/',
    applicationUrl: 'https://nalsa.gov.in/lsams/',
    complaintUrl: 'https://www.tnlegalservices.tn.gov.in/',
    linkHealth: {
      status: LINK_HEALTH_STATUS.REDIRECTED,
      checkedDate: '2026-12-16',
      httpStatus: 301,
      note:
        'Portal URL redirects internally; verify final destination domain remains .tn.gov.in.',
    },
    publicationDate: '2026-03-01',
    effectiveDate: '2026-03-01',
    effectiveTo: null,
    lastVerifiedDate: '2026-12-16',
    rosterVersions: [
      {
        version: 'v1.0',
        status: 'active',
        publishedDate: '2026-03-01',
        effectiveDate: '2026-03-01',
        effectiveTo: '2027-02-28',
        lastVerifiedDate: '2026-12-16',
        sourceUrl: 'https://www.tnlegalservices.tn.gov.in/',
        changeSummary:
          'Active roster metadata snapshot; confirm specific panel advocate names with TNSLSA.',
        note:
          'No personal contact details included in public directory.',
        seatCounts: {
          civil: 9,
          criminal_ladc: 5,
          family: 4,
          lok_adalat: 3,
          mediation: 7,
          victim_support: 2,
        },
        isSeatCountPublished: false,
      },
    ],
    referralProcedure:
      'Eligible applicants may visit the DLSA front office or call the NALSA helpline 15100 to request panel lawyer representation. The front office verifies eligibility and assigns an available panel lawyer from the current roster. Assignment is based on workload and expertise — no guaranteed slot is promised. Verify timings on the official portal before attending.',
    feedbackRoute:
      'Applicants may submit written feedback or a complaint about panel lawyer service to the DLSA Member Secretary. Complaints are logged reference-numbered and escalated to the TNSLSA or NALSA helpline 15100. Feedback is recorded privately; only moderated summaries (redacted of personal identifiers) may appear in future directory updates.',
    privateNotes: null,
    status: 'current',
    conflictNotes: null,
    supersedes: null,
    supersededBy: null,
  },

  // --- Delhi High Court Mediation Centre (Samadhan) ---
  {
    id: 'fac-dl-new-delhi-mediation',
    listingType: LISTING_TYPES.OFFICIAL_PANEL_LISTING,
    verificationTier: VERIFICATION_TIERS.VERIFIED_PORTAL_REFERENCE,
    authorityLevel: 'HCLSC / Mediation Centre',
    name: 'Samadhan — Delhi High Court Mediation & Conciliation Centre',
    state: 'Delhi',
    stateCode: 'DL',
    district: 'New Delhi',
    jurisdictionLabel: 'NCT of Delhi (High Court Annexed Mediation Centre)',
    serviceCategories: ['mediation', 'front_office'],
    contact: {
      helpline: '1516 / 15100 (Delhi / National Legal Aid Helplines)',
      officePhone: null,
      email: null,
      address: 'Not published in this snapshot — verify room/gate details via delhihighcourt.nic.in',
    },
    officeHours: {
      published: false,
      summary: 'Appointment or court referral required; confirm session hours on delhihighcourt.nic.in.',
      weekdays: null,
      weekends: null,
    },
    languageSupport: {
      published: true,
      languages: ['English', 'Hindi'],
      sourceNote: 'Confirm interpreter options with Samadhan Secretariat.',
    },
    accessibilitySupport: {
      published: true,
      features: ['wheelchair_ramp', 'ground_floor_desk', 'separate_waiting_area', 'video_conference_desk'],
      sourceNote: 'Hybrid/video sessions permitted subject to mediator approval.',
    },
    sourceUrl: 'https://delhihighcourt.nic.in/',
    applicationUrl: 'https://nalsa.gov.in/lsams/',
    complaintUrl: 'https://delhihighcourt.nic.in/',
    linkHealth: {
      status: LINK_HEALTH_STATUS.HEALTHY,
      checkedDate: '2026-12-17',
      httpStatus: 200,
      note: 'Verified repo reference URL to Delhi High Court official portal.',
    },
    publicationDate: '2025-01-20',
    effectiveDate: '2025-01-20',
    effectiveTo: null,
    lastVerifiedDate: '2026-12-17',
    rosterVersions: [
      {
        version: 'v1.0',
        status: 'active',
        publishedDate: '2026-01-10',
        effectiveDate: '2026-01-15',
        effectiveTo: '2027-01-14',
        lastVerifiedDate: '2026-12-17',
        sourceUrl: 'https://delhihighcourt.nic.in/',
        changeSummary:
          'Court-annexed mediation panel reference; mediator appointments managed solely by Samadhan Secretariat.',
        note:
          'Exact panel headcount not published in this snapshot.',
        seatCounts: {
          civil: 0,
          criminal_ladc: 0,
          family: 0,
          lok_adalat: 0,
          mediation: 0,
          victim_support: 0,
        },
        isSeatCountPublished: false,
      },
    ],
    referralProcedure:
      'Mediation referrals are initiated through the Samadhan Secretariat or via court referral. Applicants may contact the Secretariat to schedule a session. Participation is voluntary, confidential (with safety/crime exceptions), and non‑binding unless all parties sign a written Mediated Settlement Agreement. No appointment is guaranteed without a court referral or Secretariat confirmation.',
    feedbackRoute:
      'Participants may submit confidential feedback about the mediation process to the Samadhan Secretariat. Feedback is recorded privately and may inform future mediator training. Safety emergencies should be reported to 112 / 181 immediately. No personal case details are posted publicly.',
    privateNotes: null,
    status: 'current',
    conflictNotes: null,
    supersedes: null,
    supersededBy: null,
  },

  // --- West Bengal Kolkata SLSA ---
  {
    id: 'fac-wb-kolkata-slsa',
    listingType: LISTING_TYPES.OFFICIAL_PANEL_LISTING,
    verificationTier: VERIFICATION_TIERS.SNAPSHOT_REQUIRES_LIVE_CHECK,
    authorityLevel: 'SLSA',
    name: 'West Bengal State Legal Services Authority (WBSLSA) — State Hub',
    state: 'West Bengal',
    stateCode: 'WB',
    district: 'Kolkata',
    jurisdictionLabel: 'West Bengal (State apex office coordinating District DLSAs)',
    serviceCategories: ['front_office', 'panel_lawyer', 'mediation', 'lok_adalat', 'victim_support'],
    contact: {
      helpline: '15100 (NALSA Toll-Free)',
      officePhone: null,
      email: null,
      address: 'Not published in this snapshot — confirm street address via wbslsa.bangla.gov.in',
    },
    officeHours: {
      published: false,
      summary: 'Not published in this snapshot — verify timings on wbslsa.bangla.gov.in.',
      weekdays: null,
      weekends: null,
    },
    languageSupport: {
      published: true,
      languages: ['Bengali', 'English', 'Hindi'],
      sourceNote: 'Confirm dialect/interpreter availability prior to visit.',
    },
    accessibilitySupport: {
      published: false,
      features: [],
      sourceNote: 'Physical accessibility details not published in this snapshot.',
    },
    sourceUrl: 'https://wbslsa.bangla.gov.in/',
    applicationUrl: 'https://nalsa.gov.in/lsams/',
    complaintUrl: 'https://wbslsa.bangla.gov.in/',
    linkHealth: {
      status: LINK_HEALTH_STATUS.TIMEOUT,
      checkedDate: '2026-12-21',
      httpStatus: null,
      note:
        'Temporary timeout reported during last check; retry portal or use NALSA 15100.',
    },
    publicationDate: '2026-02-01',
    effectiveDate: '2026-02-01',
    effectiveTo: null,
    lastVerifiedDate: '2026-10-15',
    rosterVersions: [
      {
        version: 'v1.0',
        status: 'active',
        publishedDate: '2026-02-01',
        effectiveDate: '2026-02-01',
        effectiveTo: '2027-01-31',
        lastVerifiedDate: '2026-10-15',
        sourceUrl: 'https://wbslsa.bangla.gov.in/',
        changeSummary:
          'State hub reference record; confirm district-specific panel roster at respective DLSA.',
        note:
          'Exact panel headcount not published in this snapshot.',
        seatCounts: {
          civil: 0,
          criminal_ladc: 0,
          family: 0,
          lok_adalat: 0,
          mediation: 0,
          victim_support: 0,
        },
        isSeatCountPublished: false,
      },
    ],
    referralProcedure:
      'Eligible applicants may contact the WBSLSA state hub via the NALSA helpline 15100 or visit the state office to request panel lawyer referral to a district DLSA. The state hub coordinates district-level panel assignments. Walk-in requests are accepted; prior appointment is recommended.',
    feedbackRoute:
      'Applicants may submit written feedback or a complaint about panel lawyer service to the WBSLSA state hub. Complaints are logged and escalated to the SLSA or NALSA helpline 15100. Feedback is recorded privately; only moderated summaries (redacted of personal identifiers) may appear in future directory updates.',
    privateNotes: null,
    status: 'current',
    conflictNotes: null,
    supersedes: null,
    supersededBy: null,
  },
]);

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// Quarantined examples representing paid/commercial advertising.
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

/**
 * These are NEVER rendered inside official panel lawyer listings.
 * Structural guardrail: official directory results strictly exclude these.
 */
export const EXCLUDED_PRIVATE_AD_EXAMPLES = Object.freeze([
  {
    id: 'ad-quarantined-01',
    listingType: LISTING_TYPES.PRIVATE_ADVERTISING,
    verificationTier: VERIFICATION_TIERS.EXCLUDED_PRIVATE_AD,
    title: 'Example Excluded Item: Sponsored Private Advocate Listing',
    stateCode: 'MH',
    district: 'Pune',
    reasonExcluded:
      'Paid legal advertising and commercial lead-generation listings are NOT official DLSA panel appointments and are excluded from official panel rosters.',
  },
  {
    id: 'ad-quarantined-02',
    listingType: LISTING_TYPES.PRIVATE_ADVERTISING,
    verificationTier: VERIFICATION_TIERS.EXCLUDED_PRIVATE_AD,
    title: 'Example Excluded Item: Third-Party "Guaranteed Case Win" Banner',
    stateCode: 'IN',
    district: 'All India',
    reasonExcluded:
      'Legal outcomes can never be guaranteed; commercial ads are blocked from official government-service listings.',
  },
]);

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// MEDIATION CAMPS — published camp dates & venue changes (similar pattern to dlsaDirectory)
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export const CAMP_STATUS = Object.freeze({
  SCHEDULED: 'scheduled',
  VENUE_CHANGED: 'venue_changed',
  RESCHEDULED: 'rescheduled',
  POSTPONED: 'postponed',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
});

export const MEDIATION_CAMPS = Object.freeze([
  {
    id: 'camp-mh-pune-lokadalat-01',
    facilityId: 'fac-mh-pune-dlsa',
    stateCode: 'MH',
    state: 'Maharashtra',
    district: 'Pune',
    title: 'Quarterly National Lok Adalat & Pre-Litigation Mediation Camp (Snapshot Fixture)',
    programmeType: 'Lok Adalat / Pre-Litigation Mediation',
    status: CAMP_STATUS.VENUE_CHANGED,
    noticeVersion: 'v1.2',
    originalDate: '2026-12-13',
    scheduledDate: '2026-12-13',
    originalVenue: 'District Court Annex Hall A (Fixture — confirm official notice)',
    currentVenue: 'ADR Centre Building, Ground Floor Hall (Fixture — confirm on pune.dcourts.gov.in)',
    amendmentReason:
      'Venue shifted to ground-floor hall for wheelchair accessibility and overflow seating. Always verify live venue notice before travelling.',
    publicationDate: '2026-11-15',
    effectiveDate: '2026-12-02',
    lastVerifiedDate: '2026-12-18',
    sourceUrl: 'https://pune.dcourts.gov.in/',
    isSnapshotFixture: true,
  },
  {
    id: 'camp-up-lucknow-01',
    facilityId: 'fac-up-lucknow-dlsa',
    stateCode: 'UP',
    state: 'Uttar Pradesh',
    district: 'Lucknow',
    title: 'District Pre-Litigation Mediation Camp (Verification Pending)',
    programmeType: 'Lok Adalat / Mediation',
    status: CAMP_STATUS.POSTPONED,
    noticeVersion: 'v1.0',
    originalDate: '2026-11-29',
    scheduledDate: null,
    originalVenue: 'Not published — linked deep notice returned HTTP 404',
    currentVenue: 'Not published — verify replacement schedule via UPSLSA / 15100',
    amendmentReason:
      'Original notice link broken (HTTP 404); new date not yet officially published.',
    publicationDate: '2026-10-20',
    effectiveDate: '2026-11-20',
    lastVerifiedDate: '2026-08-01',
    sourceUrl: 'https://upslsa.up.nic.in/',
    isSnapshotFixture: true,
  },
]);

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// ELIGIBILITY RULES — Section 12, Legal Services Authorities Act, 1987 and related rules
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export const ELIGIBILITY_RULES = Object.freeze([
  {
    id: 'elig-lsa-12-exempt',
    section: 'Section 12(a)–(g), Legal Services Authorities Act, 1987',
    title: 'Income-Exempt Statutory Categories',
    plainSummary:
      'Members of SC/ST, women, children, persons with disabilities, industrial workmen, persons in custody/protective homes, and victims of trafficking, begar, mass disaster, ethnic violence, flood, or drought qualify without an income ceiling test.',
    meansTestRequired: false,
    jurisdiction: 'All India',
    sourceUrl: 'https://www.indiacode.nic.in/',
    sourceLabel: 'India Code — Legal Services Authorities Act, 1987',
    publicationDate: '1987-10-11',
    effectiveDate: '1995-11-09',
    lastVerifiedDate: '2026-12-10',
  },
  {
    id: 'elig-lsa-12-h-income',
    section: 'Section 12(h), Legal Services Authorities Act, 1987',
    title: 'General Citizens Within State / UT Annual Income Ceiling',
    plainSummary:
      'Income limits differ by State/UT and court level (District/High Court vs Supreme Court). This directory does NOT hardcode unverified income ceilings—always verify the current gazette notification from your State Legal Services Authority (SLSA) or call 15100.',
    meansTestRequired: true,
    jurisdiction: 'State / UT Specific',
    sourceUrl: 'https://nalsa.gov.in/',
    sourceLabel: 'NALSA — Eligibility Framework & State Authority Directory',
    publicationDate: '2024-04-01',
    effectiveDate: '2024-04-01',
    lastVerifiedDate: '2026-12-10',
  },
  {
    id: 'elig-mediation-act-2023',
    section: 'Mediation Act, 2023 (Voluntary Participation & Confidentiality)',
    title: 'Voluntary, Confidential & Non-Binding Until Signed',
    plainSummary:
      'Participation in mediation is voluntary, discussions are confidential (with safety/crime exceptions), and nothing becomes binding unless all parties sign a written Mediated Settlement Agreement. Mediation is not suitable where immediate physical danger or coercion exists.',
    meansTestRequired: false,
    jurisdiction: 'All India',
    sourceUrl: 'https://www.indiacode.nic.in/',
    sourceLabel: 'India Code — Mediation Act, 2023',
    publicationDate: '2023-09-15',
    effectiveDate: '2023-09-15',
    lastVerifiedDate: '2026-12-10',
  },
]);

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// OFFICIAL CHANNELS — application, complaint, and urgent safety channels
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export const OFFICIAL_CHANNELS = Object.freeze([
  {
    id: 'ch-nalsa-portal',
    kind: 'application',
    label: 'NALSA Official Portal & Legal Aid Information',
    detail: 'National apex body under the Legal Services Authorities Act, 1987.',
    contact: 'Helpline 15100 (24x7 Toll-Free)',
    url: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'ch-nalsa-lsams',
    kind: 'application',
    label: 'NALSA Legal Services Management System (LSAMS) Online Application',
    detail: 'Official online portal for submitting free legal aid applications where enabled.',
    contact: 'Online Portal',
    url: 'https://nalsa.gov.in/lsams/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'ch-grievance-panel',
    kind: 'complaint',
    label: 'Panel Lawyer / Service Delay Complaint Path',
    detail:
      'Report unresponsive panel counsel, unauthorised fee demands, or delays in writing to the DLSA Member Secretary / Chairperson, escalating to SLSA or NALSA helpline 15100. Free legal aid carries zero advocate fee from eligible applicants.',
    contact: 'DLSA Member Secretary / Helpline 15100',
    url: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'ch-emergency-112',
    kind: 'urgent_safety',
    label: 'National Emergency Response (112)',
    detail: 'Use immediately for physical danger, violence, or urgent police/medical assistance before routine mediation.',
    contact: '112 (24x7 Emergency)',
    url: 'https://112.gov.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'ch-women-helpline',
    kind: 'urgent_safety',
    label: 'Mission Shakti / Women Helpline (181)',
    detail: 'Support for women facing violence or requiring shelter and urgent protection routing.',
    contact: '181 (24x7 Toll-Free)',
    url: 'https://missionshakti.wcd.gov.in/',
    lastVerifiedDate: '2026-12-20',
  },
]);

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// ENQUIRY CHECKLIST ITEMS — preparation sheet items (privacy-first by design)
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export const ENQUIRY_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-jurisdiction',
    category: 'all',
    label: 'Confirm the correct district & court level (TLSC, DLSA, HCLSC, or SCLSC)',
    why: 'Check for recent district boundary splits before visiting an older district office.',
  },
  {
    id: 'chk-eligibility-cat',
    category: 'all',
    label: 'Identify which Section 12 category applies (income-exempt or state income limit)',
    why: 'No income certificate is needed for Section 12(a)–(g) exempt categories; verify proof needed for 12(h).',
  },
  {
    id: 'chk-no-sensitive-upload',
    category: 'all',
    label: 'Bring photocopies in person only — do NOT upload IDs or originals to public websites',
    why: 'Never hand over original documents unless formally required by the authority against a written receipt.',
  },
  {
    id: 'chk-short-summary',
    category: 'all',
    label: 'Note a brief 3-bullet timeline of key dates on paper for your appointment',
    why: 'Helps the Front Office duty counsel route you faster without sharing private facts online.',
  },
  {
    id: 'chk-accessibility',
    category: 'all',
    label: 'Confirm language, wheelchair, sign-language, or hybrid-video accommodations ahead of visit',
    why: 'Published accessibility notes vary by complex; call 15100 or the front office beforehand.',
  },
  {
    id: 'chk-limitation-deadline',
    category: 'court_representation',
    label: 'Check whether an urgent court hearing, bail, or filing limitation date is approaching',
    why: 'Tell the Front Office immediately so urgent duty-counsel review is prioritised.',
  },
  {
    id: 'chk-diary-number',
    category: 'court_representation',
    label: 'Ask for a written application diary / reference number when submitting at the Front Office',
    why: 'Needed for status follow-up or filing a delay complaint with the Member Secretary.',
  },
  {
    id: 'chk-mediation-safety',
    category: 'mediation',
    label: 'Confirm mediation is safe and voluntary (no physical threat or coercion)',
    why: 'Safety emergencies go to 112 / 181 / Duty Counsel, not routine mediation.',
  },
  {
    id: 'chk-other-party-address',
    category: 'mediation',
    label: 'Note the other party’s postal address for official invitation notice (keep off public forms)',
    why: 'Mediation centres send voluntary notices directly rather than relying on informal texts.',
  },
  {
    id: 'chk-venue-recheck',
    category: 'mediation',
    label: 'Re-verify the latest camp date and venue notice on the morning of the camp',
    why: 'Lok Adalat and mediation camps may shift rooms or reschedule for accessibility/logistics.',
  },
]);

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// PLAIN LANGUAGE GLOSSARY — common legal aid terms explained in plain language
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'DLSA (District Legal Services Authority)',
    plain:
      'The district-level statutory office (usually inside the District Court complex) that provides free legal advice, panel lawyers, Lok Adalat, and mediation referrals for eligible citizens.',
  },
  {
    term: 'SLSA (State Legal Services Authority)',
    plain:
      'The state-level authority that supervises all DLSAs in a state/UT, publishes state income-limit rules, and handles escalations.',
  },
  {
    term: 'NALSA (National Legal Services Authority)',
    plain:
      'The national apex body setting nationwide free legal aid policies and operating the 24x7 toll-free helpline 15100 and LSAMS portal.',
  },
  {
    term: 'TLSC (Taluk Legal Services Committee)',
    plain:
      'Local legal aid office attached to sub-divisional or taluk courts for matters closer to home.',
  },
  {
    term: 'Panel Lawyer (Panel Advocate)',
    plain:
      'An advocate empanelled by DLSA/SLSA to represent eligible citizens at no advocate fee from the applicant. Distinct from private commercial legal ads.',
  },
  {
    term: 'LADC (Legal Aid Defense Counsel)',
    plain:
      'Dedicated full-time legal aid counsel system operating in districts specifically for criminal defense and bail matters of eligible accused persons.',
  },
  {
    term: 'PLV (Para-Legal Volunteer)',
    plain:
      'Trained community volunteers who help citizens understand eligibility, locate the right authority, and prepare enquiries — they are not judges or practising advocates.',
  },
  {
    term: 'Mediation',
    plain:
      'A voluntary, confidential discussion led by a neutral mediator to help parties explore a mutually agreed settlement. Non-binding unless a written agreement is signed.',
  },
  {
    term: 'Lok Adalat',
    plain:
      'An informal settlement forum organised by Legal Services Authorities to resolve pending or pre-litigation disputes amicably without court fees.',
  },
  {
    term: 'Section 12 Eligibility',
    plain:
      'The list of people entitled to free legal services under the Legal Services Authorities Act, 1987 — either automatically by statutory category (12(a)–(g)) or by annual income ceiling (12(h)).',
  },
  {
    term: 'Pre-Litigation Enquiry',
    plain:
      'Seeking free advice or mediation before filing a formal case in court to understand options and settlement paths.',
  },
  {
    term: 'Roster Version / Effective Date',
    plain:
      'Official panel lawyer lists are issued for fixed cycles (e.g., 1–2 years). Always check the effective period and last-verified date so you do not rely on an outdated list.',
  },
  {
    term: 'Referral Procedure',
    plain:
      'The documented steps an authority follows to assign a panel lawyer to an eligible applicant. This directory explains the process without promising or guaranteeing an appointment slot.',
  },
  {
    term: 'Feedback Route',
    plain:
      'The authorised channel through which applicants may submit feedback or complaints about panel lawyer service. Submissions are recorded privately; only moderated summaries may appear in future directory updates.',
  },
]);

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// PRIVACY NOTICES — featured prominently in the UI
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export const NON_FABRICATION_NOTICE =
  'Official Directory Guardrail: Civic Help Setu never invents government rules, office hours, local phone numbers, lawyer availability, legal outcomes, or official status. Fields marked "Not published" must be verified directly with the linked authority portal or NALSA toll-free helpline 15100.';

export const PRIVACY_NOTICE =
  'Privacy-First Enquiry Tool: Do NOT enter case documents, FIR numbers, Aadhaar, PAN, phone numbers, email addresses, bank/IFSC details, passwords, OTPs, or sensitive legal facts. This tool has no file uploads and does not transmit your entries anywhere.';

// Private ad separation policy
export const PRIVATE_AD_SEPARATION_POLICY =
  'Strict Separation Policy: Official Legal Services Authority panel lawyers (appointed under the Legal Services Authorities Act, 1987) are NEVER mixed with private legal service advertising, paid directories, or commercial lead-generation listings.';

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// SERVICE CATEGORY LABELS — for UI display
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export const SERVICE_CATEGORY_LABELS = Object.freeze({
  panel_lawyer: 'Panel Advocate Representation',
  ladc: 'Legal Aid Defense Counsel (LADC)',
  mediation: 'Mediation & Conciliation',
  lok_adalat: 'Lok Adalat / Pre-Litigation',
  permanent_lok_adalat: 'Permanent Lok Adalat (Public Utilities)',
  front_office: 'Front Office Legal Advice',
  victim_support: 'Victim Compensation Assistance',
  custody_aid: 'Custody & Jail Legal Aid Clinic',
  plv_outreach: 'Para-Legal Volunteer (PLV) Desk',
});

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// ACCESSIBILITY LABELS — for UI display
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export const ACCESSIBILITY_LABELS = Object.freeze({
  wheelchair_ramp: 'Wheelchair-accessible ramp / entry',
  ground_floor_desk: 'Ground-floor front office / help desk',
  sign_language_on_request: 'Sign-language interpreter (on request)',
  large_print_or_braille: 'Large-print / Braille assistance',
  video_conference_desk: 'Video-conferencing / hybrid mediation',
  separate_waiting_area: 'Separate waiting / caucus room',
  multilingual_desk: 'Multilingual front-office support',
});