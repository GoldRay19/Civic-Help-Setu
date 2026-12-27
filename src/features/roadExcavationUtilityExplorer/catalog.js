/**
 * Seed catalog for Road Excavation Permission & Utility Restoration Coordination Explorer (#6109).
 *
 * IMPORTANT:
 * - Official policy / SOP links reuse authentic HTTPS .gov.in / .nic.in URLs already verified in the repo.
 * - Individual permit entries are clearly marked `dataOrigin: 'illustrative_demo'` with synthetic IDs.
 * - No real personal data, fees, deadlines, phone numbers, or live permit approvals are fabricated.
 * - Publication dates are `null` wherever not confirmed directly on the published document.
 */

import { sealRecord, SCHEMA_VERSION } from './schema.js';

export const DEFAULT_AS_OF = '2026-12-27T12:00:00Z';

const RAW_RECORDS = [
  // 1. NATIONAL TIER — Verified Official Guidance Reference
  {
    id: 'nat-morth-row-policy',
    seriesId: 'NAT-MORTH-GUIDANCE',
    version: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'rule',
    dataOrigin: 'official_published',
    title: 'National Highway & Road Transport Policy Reference (MoRTH)',
    summary:
      'Central ministry reference portal for national highway standards and policy guidance. National guidelines apply to national highways and central schemes; they do not issue or replace municipal street-level road-cut permits.',
    issuingAuthority: 'Ministry of Road Transport and Highways (MoRTH)',
    jurisdictionTier: 'national',
    jurisdictionScope: {
      label: 'India · National Highways & Central Policy',
      stateCode: null,
      district: null,
      municipality: null,
      corridor: 'National Highway network only',
    },
    utilityOwner: 'Not applicable (policy framework)',
    utilityType: 'multi_utility',
    roadCorridor: 'National Highway corridors (confirm NH ownership before relying on municipal channels)',
    workPeriod: null,
    restorationObligation: {
      standard: 'Check highway-specific concessionaire or NHAI/MoRTH utility-shifting terms on the official portal.',
      responsibleParty: 'Confirm against the specific highway utility-laying permission',
      deadlineDate: null,
      defectLiabilityNote: 'National terms vary by highway contract; never assume a municipal DLP applies.',
      inspectionStatus: 'Not applicable to policy reference',
    },
    complaintChannel: {
      label: 'MoRTH Official Portal',
      url: 'https://morth.nic.in/',
      channelType: 'Official central portal',
      note: 'Confirm the exact highway regional office or agency portal before filing.',
    },
    sourceUrl: 'https://morth.nic.in/',
    sourceLabel: 'MoRTH Official Website',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-24T00:00:00Z',
    verificationStatus: 'verified',
    sourceUnavailable: false,
    supersedesId: null,
    supersededBy: null,
    amendmentHistory: [],
    reviewerNotes: [
      {
        id: 'rn-nat-1',
        role: 'reviewer',
        note: 'Verified HTTPS .nic.in destination exists; publication date of individual circulars must be checked per order.',
        createdAt: '2026-12-24T09:00:00Z',
      },
    ],
  },

  // 2. NATIONAL TIER — Urban Affairs Framework
  {
    id: 'nat-mohua-urban-ref',
    seriesId: 'NAT-MOHUA-URBAN',
    version: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'rule',
    dataOrigin: 'official_published',
    title: 'Urban Infrastructure & Municipal Policy Reference (MoHUA)',
    summary:
      'Central ministry reference for urban infrastructure frameworks. Local road-cut permissions, fees, and reinstatement inspections remain governed by the relevant state and municipal body.',
    issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA)',
    jurisdictionTier: 'national',
    jurisdictionScope: {
      label: 'India · National Urban Policy Framework',
      stateCode: null,
      district: null,
      municipality: null,
      corridor: 'Advisory national urban policy',
    },
    utilityOwner: 'Not applicable (policy framework)',
    utilityType: 'multi_utility',
    roadCorridor: 'All urban local bodies (advisory context only)',
    workPeriod: null,
    restorationObligation: {
      standard: 'Refer to applicable state PWD / municipal trench policy for binding reinstatement specs.',
      responsibleParty: 'Determined by local municipal or road-owning authority',
      deadlineDate: null,
      defectLiabilityNote: 'Not specified at national advisory level.',
      inspectionStatus: 'Not applicable',
    },
    complaintChannel: {
      label: 'MoHUA Official Portal',
      url: 'https://mohua.gov.in/',
      channelType: 'Official central portal',
      note: 'Use your city municipal grievance portal for street-level excavation complaints.',
    },
    sourceUrl: 'https://mohua.gov.in/',
    sourceLabel: 'MoHUA Official Website',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-24T00:00:00Z',
    verificationStatus: 'verified',
    sourceUnavailable: false,
    supersedesId: null,
    supersededBy: null,
    amendmentHistory: [],
    reviewerNotes: [],
  },

  // 3. MUNICIPAL TIER — Verified BMC Trench Policy (with actual published date from repo!)
  {
    id: 'mun-mh-bmc-trench-policy',
    seriesId: 'MUN-MH-BMC-POLICY',
    version: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'rule',
    dataOrigin: 'official_published',
    title: 'BMC Comprehensive Trench Policy Guidelines (p. 59)',
    summary:
      'Published municipal guideline describing recording the utility agency, permit dates, and actual trench completion before the reinstatement stage. Always check ward-level amendments.',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
    jurisdictionTier: 'municipal',
    jurisdictionScope: {
      label: 'Mumbai · Municipal Roads · Maharashtra',
      stateCode: 'MH',
      district: 'Mumbai',
      municipality: 'Brihanmumbai Municipal Corporation',
      corridor: 'BMC-owned municipal roads only',
    },
    utilityOwner: 'Multiple utility agencies (per permit)',
    utilityType: 'multi_utility',
    roadCorridor: 'Municipal roads maintained by BMC (verify road owner for expressways/state roads)',
    workPeriod: null,
    restorationObligation: {
      standard: 'Record agency completion before reinstatement stage as described in policy p. 59.',
      responsibleParty: 'Confirm contractor/ward responsibility on the specific work order',
      deadlineDate: null,
      defectLiabilityNote: 'Check the specific permit/tender document for applicable maintenance period.',
      inspectionStatus: 'Ward-level verification required',
    },
    complaintChannel: {
      label: 'MyBMC Complaint Status & RTI Procedure',
      url: 'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3',
      channelType: 'Official municipal procedure & helpline 1916',
      note: 'Helpline 1916 and online MyBMC portal verified in repo road-excavation tracker.',
    },
    sourceUrl: 'https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Public%20Relation%20Officer/Press%20Release/Comprehensive%20Trench%20Policy%20Guidelines%20dtd.18.05.2023.pdf#page=59',
    sourceLabel: 'BMC Comprehensive Trench Policy PDF (p. 59)',
    publicationDate: '2023-05-18',
    effectiveDate: '2023-05-18',
    lastVerifiedAt: '2026-12-25T00:00:00Z',
    verificationStatus: 'verified',
    sourceUnavailable: false,
    supersedesId: null,
    supersededBy: null,
    amendmentHistory: [],
    reviewerNotes: [
      {
        id: 'rn-bmc-1',
        role: 'reviewer',
        note: 'Publication date 2023-05-18 taken from the official policy file title.',
        createdAt: '2026-12-25T10:00:00Z',
      },
    ],
  },

  // 4. MUNICIPAL TIER — Verified GCC Chennai SOP
  {
    id: 'mun-tn-gcc-roadcut-sop',
    seriesId: 'MUN-TN-GCC-SOP',
    version: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'rule',
    dataOrigin: 'official_published',
    title: 'Greater Chennai Corporation Road Cut Restoration SOP',
    summary:
      'Municipal standard operating procedure outlining permit period, service-provider photo upload, and completion certificate requirements. Does not itself constitute a site permit.',
    issuingAuthority: 'Greater Chennai Corporation (GCC)',
    jurisdictionTier: 'municipal',
    jurisdictionScope: {
      label: 'Chennai · Municipal Roads · Tamil Nadu',
      stateCode: 'TN',
      district: 'Chennai',
      municipality: 'Greater Chennai Corporation',
      corridor: 'GCC-owned municipal roads only',
    },
    utilityOwner: 'Service provider / utility agency (per permit)',
    utilityType: 'multi_utility',
    roadCorridor: 'GCC-maintained city roads',
    workPeriod: null,
    restorationObligation: {
      standard: 'Completion photos and certificate described in GCC Road Cut Restoration SOP.',
      responsibleParty: 'Service provider & GCC zonal office (confirm per permit)',
      deadlineDate: null,
      defectLiabilityNote: 'Verify exact SLA/DLP terms on the issued permit.',
      inspectionStatus: 'Zonal inspection required',
    },
    complaintChannel: {
      label: 'GCC Online Grievance Registration',
      url: 'https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do',
      channelType: 'Official municipal grievance portal & helpline 1913',
      note: 'Save your grievance number privately for tracking on the GCC PGR status portal.',
    },
    sourceUrl: 'https://chennaicorporation.gov.in/gcc/SOP/Roadcut_SOP.pdf',
    sourceLabel: 'GCC Roadcut SOP PDF',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-25T00:00:00Z',
    verificationStatus: 'verified',
    sourceUnavailable: false,
    supersedesId: null,
    supersededBy: null,
    amendmentHistory: [],
    reviewerNotes: [
      {
        id: 'rn-gcc-1',
        role: 'reviewer',
        note: 'Publication and effective dates not printed in extract; kept null rather than guessed.',
        createdAt: '2026-12-25T10:30:00Z',
      },
    ],
  },

  // 5. MUNICIPAL TIER — Illustrative Permit (Amended / Latest Version with Amendment History)
  {
    id: 'demo-mh-permit-w12-v2',
    seriesId: 'DEMO-MUM-W12-EXC-01',
    version: '2.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'permit',
    dataOrigin: 'illustrative_demo',
    title: '[Demo] Water Main Trench Permit — Amendment v2 (Corridor B)',
    summary:
      'Illustrative demonstration permit showing an extended excavation window recorded via an amendment. Always verify actual permits and extensions with BMC.',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
    jurisdictionTier: 'municipal',
    jurisdictionScope: {
      label: 'Mumbai · Demo Ward Zone (Illustrative) · Maharashtra',
      stateCode: 'MH',
      district: 'Mumbai',
      municipality: 'Brihanmumbai Municipal Corporation',
      corridor: 'Demo Corridor B (westbound lane, synthetic)',
    },
    utilityOwner: 'Demo Municipal Water Supply Division (illustrative)',
    utilityType: 'water',
    roadCorridor: 'Demo Corridor B · 120m stretch (illustrative)',
    workPeriod: {
      startDate: '2026-11-10',
      endDate: '2026-11-28',
      extendedEndDate: '2026-12-12',
      workHoursNote: 'Illustrative window only — verify actual permitted hours on site notice.',
    },
    restorationObligation: {
      standard: 'Illustrative: trench backfill, compaction, and bituminous surfacing per municipal specification.',
      responsibleParty: 'Road authority restoration wing (after utility completion sign-off)',
      deadlineDate: '2026-12-26',
      defectLiabilityNote: 'Illustrative placeholder — confirm exact DLP term in the real contract.',
      inspectionStatus: 'Awaiting documented inspection certificate',
    },
    complaintChannel: {
      label: 'MyBMC Status Check (Official Municipal Portal)',
      url: 'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
      channelType: 'Official municipal follow-up portal',
      note: 'Do not enter demo IDs on the real portal.',
    },
    sourceUrl: 'https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Public%20Relation%20Officer/Press%20Release/Comprehensive%20Trench%20Policy%20Guidelines%20dtd.18.05.2023.pdf#page=59',
    sourceLabel: 'Linked BMC Policy Guidance (permit itself is illustrative)',
    publicationDate: '2026-11-25',
    effectiveDate: '2026-11-28',
    lastVerifiedAt: '2026-12-20T00:00:00Z',
    verificationStatus: 'verified',
    sourceUnavailable: false,
    supersedesId: 'demo-mh-permit-w12-v1',
    supersededBy: null,
    amendmentHistory: [
      {
        id: 'demo-mh-permit-w12-v1',
        version: '1.0.0',
        effectiveDate: '2026-11-10',
        archivedAt: '2026-11-25T12:00:00Z',
        reason: 'Work period extended from 2026-11-28 to 2026-12-12 in illustrative amendment v2.',
        snapshot: {
          workPeriod: { startDate: '2026-11-10', endDate: '2026-11-28', extendedEndDate: null },
          restorationDeadlineDate: '2026-12-12',
          verificationStatus: 'superseded',
        },
      },
    ],
    reviewerNotes: [],
  },

  // 6. STATE TIER — Stale Record (>90 days since lastVerifiedAt)
  {
    id: 'state-pwd-restoration-demo',
    seriesId: 'DEMO-STATE-PWD-RULE-01',
    version: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'rule',
    dataOrigin: 'illustrative_demo',
    title: '[Demo · Stale] State Highway Road-Cut Restoration Circular',
    summary:
      'Illustrative state-level rule for State Highways and Major District Roads. Last verified more than 90 days ago, so it is flagged stale and must be re-confirmed before use.',
    issuingAuthority: 'State Public Works Department (Illustrative)',
    jurisdictionTier: 'state',
    jurisdictionScope: {
      label: 'Maharashtra · State Highways & MDR (Illustrative)',
      stateCode: 'MH',
      district: null,
      municipality: null,
      corridor: 'State highway stretches only — separate from municipal lanes',
    },
    utilityOwner: 'External utility applicants on state highways',
    utilityType: 'multi_utility',
    roadCorridor: 'State Highway / Major District Road (illustrative)',
    workPeriod: null,
    restorationObligation: {
      standard: 'Illustrative placeholder: state PWD specification applies, not municipal trench policy.',
      responsibleParty: 'Confirm with State PWD Executive Engineer division office',
      deadlineDate: null,
      defectLiabilityNote: 'Stale record — verify current circular version with the state department.',
      inspectionStatus: 'Re-verification overdue',
    },
    complaintChannel: {
      label: 'MoRTH Reference (state PWD portal link pending verification)',
      url: 'https://morth.nic.in/',
      channelType: 'Interim reference — confirm state grievance portal',
      note: 'Specific state PWD grievance URL not yet verified in this demo entry.',
    },
    sourceUrl: 'https://morth.nic.in/',
    sourceLabel: 'Interim reference (state circular link pending)',
    publicationDate: '2025-06-01',
    effectiveDate: '2025-06-15',
    lastVerifiedAt: '2026-08-10T00:00:00Z',
    verificationStatus: 'stale',
    sourceUnavailable: false,
    supersedesId: null,
    supersededBy: null,
    amendmentHistory: [],
    reviewerNotes: [
      {
        id: 'rn-state-stale-1',
        role: 'reviewer',
        note: 'Flagged for 90-day freshness review; attach verified state PWD circular URL before restoring verified status.',
        createdAt: '2026-12-10T08:00:00Z',
      },
    ],
  },

  // 7. DISTRICT TIER — Coordination Notice (Conflicting record A)
  {
    id: 'dist-coord-conflict-a',
    seriesId: 'DEMO-TN-DIST-COORD-02',
    version: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'coordination_notice',
    dataOrigin: 'illustrative_demo',
    title: '[Demo · Conflict A] District Utility Coordination Window — GCC Side',
    summary:
      'Illustrative district coordination summary citing one completion date. Intentionally conflicts with the agency-side notice below so reviewers and citizens inspect both claims side-by-side.',
    issuingAuthority: 'District Coordination Committee (Illustrative)',
    jurisdictionTier: 'district',
    jurisdictionScope: {
      label: 'Chennai District · Inter-Agency Coordination · Tamil Nadu',
      stateCode: 'TN',
      district: 'Chennai',
      municipality: null,
      corridor: 'Demo Arterial Stretch C (synthetic)',
    },
    utilityOwner: 'Demo Metro Telecom Duct Agency (illustrative)',
    utilityType: 'telecom',
    roadCorridor: 'Demo Arterial Stretch C (illustrative)',
    workPeriod: {
      startDate: '2026-12-01',
      endDate: '2026-12-15',
      extendedEndDate: null,
    },
    restorationObligation: {
      standard: 'Illustrative: temporary patch followed by full-width milling & resurfacing.',
      responsibleParty: 'Municipal road wing after utility handover',
      deadlineDate: '2026-12-22',
      defectLiabilityNote: 'Conflicting notice — verify signed handover memorandum.',
      inspectionStatus: 'Conflict unresolved',
    },
    complaintChannel: {
      label: 'GCC Grievance Form (Official)',
      url: 'https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do',
      channelType: 'Official municipal portal',
      note: 'Ask which authority owns the stretch and confirm the signed latest order.',
    },
    sourceUrl: 'https://chennaicorporation.gov.in/gcc/SOP/Roadcut_SOP.pdf',
    sourceLabel: 'GCC Roadcut SOP (linked guidance; notice is illustrative)',
    publicationDate: '2026-11-29',
    effectiveDate: '2026-12-01',
    lastVerifiedAt: '2026-12-22T00:00:00Z',
    verificationStatus: 'conflicting',
    sourceUnavailable: false,
    supersedesId: null,
    supersededBy: null,
    amendmentHistory: [],
    reviewerNotes: [
      {
        id: 'rn-conf-a',
        role: 'reviewer',
        note: 'End date (2026-12-15) conflicts with agency-side notice end date (2026-12-24). Do not merge until signed corrigendum is verified.',
        createdAt: '2026-12-23T11:00:00Z',
      },
    ],
  },

  // 8. AGENCY TIER — Conflicting Utility Notice (Conflicting record B)
  {
    id: 'agency-telecom-conflict-b',
    seriesId: 'DEMO-TN-DIST-COORD-02',
    version: '1.1.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'coordination_notice',
    dataOrigin: 'illustrative_demo',
    title: '[Demo · Conflict B] Telecom Utility Work Notice — Agency Side',
    summary:
      'Illustrative agency-specific notice listing a later excavation end date than the district coordination sheet. Agency notices NEVER override the road owner’s permit.',
    issuingAuthority: 'Demo Telecom Infrastructure Agency (Illustrative)',
    jurisdictionTier: 'agency',
    jurisdictionScope: {
      label: 'Chennai · Agency-Specific Duct Notice (Illustrative) · Tamil Nadu',
      stateCode: 'TN',
      district: 'Chennai',
      municipality: 'Greater Chennai Corporation',
      corridor: 'Demo Arterial Stretch C (synthetic)',
    },
    utilityOwner: 'Demo Telecom Infrastructure Agency (illustrative)',
    utilityType: 'telecom',
    roadCorridor: 'Demo Arterial Stretch C (illustrative)',
    workPeriod: {
      startDate: '2026-12-01',
      endDate: '2026-12-24',
      extendedEndDate: null,
    },
    restorationObligation: {
      standard: 'Illustrative: trench backfill only stated; surfacing deadline omitted.',
      responsibleParty: 'Unconfirmed between telecom agency and road owner',
      deadlineDate: '2027-01-05',
      defectLiabilityNote: 'Conflicting with district notice deadline (2026-12-22).',
      inspectionStatus: 'Conflict unresolved',
    },
    complaintChannel: {
      label: 'GCC PGR Status Portal (confirm road-owner response)',
      url: 'https://erp.chennaicorporation.gov.in/pgr/',
      channelType: 'Official municipal portal',
      note: 'Confirm whether an extension order was issued by the road owner.',
    },
    sourceUrl: 'https://chennaicorporation.gov.in/gcc/SOP/Roadcut_SOP.pdf',
    sourceLabel: 'GCC Roadcut SOP (linked guidance; notice is illustrative)',
    publicationDate: '2026-12-02',
    effectiveDate: '2026-12-02',
    lastVerifiedAt: '2026-12-22T00:00:00Z',
    verificationStatus: 'conflicting',
    sourceUnavailable: false,
    supersedesId: null,
    supersededBy: null,
    amendmentHistory: [],
    reviewerNotes: [],
  },

  // 9. AGENCY TIER — Incomplete Record (missing restoration deadline & effective date)
  {
    id: 'agency-gas-incomplete-demo',
    seriesId: 'DEMO-MH-GAS-INC-03',
    version: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'permit',
    dataOrigin: 'illustrative_demo',
    title: '[Demo · Incomplete] City Gas Pipeline Excavation Notice',
    summary:
      'Illustrative record missing a published restoration deadline, publication date, and source document. Displayed transparently as incomplete rather than inferring missing values.',
    issuingAuthority: 'Demo City Gas Utility (Illustrative — verify municipal permit issuer)',
    jurisdictionTier: 'agency',
    jurisdictionScope: {
      label: 'Mumbai · Agency Notice (Illustrative) · Maharashtra',
      stateCode: 'MH',
      district: 'Mumbai',
      municipality: 'Brihanmumbai Municipal Corporation',
      corridor: 'Demo Service Lane D (synthetic)',
    },
    utilityOwner: 'Demo City Gas Utility (illustrative)',
    utilityType: 'gas',
    roadCorridor: 'Demo Service Lane D (illustrative)',
    workPeriod: {
      startDate: '2026-12-18',
      endDate: null,
      extendedEndDate: null,
    },
    restorationObligation: {
      standard: 'Not disclosed in source notice',
      responsibleParty: 'Confirm with road-owning authority',
      deadlineDate: null,
      defectLiabilityNote: 'Missing from source record — never assume an excavation end date equals restoration deadline.',
      inspectionStatus: 'Not yet disclosed',
    },
    complaintChannel: {
      label: 'BMC Complaint Procedure (Official)',
      url: 'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3',
      channelType: 'Official municipal procedure & helpline 1916',
      note: 'Report any open unsafe trench or missing barricade via the road owner.',
    },
    sourceUrl: null,
    sourceLabel: 'Permit document URL unavailable',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-26T00:00:00Z',
    verificationStatus: 'incomplete',
    sourceUnavailable: false,
    supersedesId: null,
    supersededBy: null,
    amendmentHistory: [],
    reviewerNotes: [
      {
        id: 'rn-inc-1',
        role: 'reviewer',
        note: 'Missing permit end date, restoration deadline, publication date, and source URL. Kept incomplete without inference.',
        createdAt: '2026-12-26T09:00:00Z',
      },
    ],
  },

  // 10. MUNICIPAL TIER — Unavailable Source Record
  {
    id: 'mun-source-unavailable-demo',
    seriesId: 'DEMO-MH-UNAVAIL-04',
    version: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'permit',
    dataOrigin: 'illustrative_demo',
    title: '[Demo · Unavailable] Stormwater Drain Box-Culvert Cut Register',
    summary:
      'Illustrative permit entry whose upstream document could not be retrieved (e.g., temporary portal outage or broken PDF link). Metadata is preserved with an explicit unavailable warning.',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (Illustrative)',
    jurisdictionTier: 'municipal',
    jurisdictionScope: {
      label: 'Mumbai · Municipal Drain Works (Illustrative) · Maharashtra',
      stateCode: 'MH',
      district: 'Mumbai',
      municipality: 'Brihanmumbai Municipal Corporation',
      corridor: 'Demo Junction E (synthetic)',
    },
    utilityOwner: 'Stormwater Drainage Department (illustrative)',
    utilityType: 'stormwater',
    roadCorridor: 'Demo Junction E (illustrative)',
    workPeriod: {
      startDate: '2026-12-05',
      endDate: '2026-12-30',
      extendedEndDate: null,
    },
    restorationObligation: {
      standard: 'Unavailable — upstream document unreachable',
      responsibleParty: 'Confirm directly with ward office',
      deadlineDate: null,
      defectLiabilityNote: 'Cannot be determined while source document is unavailable.',
      inspectionStatus: 'Source unreachable',
    },
    complaintChannel: {
      label: 'MyBMC Status Portal (Official)',
      url: 'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
      channelType: 'Official municipal portal',
      note: 'Use official portal or ward office to request a copy of the public notice.',
    },
    sourceUrl: null,
    sourceLabel: 'Upstream PDF temporarily unavailable',
    publicationDate: '2026-12-04',
    effectiveDate: '2026-12-05',
    lastVerifiedAt: '2026-12-26T00:00:00Z',
    verificationStatus: 'unavailable',
    sourceUnavailable: true,
    supersedesId: null,
    supersededBy: null,
    amendmentHistory: [],
    reviewerNotes: [],
  },
];

export const SEED_RECORDS = Object.freeze(RAW_RECORDS.map((r) => sealRecord(r)));

/**
 * Plain-language glossary explaining official road-excavation terminology.
 */
export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Right-of-Way (RoW)',
    plain: 'The public strip of land reserved for a road, footpath, and utilities running under or beside it. Agencies usually need RoW permission before digging.',
    distinction: 'General guidance',
  },
  {
    term: 'Road-Owning Authority',
    plain: 'The government body legally responsible for maintaining a specific road (e.g., Municipal Corporation, State PWD, or NHAI/MoRTH). They — not the digging utility — typically issue road-cut permission.',
    distinction: 'General guidance',
  },
  {
    term: 'Utility Owner',
    plain: 'The agency operating pipes or cables under the road (water, sewerage, electricity, gas, telecom, stormwater). A utility notice does not replace the road owner’s permit.',
    distinction: 'General guidance',
  },
  {
    term: 'Reinstatement / Restoration',
    plain: 'Refilling, compacting, and resurfacing the dug-up road and footpath back to the required standard so vehicles and pedestrians can travel safely.',
    distinction: 'General guidance',
  },
  {
    term: 'Defect Liability Period (DLP)',
    plain: 'A contract window after completion during which the contractor or responsible agency must repair sinking patches or defects that appear in the restored surface.',
    distinction: 'General guidance',
  },
  {
    term: 'Amendment / Corrigendum',
    plain: 'An official written update changing an earlier permit’s dates, stretch, or conditions. Civic Help Setu keeps superseded versions visible in amendment history.',
    distinction: 'General guidance',
  },
  {
    term: 'Stale Record',
    plain: 'A record whose last-verified timestamp is older than 90 days. Always re-confirm against the linked official portal before acting.',
    distinction: 'Platform status definition',
  },
  {
    term: 'Conflicting Record',
    plain: 'Two linked disclosures that disagree on dates, restoration deadlines, or responsibility. Shown side-by-side without guessing which one is final.',
    distinction: 'Platform status definition',
  },
]);

/**
 * Required vs. optional evidence items for the guided citizen journey.
 */
export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'road-owner',
    label: 'Confirmed road-owning authority (municipal / PWD / NH / institutional)',
    required: true,
    tip: 'Avoids sending a complaint to the wrong jurisdiction.',
  },
  {
    id: 'general-location',
    label: 'General public landmark or road stretch name (no home address)',
    required: true,
    tip: 'Helps describe the stretch while minimizing personal data.',
  },
  {
    id: 'observation-date',
    label: 'Date of your safe observation',
    required: true,
    tip: 'Distinguishes active digging from post-restoration defects.',
  },
  {
    id: 'public-notice-ref',
    label: 'Public permit / work-order number displayed on site board',
    required: false,
    tip: 'Helpful when present; missing board is an observation, not proof of illegality.',
  },
  {
    id: 'redacted-photo-note',
    label: 'Note of redacted photo showing trench, barricading, or patch condition',
    required: false,
    tip: 'Never include faces, licence plates, ID cards, or private residences.',
  },
  {
    id: 'amendment-check',
    label: 'Checked whether an extension or amendment was published',
    required: false,
    tip: 'Work past an original end date may still have a valid extension.',
  },
  {
    id: 'complaint-receipt',
    label: 'Official grievance acknowledgement saved privately outside this tool',
    required: false,
    tip: 'Do not store personal portal passwords, OTPs, or full contact numbers here.',
  },
]);

/**
 * Sample ingestion batch demonstrating duplicate skip, version update with amendment
 * history preservation, and validation rejection of sensitive fields.
 */
export const SAMPLE_INGESTION_BATCH = Object.freeze([
  // Exact duplicate of existing national policy record -> skipped
  RAW_RECORDS[0],
  // Newer amendment v2.1.0 for DEMO-MUM-W12-EXC-01 -> supersedes v2.0.0 and preserves history
  {
    ...RAW_RECORDS[4],
    id: 'demo-mh-permit-w12-v2-1',
    version: '2.1.0',
    title: '[Demo] Water Main Trench Permit — Amendment v2.1 (Corridor B)',
    effectiveDate: '2026-12-12',
    publicationDate: '2026-12-10',
    lastVerifiedAt: '2026-12-27T00:00:00Z',
    workPeriod: {
      startDate: '2026-11-10',
      endDate: '2026-11-28',
      extendedEndDate: '2026-12-19',
      workHoursNote: 'Illustrative second amendment extending completion window by 7 days.',
    },
    supersedesId: 'demo-mh-permit-w12-v2',
    summary:
      'Illustrative amendment v2.1 updating the extended end date while keeping v2.0 and v1.0 archived in amendment history.',
  },
  // Invalid record carrying forbidden personal credential field -> rejected
  {
    id: 'bad-sensitive-demo',
    seriesId: 'BAD-SENSITIVE',
    version: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    recordKind: 'permit',
    dataOrigin: 'illustrative_demo',
    title: 'Invalid Sample Containing Password Field',
    issuingAuthority: 'Demo Authority',
    jurisdictionTier: 'municipal',
    jurisdictionScope: { label: 'Demo', stateCode: 'MH' },
    lastVerifiedAt: '2026-12-27T00:00:00Z',
    verificationStatus: 'unverified',
    password: 'do-not-store-passwords',
  },
]);
