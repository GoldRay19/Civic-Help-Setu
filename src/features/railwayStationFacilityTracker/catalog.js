/**
 * @file catalog.js
 * @description Representative railway passenger facility complaint references,
 * division-routing examples, jurisdiction boundary notes, guided journey steps,
 * and required-vs-optional evidence checklist (#6105).
 *
 * IMPORTANT: Civic Help Setu never fabricates live facility statuses, fees,
 * statutory deadlines, approvals, or personal contact numbers. All division-level
 * and boundary entries below are clearly labelled illustrative examples or
 * general guidance; always verify current rules on official portals.
 */

import { SCHEMA_VERSION } from './schemas.js';

export const REFERENCE_CLOCK = '2026-12-27T08:00:00Z';

export const INITIAL_RECORDS = Object.freeze([
  // 1. NATIONAL — Verified official portal reference (Lifts / Multi-facility)
  {
    id: 'nat-railmadad-lifts',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'official_record',
    facilityCategory: 'lifts',
    jurisdictionLevel: 'national',
    jurisdictionScope: 'All Indian Railways Stations (National)',
    zoneCode: null,
    divisionCode: null,
    escalationTier: 'national_portal',
    title: 'RailMadad Station Lift & Escalator Complaint Channel',
    plainSummary:
      'Official national entry point for filing complaints about non-working station lifts, escalators, or FOB ramps across Indian Railways. Always keep the generated complaint reference privately for follow-up.',
    issuingAuthority: 'Ministry of Railways — Indian Railways (RailMadad)',
    officialTermKeys: ['railmadad', 'fob'],
    routingSteps: [
      'Confirm whether the station is operated by Indian Railways or a separate metro/suburban authority.',
      'Note the platform number, FOB side, and visible lift/escalator label without entering restricted areas.',
      'Submit through the official RailMadad portal and store the acknowledgement reference safely.',
    ],
    boundaryNote:
      'Covers Indian Railways station premises only. Metro rail stations follow their own operator grievance portals.',
    verificationStatus: 'verified',
    isIllustrativeSample: false,
    supersededBy: null,
    conflictsWith: [],
    provenance: {
      sourceName: 'RailMadad — Official Passenger Grievance Portal',
      sourceUrl: 'https://railmadad.indianrailways.gov.in/',
      publishedAt: '2025-04-01',
      effectiveAt: '2025-04-01',
      lastVerifiedAt: '2026-12-15T10:00:00Z',
      documentVersion: '2.1.0',
      retrievalStatus: 'available',
      checksumRef: 'ref-railmadad-portal-v2.1',
    },
    amendmentHistory: [
      {
        version: '2.0.0',
        effectiveDate: '2024-06-01',
        summary: 'Station-amenity complaint category structure catalogued.',
      },
      {
        version: '2.1.0',
        effectiveDate: '2025-04-01',
        summary: 'Re-verified portal HTTPS endpoint and scope separation from metro rail operators.',
      },
    ],
    reviewerNotes: [],
  },

  // 2. NATIONAL — Verified CPGRAMS escalation (Passenger Assistance)
  {
    id: 'nat-cpgrams-escalation',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'official_record',
    facilityCategory: 'passenger_assistance',
    jurisdictionLevel: 'national',
    jurisdictionScope: 'Central Government Ministries including Ministry of Railways (National)',
    zoneCode: null,
    divisionCode: null,
    escalationTier: 'national_portal',
    title: 'CPGRAMS Escalation Route for Unresolved Station Grievances',
    plainSummary:
      'When a station or divisional railway complaint remains unresolved after using RailMadad, residents can reference CPGRAMS (PGPortal) for national public grievance escalation. Outcomes and timelines are decided solely by the concerned authority.',
    issuingAuthority: 'DARPG — Government of India (CPGRAMS / PGPortal)',
    officialTermKeys: ['cpgrams', 'railmadad', 'drm'],
    routingSteps: [
      'Check that you first tried the official station or RailMadad channel and saved your factual timeline.',
      'Select the Ministry of Railways category on PGPortal and attach only redacted, relevant evidence.',
      'Do not enter OTPs, bank credentials, or full identity numbers inside the grievance description.',
    ],
    boundaryNote:
      'Applies only to unresolved central ministry grievances. State police (GRP) or municipal road/drain matters belong with state or municipal portals.',
    verificationStatus: 'verified',
    isIllustrativeSample: false,
    supersededBy: null,
    conflictsWith: [],
    provenance: {
      sourceName: 'CPGRAMS — Public Grievance Portal',
      sourceUrl: 'https://pgportal.gov.in/',
      publishedAt: '2025-08-15',
      effectiveAt: '2025-08-15',
      lastVerifiedAt: '2026-12-10T09:30:00Z',
      documentVersion: '1.3.0',
      retrievalStatus: 'available',
      checksumRef: 'ref-cpgrams-v1.3',
    },
    amendmentHistory: [
      {
        version: '1.3.0',
        effectiveDate: '2025-08-15',
        summary: 'Confirmed national escalation link and data-minimization reminder.',
      },
    ],
    reviewerNotes: [],
  },

  // 3. AGENCY-SPECIFIC — Verified divisional routing (Drinking Water)
  {
    id: 'ag-cr-water-division',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'official_record',
    facilityCategory: 'drinking_water',
    jurisdictionLevel: 'agency',
    jurisdictionScope: 'Central Railway Zone — Divisional Escalation Pattern (Illustrative)',
    zoneCode: 'CR',
    divisionCode: 'CR-DIV-EXAMPLE',
    escalationTier: 'division',
    title: 'Divisional Routing Reference: Platform Drinking Water & Booths',
    plainSummary:
      'Illustrative agency-specific routing showing how drinking-water tap outages, dry water booths, or hygiene complaints on platforms move from the Station Manager to the Divisional Commercial / Engineering desk (Sr. DCM / DRM office). Verify the exact division contact on the official zonal site before filing.',
    issuingAuthority: 'Central Railway — Divisional Passenger Amenities Office (Illustrative Reference)',
    officialTermKeys: ['zone_division', 'sr_dcm', 'drm'],
    routingSteps: [
      'Record the platform number, approximate booth/tap location, and time observed.',
      'Check if the issue is a platform tap (railway agency) or an outside approach-road pipeline (municipal body).',
      'Raise via RailMadad first; if unresolved, reference the Station Manager and Sr. DCM / DRM divisional desk published on indianrailways.gov.in.',
    ],
    boundaryNote:
      'Agency-specific pattern for a single railway division; NOT a national rule for municipal water mains outside station boundaries.',
    verificationStatus: 'verified',
    isIllustrativeSample: true,
    supersededBy: null,
    conflictsWith: [],
    provenance: {
      sourceName: 'Indian Railways Official Directory (Zone & Division Portal)',
      sourceUrl: 'https://indianrailways.gov.in/',
      publishedAt: '2026-10-01',
      effectiveAt: '2026-10-01',
      lastVerifiedAt: '2026-12-01T12:00:00Z',
      documentVersion: '1.1.0',
      retrievalStatus: 'available',
      checksumRef: 'ref-cr-water-v1.1',
    },
    amendmentHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-04-01',
        summary: 'Initial illustrative divisional routing entry created.',
      },
      {
        version: '1.1.0',
        effectiveDate: '2026-10-01',
        summary: 'Clarified separation between station platform taps and municipal water supply outside premises.',
      },
    ],
    reviewerNotes: [],
  },

  // 4. AGENCY-SPECIFIC — Stale record (Toilets & Sanitation)
  {
    id: 'ag-wr-toilets-stale',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'official_record',
    facilityCategory: 'toilets',
    jurisdictionLevel: 'agency',
    jurisdictionScope: 'Western Railway Zone — Divisional Toilet Maintenance Reference (Illustrative)',
    zoneCode: 'WR',
    divisionCode: 'WR-DIV-EXAMPLE',
    escalationTier: 'division',
    title: 'Station Paid / Free Toilet Maintenance & Cleanliness Escalation',
    plainSummary:
      'Covers blocked toilets, missing water, broken locks, or overcharging notices at station toilets. This entry is past the 90-day freshness window and is flagged for re-verification before relying on any divisional routing note.',
    issuingAuthority: 'Western Railway — Divisional Commercial / Station Sanitation Unit (Illustrative)',
    officialTermKeys: ['zone_division', 'sr_dcm', 'railmadad'],
    routingSteps: [
      'Document whether the toilet is free, pay-and-use, or Divyangjan-accessible (avoid photographing people).',
      'Compare any displayed tariff board against the official divisional circular before reporting a fee concern.',
      'Submit via RailMadad and note the station supervisor acknowledgement.',
    ],
    boundaryNote:
      'Applies only inside railway station boundaries. Public toilets outside the station plaza are normally maintained by the local municipal body.',
    verificationStatus: 'stale',
    isIllustrativeSample: true,
    supersededBy: null,
    conflictsWith: [],
    provenance: {
      sourceName: 'Indian Railways — Official Portal (Pending Divisional Re-verification)',
      sourceUrl: 'https://indianrailways.gov.in/',
      publishedAt: '2026-05-10',
      effectiveAt: '2026-05-10',
      lastVerifiedAt: '2026-06-01T08:00:00Z',
      documentVersion: '1.0.0',
      retrievalStatus: 'available',
      checksumRef: 'ref-wr-toilets-v1.0',
    },
    amendmentHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-05-10',
        summary: 'Initial reference added; awaiting refreshed divisional circular verification.',
      },
    ],
    reviewerNotes: [
      {
        id: 'rn-stale-1',
        createdAt: '2026-12-05T10:00:00Z',
        authorRole: 'reviewer',
        note: 'Flagged for re-verification: lastVerifiedAt exceeds 90-day freshness threshold.',
      },
    ],
  },

  // 5. AGENCY-SPECIFIC — Superseded record (Signage)
  {
    id: 'ag-nr-signage-v1',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'official_record',
    facilityCategory: 'signage',
    jurisdictionLevel: 'agency',
    jurisdictionScope: 'Northern Railway Zone — Station Signage Reference v1 (Superseded)',
    zoneCode: 'NR',
    divisionCode: 'NR-DIV-EXAMPLE',
    escalationTier: 'station',
    title: 'Station Platform & Exit Signage Escalation Checklist (v1 — Superseded)',
    plainSummary:
      'Older v1 signage reference retained strictly for amendment history traceability. Refer to the current v2 entry (ag-nr-signage-v2) for updated bilingual/tactile signage routing guidance.',
    issuingAuthority: 'Northern Railway — Station Signage & Passenger Information Unit (Illustrative)',
    officialTermKeys: ['zone_division', 'fob'],
    routingSteps: [
      'Retained for historical comparison only; see ag-nr-signage-v2.',
    ],
    boundaryNote: 'Superseded — do not use as current operational guidance.',
    verificationStatus: 'superseded',
    isIllustrativeSample: true,
    supersededBy: 'ag-nr-signage-v2',
    conflictsWith: [],
    provenance: {
      sourceName: 'Indian Railways — Archived Signage Reference',
      sourceUrl: 'https://indianrailways.gov.in/',
      publishedAt: '2025-01-15',
      effectiveAt: '2025-01-15',
      lastVerifiedAt: '2025-02-01T08:00:00Z',
      documentVersion: '1.0.0',
      retrievalStatus: 'archived',
      checksumRef: 'ref-nr-signage-v1.0',
    },
    amendmentHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2025-01-15',
        summary: 'Original station signage escalation reference.',
      },
      {
        version: '2.0.0',
        effectiveDate: '2026-11-01',
        summary: 'Superseded by ag-nr-signage-v2 adding tactile and multilingual signage notes.',
      },
    ],
    reviewerNotes: [],
  },

  // 6. AGENCY-SPECIFIC — Current record replacing v1 (Signage)
  {
    id: 'ag-nr-signage-v2',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'official_record',
    facilityCategory: 'signage',
    jurisdictionLevel: 'agency',
    jurisdictionScope: 'Northern Railway Zone — Station Signage Reference v2 (Illustrative)',
    zoneCode: 'NR',
    divisionCode: 'NR-DIV-EXAMPLE',
    escalationTier: 'station',
    title: 'Station Wayfinding, Tactile & Multilingual Signage Reference (v2)',
    plainSummary:
      'Updated illustrative routing for missing platform boards, unclear exit signs, broken indicator displays, or unreadable tactile/Braille signage inside railway stations. Starts at the Station Superintendent desk and escalates to the Division.',
    issuingAuthority: 'Northern Railway — Divisional Commercial & Signal/Telecom Unit (Illustrative)',
    officialTermKeys: ['zone_division', 'sr_dcm', 'divyangjan'],
    routingSteps: [
      'Identify the exact platform, FOB stair/lift landing, or concourse area with missing or misleading signage.',
      'Note whether the issue is a static sign board, electronic coach-position board, or tactile/Braille guide.',
      'Raise through Station Manager / RailMadad; escalate to the Division if unaddressed.',
    ],
    boundaryNote:
      'Station-internal signage only. Street direction boards outside the station belong to the municipal body or traffic authority.',
    verificationStatus: 'verified',
    isIllustrativeSample: true,
    supersededBy: null,
    conflictsWith: [],
    provenance: {
      sourceName: 'Indian Railways Official Portal — Passenger Amenities',
      sourceUrl: 'https://indianrailways.gov.in/',
      publishedAt: '2026-11-01',
      effectiveAt: '2026-11-01',
      lastVerifiedAt: '2026-12-18T11:00:00Z',
      documentVersion: '2.0.0',
      retrievalStatus: 'available',
      checksumRef: 'ref-nr-signage-v2.0',
    },
    amendmentHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2025-01-15',
        summary: 'Published under ag-nr-signage-v1.',
      },
      {
        version: '2.0.0',
        effectiveDate: '2026-11-01',
        summary: 'Added tactile/Braille and multilingual signage escalation notes; superseded v1.',
      },
    ],
    reviewerNotes: [],
  },

  // 7. STATE / UT — Conflicting source boundary (Passenger Assistance / Safety)
  {
    id: 'st-grp-rpf-conflict',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'official_record',
    facilityCategory: 'passenger_assistance',
    jurisdictionLevel: 'state',
    jurisdictionScope: 'State Government — Government Railway Police (GRP) Handoff (Illustrative)',
    zoneCode: null,
    divisionCode: null,
    escalationTier: 'external_agency',
    title: 'State GRP vs Central RPF Assistance & Safety Handoff Boundary',
    plainSummary:
      'Distinguishes State-controlled Government Railway Police (GRP) law-and-order jurisdiction from Central RPF railway-protection duties. Flagged as conflicting because two illustrative station notices describe different desk handoffs — confirm directly at the station assistance booth.',
    issuingAuthority: 'State Police — GRP Desk (Boundary Notice, Illustrative)',
    officialTermKeys: ['rpf_grp'],
    routingSteps: [
      'For urgent safety or crime incidents on platforms/trains, contact the official emergency/railway helpline shown at the station.',
      'For routine facility complaints (water, toilet, lift), use RailMadad rather than police channels.',
    ],
    boundaryNote:
      'State/UT policing jurisdiction — separate from Ministry of Railways commercial facility maintenance.',
    verificationStatus: 'conflicting',
    isIllustrativeSample: true,
    supersededBy: null,
    conflictsWith: ['ag-cr-water-division'],
    provenance: {
      sourceName: 'Indian Railways — Security & Passenger Help Reference',
      sourceUrl: 'https://indianrailways.gov.in/',
      publishedAt: '2026-09-20',
      effectiveAt: '2026-09-20',
      lastVerifiedAt: '2026-12-02T09:00:00Z',
      documentVersion: '1.0.1',
      retrievalStatus: 'available',
      checksumRef: 'ref-st-grp-conflict-v1.0.1',
    },
    amendmentHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-09-01',
        summary: 'Initial GRP/RPF boundary summary.',
      },
      {
        version: '1.0.1',
        effectiveDate: '2026-09-20',
        summary: 'Marked conflicting after differing desk-handoff phrasing was noted during review.',
      },
    ],
    reviewerNotes: [
      {
        id: 'rn-conflict-1',
        createdAt: '2026-12-08T14:20:00Z',
        authorRole: 'reviewer',
        note: 'Conflict flagged: verify latest State GRP station-desk circular against Zonal RPF advisory.',
      },
    ],
  },

  // 8. DISTRICT — Unavailable source record (Emergency Assistance / Crowd & Heat Relief)
  {
    id: 'dist-station-relief-unavail',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'official_record',
    facilityCategory: 'drinking_water',
    jurisdictionLevel: 'district',
    jurisdictionScope: 'District Administration — Joint Station Crowd & Summer Water Coordination (Illustrative)',
    zoneCode: null,
    divisionCode: null,
    escalationTier: 'external_agency',
    title: 'District Summer Water & Emergency Relief Coordination Notice',
    plainSummary:
      'Placeholder for district-level seasonal advisories coordinating temporary drinking-water kiosks outside busy railway junctions. Source document is currently marked unavailable and must not be relied upon as active status.',
    issuingAuthority: 'District Collector / Magistrate Office (Illustrative)',
    officialTermKeys: ['zone_division'],
    routingSteps: [
      'Confirm whether temporary water kiosks outside the station entrance are active on the district administration portal.',
      'For dry taps inside station platforms, continue using RailMadad / Station Manager.',
    ],
    boundaryNote:
      'District-level civic coordination applies outside railway operational tracks and platforms.',
    verificationStatus: 'unavailable',
    isIllustrativeSample: true,
    supersededBy: null,
    conflictsWith: [],
    provenance: {
      sourceName: 'District Portal — Archived Seasonal Notice (Unavailable)',
      sourceUrl: 'https://pgportal.gov.in/',
      publishedAt: '2026-04-15',
      effectiveAt: '2026-04-15',
      lastVerifiedAt: '2026-11-20T07:45:00Z',
      documentVersion: '1.0.0',
      retrievalStatus: 'unavailable',
      checksumRef: 'ref-dist-relief-v1.0',
    },
    amendmentHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-04-15',
        summary: 'Logged seasonal coordination placeholder; source link unavailable at last check.',
      },
    ],
    reviewerNotes: [],
  },

  // 9. MUNICIPAL — Incomplete metadata record (Approach Road / Outside Toilets & Signage)
  {
    id: 'mun-approach-boundary-incomplete',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'official_record',
    facilityCategory: 'toilets',
    jurisdictionLevel: 'municipal',
    jurisdictionScope: 'Municipal Corporation / Local Body — Station Approach Area (Illustrative)',
    zoneCode: null,
    divisionCode: null,
    escalationTier: 'external_agency',
    title: 'Station Approach Plaza Public Toilets, Drains & Wayfinding Handoff',
    plainSummary:
      'Helps residents distinguish outside station-approach public toilets, blocked drains, and street signage (normally municipal responsibility) from inside-platform railway facilities. Metadata is incomplete and awaits verified publication dates.',
    issuingAuthority: 'Local Municipal Corporation / Urban Local Body (Illustrative)',
    officialTermKeys: ['zone_division'],
    routingSteps: [
      'Check whether the faulty toilet, tap, or dark walkway is inside the railway boundary gate or on the public municipal road.',
      'Submit outside-premises issues to the relevant municipal grievance portal rather than RailMadad.',
    ],
    boundaryNote:
      'Municipal jurisdiction ends at the railway station boundary. Do not file inside-platform or coach complaints here.',
    verificationStatus: 'incomplete',
    isIllustrativeSample: true,
    supersededBy: null,
    conflictsWith: [],
    provenance: {
      sourceName: 'Municipal Civic Portal (Pending Local Body URL)',
      sourceUrl: 'https://pgportal.gov.in/',
      publishedAt: '',
      effectiveAt: '',
      lastVerifiedAt: '',
      documentVersion: '',
      retrievalStatus: 'available',
      checksumRef: null,
    },
    amendmentHistory: [],
    reviewerNotes: [],
  },

  // 10. GENERAL GUIDANCE — Non-binding citizen guidance (Lifts & Passenger Assistance)
  {
    id: 'guide-evidence-prep',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'general_guidance',
    facilityCategory: 'passenger_assistance',
    jurisdictionLevel: 'national',
    jurisdictionScope: 'General Citizen Guidance (Not an Official Rule)',
    zoneCode: null,
    divisionCode: null,
    escalationTier: 'station',
    title: 'Plain-Language Guide: Preparing Factual Facility Evidence Safely',
    plainSummary:
      'General best-practice guidance for noting lift outages, dry water taps, unclear signs, dirty toilets, or missed passenger assistance factually. This is NOT an official railway rule, circular, or service guarantee.',
    issuingAuthority: 'Civic Help Setu — Editorial Guidance (Non-Government)',
    officialTermKeys: ['railmadad', 'divyangjan', 'fob'],
    routingSteps: [
      'Write factual observations: facility type, station name, platform/FOB location, date, and approximate time.',
      'Avoid photographing passengers, staff faces, minors, or personal documents.',
      'Keep private identifiers (PNR, mobile number, ID cards) strictly for official submission forms.',
    ],
    boundaryNote:
      'Editorial guidance only — does not supersede any Ministry of Railways, State, District, or Municipal rule.',
    verificationStatus: 'unverified',
    isIllustrativeSample: false,
    supersededBy: null,
    conflictsWith: [],
    provenance: {
      sourceName: 'Civic Help Setu Editorial Checklist',
      sourceUrl: 'https://indianrailways.gov.in/',
      publishedAt: '2026-12-01',
      effectiveAt: '2026-12-01',
      lastVerifiedAt: '2026-12-20T09:00:00Z',
      documentVersion: '1.0.0',
      retrievalStatus: 'available',
      checksumRef: 'guide-evidence-prep-v1.0',
    },
    amendmentHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-12-01',
        summary: 'Initial plain-language evidence preparation guide published.',
      },
    ],
    reviewerNotes: [],
  },
]);

export const GUIDED_JOURNEY_STEPS = Object.freeze([
  {
    id: 'step-1',
    title: 'Confirm who manages the area',
    detail:
      'Inside platforms, FOBs, and station concourses are normally Indian Railways (or Metro Rail). Outside approach roads, public plazas, and street drains are usually Municipal or District.',
  },
  {
    id: 'step-2',
    title: 'Note factual location details (no sensitive data)',
    detail:
      'Record the station name, platform number, lift/booth label, and date/time observed. Do not record OTPs, passwords, bank numbers, full PNR, or medical diagnoses here.',
  },
  {
    id: 'step-3',
    title: 'Check official sources & freshness',
    detail:
      'Review the Facility Directory for verified official portals. Treat stale, conflicting, incomplete, or unavailable entries as needing confirmation before relying on them.',
  },
  {
    id: 'step-4',
    title: 'Submit through the official channel',
    detail:
      'File your actual complaint directly on RailMadad (or the Station Manager / relevant municipal portal). Civic Help Setu cannot submit on your behalf.',
  },
  {
    id: 'step-5',
    title: 'Track privately and escalate if unresolved',
    detail:
      'Log factual follow-up notes in your Evidence Chronology (strictly marked as user-entered notes, never official status). If unresolved, consult divisional (Sr. DCM / DRM) or CPGRAMS escalation references.',
  },
]);

export const EVIDENCE_CHECKLIST = Object.freeze([
  {
    id: 'ev-station',
    label: 'Station name and operator confirmed (Indian Railways vs Metro)',
    required: true,
    detail: 'Needed to route the complaint to the right authority.',
  },
  {
    id: 'ev-location',
    label: 'Exact platform, FOB side, entrance, or facility label',
    required: true,
    detail: 'Helps maintenance teams locate the specific lift, tap, sign, or toilet.',
  },
  {
    id: 'ev-datetime',
    label: 'Date and approximate time of observation',
    required: true,
    detail: 'Factual timestamp without inventing live outage durations.',
  },
  {
    id: 'ev-condition',
    label: 'Plain factual description of the problem',
    required: true,
    detail: 'State what you observed (e.g., “lift doors closed with out-of-service sign”) without accusatory claims.',
  },
  {
    id: 'ev-photo',
    label: 'Redacted photo of facility/signage (no faces or personal IDs)',
    required: false,
    detail: 'Optional. Avoid photographing bystanders, minors, staff faces, or private documents.',
  },
  {
    id: 'ev-ack',
    label: 'Masked note of official complaint acknowledgement (if already filed)',
    required: false,
    detail: 'Optional. Keep full reference numbers privately for official portals only.',
  },
]);

export const INITIAL_AUDIT_LOG = Object.freeze([
  {
    id: 'audit-init-1',
    timestamp: '2026-12-18T11:00:00Z',
    actorRole: 'reviewer',
    recordId: 'ag-nr-signage-v2',
    action: 'amendment_published',
    summary: 'Published v2.0.0 tactile/multilingual signage reference; marked ag-nr-signage-v1 superseded.',
  },
  {
    id: 'audit-init-2',
    timestamp: '2026-12-08T14:20:00Z',
    actorRole: 'reviewer',
    recordId: 'st-grp-rpf-conflict',
    action: 'status_flagged',
    summary: 'Flagged GRP vs RPF handoff boundary record as conflicting for review.',
  },
  {
    id: 'audit-init-3',
    timestamp: '2026-12-05T10:00:00Z',
    actorRole: 'reviewer',
    recordId: 'ag-wr-toilets-stale',
    action: 'status_flagged',
    summary: 'Flagged Western Railway toilet reference as stale (over 90 days since verification).',
  },
]);

export const JURISDICTION_BOUNDARY_MATRIX = Object.freeze([
  {
    level: 'national',
    authority: 'Ministry of Railways / Railway Board / DARPG',
    handles: 'All-India complaint portals (RailMadad, CPGRAMS), core passenger amenity standards.',
    doesNotHandle: 'Municipal approach roads, state policing FIRs, or local metro rail operations.',
  },
  {
    level: 'state',
    authority: 'State / UT Police (GRP) & State Transport Bodies',
    handles: 'Law-and-order, theft/safety incidents on railway premises via State GRP, state transit links.',
    doesNotHandle: 'Platform lifts, drinking water maintenance, or station commercial contracts.',
  },
  {
    level: 'district',
    authority: 'District Magistrate / Collectorate',
    handles: 'Seasonal crowd/heatwave relief kiosks, disaster coordination, inter-agency civic escalation.',
    doesNotHandle: 'Routine railway platform engineering or train scheduling.',
  },
  {
    level: 'municipal',
    authority: 'Municipal Corporation / Urban Local Body',
    handles: 'Outside station approach roads, drainage, street lights, plaza public toilets, street signage.',
    doesNotHandle: 'Facilities inside railway station gates, platforms, or trains.',
  },
  {
    level: 'agency',
    authority: 'Zonal Railways, Divisions (DRM / Sr. DCM) & Metro Agencies',
    handles: 'Day-to-day station lifts, water booths, platform toilets, station signage, Divyangjan assistance.',
    doesNotHandle: 'National policy changes or non-railway municipal streets.',
  },
]);
