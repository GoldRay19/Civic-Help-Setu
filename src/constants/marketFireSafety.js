/**
 * Versioned constants, enumerations, freshness policies, and privacy/non-certification
 * boundaries for the Local Market Fire Safety Inspection and Corrective Action
 * Transparency Tracker (#4335).
 *
 * Shared symmetrically between browser components and the Vercel serverless API
 * handler (Node ESM compatible).
 */

export const MARKET_FIRE_SCHEMA_VERSION = '1.0.0';
export const MARKET_FIRE_DRAFT_SCHEMA_VERSION = 1;
export const MARKET_FIRE_API_BASE = '/api/market-fire-safety';
export const MARKET_FIRE_STORAGE_KEY = 'chs_market_fire_safety_v1';

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
]);

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  central: 'Central government / MHA Fire Services, BIS (NBC Part 4) & CEA',
  state: 'State / UT Fire & Emergency Services & Chief Electrical Inspectorate (CEIG)',
  district: 'District Fire Officer, DDMA & District Electrical Inspector',
  municipal: 'Municipal Corporation / ULB Market & Trade Licence Dept / APMC Mandi',
  institutional: 'Market Traders Association, Complex Management & Local DISCOM Desk',
});

export const WORKFLOW_STAGES = Object.freeze([
  'disclosure_lookup',
  'hazard_observation',
  'fire_inspection',
  'electrical_audit',
  'corrective_action_followup',
]);

export const WORKFLOW_STAGE_LABELS = Object.freeze({
  disclosure_lookup: 'Stage 1: Inspection & NOC Disclosure Lookup',
  hazard_observation: 'Stage 2: Hazard Observation & Urgent Triage',
  fire_inspection: 'Stage 3: Fire Exit, Extinguisher & Suppression Inspection',
  electrical_audit: 'Stage 4: Unsafe Wiring & Electrical Load Audit',
  corrective_action_followup: 'Stage 5: Corrective Action, Notice & Re-Inspection Follow-Up',
});

export const HAZARD_CATEGORIES = Object.freeze([
  'not_selected',
  'blocked_exits',
  'unsafe_wiring',
  'extinguisher_access',
  'corrective_followup',
  'hydrant_or_alarm',
  'mixed_occupancy',
]);

export const HAZARD_CATEGORY_LABELS = Object.freeze({
  not_selected: 'Select the primary market fire-safety concern',
  blocked_exits: 'Blocked, locked, or encroached exits, stairs, or market corridors',
  unsafe_wiring: 'Unsafe market wiring, exposed joints, sparking meters, or overloaded feeders',
  extinguisher_access: 'Missing, obstructed, unpressurised, or overdue fire extinguishers',
  corrective_followup: 'Overdue corrective action, pending re-inspection, or contested notice',
  hydrant_or_alarm: 'Inaccessible market hydrant, dry riser, hose reel, or alarm panel',
  mixed_occupancy: 'Mixed-use stalls, LPG/flammable storage near exits, or conflicting records',
});

export const RECORD_TIERS = Object.freeze([
  'statutory_requirement',
  'official_guidance',
  'inspection_disclosure',
  'community_observation',
]);

export const RECORD_TIER_LABELS = Object.freeze({
  statutory_requirement: 'Statutory Requirement (Act / NBC / CEA Regulation)',
  official_guidance: 'Official Guidance / Portal Procedure',
  inspection_disclosure: 'Public Inspection / NOC Disclosure Record',
  community_observation: 'Community Observation (Unverified — Not Official)',
});

export const RECORD_CATEGORIES = Object.freeze([
  'fire_safety_statute',
  'electrical_safety_statute',
  'fire_inspection_disclosure',
  'municipal_market_clearance',
  'grievance_submission_channel',
  'corrective_action_notice',
  'district_emergency_coordination',
  'market_custodian_boundary',
]);

export const RECORD_CATEGORY_LABELS = Object.freeze({
  fire_safety_statute: 'Statutory Fire Act & NBC Part 4 (Mercantile) Norms',
  electrical_safety_statute: 'Electrical Safety & Market Wiring Standards',
  fire_inspection_disclosure: 'State Fire Service Inspection & NOC Register',
  municipal_market_clearance: 'Municipal Market Corridor & Trade Licence Rules',
  grievance_submission_channel: 'Official Fire / Municipal / Electricity Grievance Portal',
  corrective_action_notice: 'Rectification, Show-Cause & Sealing Notice Guidance',
  district_emergency_coordination: 'District Fire Officer & DDMA Coordination',
  market_custodian_boundary: 'Market Association / DISCOM Custodian Boundary',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'unverified',
  'unavailable',
  'retired',
]);

export const VERIFICATION_STATUS_LABELS = Object.freeze({
  verified: 'Verified official public source',
  partial: 'Partial disclosure — verify market-specific scope with authority',
  conflicting: 'Conflicting records across authorities — confirm directly',
  unverified: 'Unverified — pending maintainer review',
  unavailable: 'Local market register unavailable centrally',
  retired: 'Retired / superseded record',
});

export const FRESHNESS_TIERS = Object.freeze([
  'inspection_disclosure',
  'grievance_channel',
  'corrective_order',
  'municipal_market_circular',
  'statutory_framework',
]);

export const FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  inspection_disclosure: 30,
  grievance_channel: 30,
  corrective_order: 60,
  municipal_market_circular: 90,
  statutory_framework: 180,
});

export const FRESHNESS_TIER_LABELS = Object.freeze({
  inspection_disclosure: 'Active inspection disclosure (30-day review window)',
  grievance_channel: 'Official grievance / reporting channel (30-day review window)',
  corrective_order: 'Corrective / rectification notice guidance (60-day review window)',
  municipal_market_circular: 'Municipal market & trade-licence circulars (90-day review window)',
  statutory_framework: 'Statutory NBC / Fire Act / CEA baseline (180-day review window)',
});

export const MARKET_TYPES = Object.freeze([
  'not_selected',
  'municipal_enclosed_market',
  'wholesale_mandi_yard',
  'weekly_or_street_bazaar',
  'commercial_arcade_mixed_use',
  'cooperative_market_complex',
]);

export const MARKET_TYPE_LABELS = Object.freeze({
  not_selected: 'Select market structure / occupancy type',
  municipal_enclosed_market: 'Municipal Enclosed Market / Shopping Complex (Group F)',
  wholesale_mandi_yard: 'Wholesale Mandi / APMC Agricultural Market Yard',
  weekly_or_street_bazaar: 'Open / Weekly Bazaar or Street-Vending Zone',
  commercial_arcade_mixed_use: 'Mixed-Use Commercial Arcade / Shops below Residences',
  cooperative_market_complex: 'Co-operative Market Society / Private Shopping Plaza',
});

export const EXIT_CONDITION_OPTIONS = Object.freeze([
  'Not checked',
  'Clear and unlocked during market hours',
  'Partially obstructed by stalls, cartons, or parked vehicles',
  'Locked, bolted, or blocked with shutters/grills',
  'Exit signage missing or unlit',
]);

export const WIRING_CONDITION_OPTIONS = Object.freeze([
  'Not checked',
  'Enclosed conduits with accessible distribution board',
  'Loose / hanging overhead cables or open junction boxes',
  'Sparking, scorch marks, or overloaded extension clusters',
  'Illegal hooking / unmetered temporary tap observed',
]);

export const EXTINGUISHER_ACCESS_OPTIONS = Object.freeze([
  'Not checked',
  'Visible, mounted, unobstructed, pressure gauge in green',
  'Present but blocked by stock or locked inside stall',
  'Gauge in red/empty or service tag missing/expired',
  'No extinguishers or hose reels visible in market corridor',
]);

export const CORRECTIVE_FOLLOWUP_STATUSES = Object.freeze([
  'observed_unverified',
  'reported_externally',
  'inspection_scheduled',
  'notice_issued',
  'corrective_action_in_progress',
  'reinspection_pending',
  'rectification_recorded',
  'disputed_or_stayed',
]);

export const CORRECTIVE_FOLLOWUP_LABELS = Object.freeze({
  observed_unverified: 'Observed Locally (Unverified Community Observation)',
  reported_externally: 'Reported on Official Portal (Awaiting Inspection)',
  inspection_scheduled: 'Site Inspection Scheduled / Logged',
  notice_issued: 'Official Shortcoming / Rectification Notice Cited',
  corrective_action_in_progress: 'Corrective Work In Progress',
  reinspection_pending: 'Verification Re-Inspection Pending',
  rectification_recorded: 'Rectification Recorded by Authority (Date-Scoped)',
  disputed_or_stayed: 'Notice Disputed / Stayed / Under Appeal',
});

export const REVIEW_ACTIONS = Object.freeze([
  'approve',
  'correct',
  'flag_stale',
  'flag_conflicting',
  'mark_unavailable',
  'retire',
  'reopen',
]);

export const REVIEW_ACTION_LABELS = Object.freeze({
  approve: 'Approve / confirm verified official source',
  correct: 'Correct URL, requirement text, or verification date',
  flag_stale: 'Flag as stale / unverified pending check',
  flag_conflicting: 'Flag conflicting disclosures across authorities',
  mark_unavailable: 'Mark local register unavailable centrally',
  retire: 'Retire / supersede source record',
  reopen: 'Reopen record for re-verification',
});

export const SUBMISSION_KINDS = Object.freeze([
  'source_correction',
  'hazard_disclosure_dispute',
  'classification_appeal',
]);

export const SUBMISSION_KIND_LABELS = Object.freeze({
  source_correction: 'Official source link, date, or rule correction',
  hazard_disclosure_dispute: 'Dispute / factual update on a market disclosure entry',
  classification_appeal: 'Appeal authority mapping, hazard severity, or record tier',
});

export const CORRECTION_REASONS = Object.freeze([
  'broken_official_link',
  'outdated_inspection_rule',
  'conflicting_portal_status',
  'wrong_authority_mapping',
  'severity_or_tier_appeal',
  'missing_or_stale_disclosure',
  'wrong_market_identity',
]);

export const CORRECTION_REASON_LABELS = Object.freeze({
  broken_official_link: 'Official portal or circular link is broken / moved',
  outdated_inspection_rule: 'Published inspection rule or renewal cycle changed',
  conflicting_portal_status: 'Municipal and Fire portals display conflicting records',
  wrong_authority_mapping: 'Competent authority tier or jurisdiction mapping is incorrect',
  severity_or_tier_appeal: 'Appeal hazard classification or statutory vs guidance label',
  missing_or_stale_disclosure: 'Source is stale or local market register has been published',
  wrong_market_identity: 'Same-name market confused with another ward/district',
});

export const APPEAL_TARGETS = Object.freeze([
  'authority_mapping',
  'hazard_severity',
  'record_tier_separation',
  'corrective_status',
  'market_identity',
]);

export const APPEAL_TARGET_LABELS = Object.freeze({
  authority_mapping: 'Competent authority / jurisdiction tier mapping',
  hazard_severity: 'Hazard urgency or corrective-action stage classification',
  record_tier_separation: 'Statutory vs official guidance vs community observation tier',
  corrective_status: 'Corrective-action follow-up status interpretation',
  market_identity: 'Market name / ward identity disambiguation',
});

export const CORRECTION_RESOLUTIONS = Object.freeze([
  'resolved',
  'dismissed',
  'escalated',
]);

export const CORRECTION_RESOLUTION_LABELS = Object.freeze({
  resolved: 'Resolved — incorporated into reviewed source record',
  dismissed: 'Dismissed — no verifiable official change or out of scope',
  escalated: 'Escalated — requires multi-authority verification',
});

export const SORT_OPTIONS = Object.freeze([
  'relevance',
  'authority_tier',
  'newest_verified',
  'title_az',
]);

export const SORT_OPTION_LABELS = Object.freeze({
  relevance: 'Match relevance & verification status',
  authority_tier: 'Authority tier (Central -> Market Custodian)',
  newest_verified: 'Most recently verified first',
  title_az: 'Title (A -> Z)',
});

export const EVIDENCE_POLICY = Object.freeze({
  maxFiles: 6,
  maxFileBytes: 5 * 1024 * 1024,
  maxImageDimensionPx: 8192,
  allowedExtensions: Object.freeze(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
  allowedMimeTypes: Object.freeze([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]),
});

export const FOLLOWUP_LIMITS = Object.freeze({
  maxTimelineEntries: 25,
  maxNotesLength: 1000,
  maxMarketLabelLength: 120,
});

export const PRIVACY_AND_BOUNDARY_NOTICES = Object.freeze({
  emergencyCallout:
    'Active smoke, fire, sparking electrical mains, LPG leak, or locked exits during occupied market hours? Call 112 (National Emergency) or 101 (Fire & Rescue) and evacuate immediately. Never rely on a portal lookup during an emergency.',
  nonCertification:
    'Civic Help Setu never declares a market physically safe, unsafe, compliant, or non-compliant, does not calculate electrical or hydraulic loads, and does not submit official complaints or Fire NOC applications on your behalf.',
  unverifiedLabel:
    'User-entered hazard observations are strictly labeled UNVERIFIED COMMUNITY OBSERVATION until inspected by the competent authority or reviewed by an authorized process.',
  zeroPii:
    'Privacy guard active: do NOT enter personal names, shopkeeper identities, Aadhaar, PAN, phone numbers, emails, OTPs, or payment details. Public aggregates exclude all personal identifiers.',
  externalPortalWarning:
    'External navigation notice: official reporting links open external government portals and leave Civic Help Setu. Review and confirm your redacted summary before downloading or copying it.',
  translationNotice:
    'Unofficial interface translation notice: interface navigation labels may be translated, while exact statutory provisions and official authority wording are preserved in their published source language.',
});

export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-exit-clearance',
    category: 'blocked_exits',
    label: 'Inspect market exits, staircases, and main aisle clearance',
    detail:
      'Note whether exits remain unlocked during trading hours, minimum passage width is unobstructed by stock/carts, and illuminated exit signage is visible.',
  },
  {
    id: 'chk-electrical-wiring',
    category: 'unsafe_wiring',
    label: 'Check overhead market wiring, meter boards, and isolation switches',
    detail:
      'Record loose bundled cables, open junction boxes, overheating transformers/sub-meters, or improvised extension cords crossing wet or high-traffic walkways.',
  },
  {
    id: 'chk-extinguisher-access',
    category: 'extinguisher_access',
    label: 'Verify fire extinguisher visibility, pressure gauge, and unobstructed access',
    detail:
      'Confirm ABC/CO2 extinguishers and hose reels are reachable without moving locked shutters or stacked inventory, and note visible inspection/refill tag dates.',
  },
  {
    id: 'chk-hydrant-water',
    category: 'hydrant_or_alarm',
    label: 'Check courtyard hydrant/hose cabinet access and fire-tender entry',
    detail:
      'Note parked vehicles, fixed bollards, or unauthorized overhangs blocking perimeter fire-tender lanes or courtyard hydrant valves.',
  },
  {
    id: 'chk-disclosures-verified',
    category: 'corrective_followup',
    label: 'Cross-check published Fire NOC / FSC, Electrical Audit, and ULB Trade Licence records',
    detail:
      'Compare dates and issuing authorities separately; mark missing or conflicting disclosures rather than assuming compliance.',
  },
  {
    id: 'chk-corrective-log',
    category: 'corrective_followup',
    label: 'Track corrective-action notice timeline and re-inspection status',
    detail:
      'Log notice reference numbers (no personal names), observed rectification milestones, and whether a follow-up re-inspection date is recorded.',
  },
]);

export const MARKET_FIRE_GLOSSARY = Object.freeze([
  {
    term: 'Group F (Mercantile) — NBC 2016 Part 4',
    plainMeaning:
      'National Building Code category covering shops, stores, markets, and commercial shopping complexes where goods are displayed or sold.',
  },
  {
    term: 'Fire NOC / Fire Safety Certificate (FSC)',
    plainMeaning:
      'Clearance or periodic renewal issued by the State/Municipal Fire Service confirming installed fire-protection systems met requirements on the inspection date.',
  },
  {
    term: 'CEIG / State Electrical Inspectorate',
    plainMeaning:
      'State statutory engineering authority inspecting high-voltage/commercial market electrical installations, earthing, and distribution panels.',
  },
  {
    term: 'Rectification / Shortcoming Notice',
    plainMeaning:
      'Written direction from a Fire Officer or ULB requiring specific defects (blocked exits, defective pumps, unsafe wiring) to be fixed within a deadline.',
  },
  {
    term: 'Unverified Community Observation',
    plainMeaning:
      'A citizen or trader note describing visible conditions at a market on a given date; it is not an official government finding or safety verdict.',
  },
]);
