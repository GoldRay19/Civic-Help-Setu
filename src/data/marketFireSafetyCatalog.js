/**
 * Versioned, multi-state catalog of authoritative public sources for the
 * Local Market Fire Safety Inspection and Corrective Action Transparency
 * Tracker (#4335).
 *
 * Provenance & no-fabrication policy:
 *  - Every non-null URL points strictly to an authoritative Indian government
 *    or statutory portal (.gov.in / .nic.in) verified within Civic Help Setu.
 *  - `publicationDate` and `effectiveDate` stay `null` when not confirmed on
 *    the linked official portal header. No fee amounts, statutory deadlines,
 *    or local inspector phone numbers are invented.
 *  - Statutory requirements (`statutoryRequirement`), official guidance
 *    (`officialGuidance`), maintainer notes (`maintainerNote`), and scope
 *    limitations (`limitationNotice`) are strictly separated.
 *  - Missing local registers, partial disclosures, stale records, and
 *    conflicting municipal-vs-fire portals are represented explicitly.
 */

import { MARKET_FIRE_SCHEMA_VERSION } from '../constants/marketFireSafety.js';

export const MARKET_FIRE_CATALOG_VERSION = '2026.12.1';

export const MARKET_FIRE_SUPPORTED_STATES = Object.freeze([
  'All-India / Central',
  'Delhi',
  'Maharashtra',
  'Karnataka',
  'Tamil Nadu',
  'Uttar Pradesh',
]);

export const MARKET_FIRE_SOURCE_CATALOG = Object.freeze([
  {
    id: 'MFS-IN-NBC4-001',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'BIS National Building Code of India (NBC 2016 Part 4: Fire & Life Safety — Group F Mercantile)',
    authorityLevel: 'central',
    category: 'fire_safety_statute',
    recordTier: 'statutory_requirement',
    workflowStages: ['disclosure_lookup', 'fire_inspection'],
    hazardScopes: ['blocked_exits', 'extinguisher_access', 'hydrant_or_alarm', 'mixed_occupancy'],
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Bureau of Indian Standards (BIS) — National Building Code / Standards Portal',
      issuingAuthority: 'Bureau of Indian Standards (BIS), Govt. of India',
      jurisdiction: 'All India · Reference model code adopted via State Fire Acts & Building Bye-laws',
      url: 'https://www.bis.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'statutory_framework',
    statutoryRequirement:
      'NBC 2016 Part 4 defines Group F (Mercantile) occupancy fire-protection baselines including unobstructed exit access, staircase/corridor travel distances, fire-extinguisher placement, and active suppression thresholds when adopted by State building bye-laws or Fire Acts.',
    officialGuidance:
      'Confirm which edition or state-specific amendment of NBC Part 4 is notified under your State Fire Force Act and Municipal Building Bye-laws.',
    maintainerNote:
      'Verified official BIS portal; exact state adoption notifications must be checked under each state record.',
    limitationNotice:
      'Model national code only; legal enforcement and local exit/area thresholds depend on State Fire Rules and municipal bye-laws.',
    nextRecordId: 'MFS-IN-DGFS-002',
  },
  {
    id: 'MFS-IN-DGFS-002',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'MHA Directorate General of Fire Services, Civil Defence & Home Guards',
    authorityLevel: 'central',
    category: 'fire_safety_statute',
    recordTier: 'official_guidance',
    workflowStages: ['disclosure_lookup', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'extinguisher_access', 'corrective_followup'],
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'DG Fire Services, Civil Defence & Home Guards Official Portal',
      issuingAuthority: 'Ministry of Home Affairs (MHA), Govt. of India',
      jurisdiction: 'All India · Central Fire Advisory & Coordination',
      url: 'https://fireservices.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'statutory_framework',
    statutoryRequirement:
      'Fire prevention and life-safety enforcement is administered under respective State Fire Services Acts and municipal regulations, supported by central technical advisories from MHA DG Fire Services.',
    officialGuidance:
      'Use national advisories for baseline preparedness and route building/market inspection requests or hazard complaints to the competent State or Municipal Fire Service.',
    maintainerNote:
      'Verified HTTPS government portal (fireservices.gov.in); does not publish individual municipal market inspection certificates.',
    limitationNotice:
      'Central portal does not host market-level Fire NOCs or local rectification orders.',
    nextRecordId: 'MFS-IN-CPGR-004',
  },
  {
    id: 'MFS-IN-CEAR-003',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Central Electricity Authority (CEA) — Safety & Electric Supply Regulations Reference',
    authorityLevel: 'central',
    category: 'electrical_safety_statute',
    recordTier: 'statutory_requirement',
    workflowStages: ['electrical_audit', 'corrective_action_followup'],
    hazardScopes: ['unsafe_wiring', 'mixed_occupancy'],
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Central Electricity Authority (CEA) Official Portal',
      issuingAuthority: 'Central Electricity Authority, Ministry of Power, Govt. of India',
      jurisdiction: 'All India · Statutory Electrical Safety Framework',
      url: 'https://cea.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'statutory_framework',
    statutoryRequirement:
      'Under the Electricity Act, 2003 and CEA Measures relating to Safety and Electric Supply Regulations, commercial installations must maintain insulated wiring, proper earthing, over-current protection, and periodic inspection by notified Electrical Inspectors above notified thresholds.',
    officialGuidance:
      'Separate internal market shop/common-panel wiring (custodian & State Chief Electrical Inspectorate scope) from external utility feeder lines (DISCOM scope).',
    maintainerNote:
      'Verified official CEA portal; specific periodic testing schedules are notified by State Electrical Inspectorates.',
    limitationNotice:
      'Does not inspect individual local market stalls directly or publish local market wiring certificates.',
  },
  {
    id: 'MFS-IN-CPGR-004',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'National Public Grievance Channel (CPGRAMS) & India.gov Service Directory',
    authorityLevel: 'central',
    category: 'grievance_submission_channel',
    recordTier: 'official_guidance',
    workflowStages: ['hazard_observation', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'unsafe_wiring', 'extinguisher_access', 'corrective_followup'],
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Centralized Public Grievance Redress and Monitoring System (CPGRAMS)',
      issuingAuthority: 'Dept. of Administrative Reforms and Public Grievances (DARPG), Govt. of India',
      jurisdiction: 'All India · Escalation channel after local municipal/fire complaint',
      url: 'https://pgportal.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'grievance_channel',
    statutoryRequirement:
      'CPGRAMS routes administrative service-delivery grievances across central ministries and linked state grievance modules when local municipal or fire-wing action stalls.',
    officialGuidance:
      'For immediate fire/wiring hazards call 112/101 first; for persistent municipal or fire-inspection follow-up, file with the State/Municipal portal first and retain the docket number before escalating.',
    maintainerNote:
      'Verified official portal; Civic Help Setu never submits directly to CPGRAMS.',
    limitationNotice:
      'Not an emergency response hotline and cannot substitute for on-site fire or electrical inspection.',
  },
  {
    id: 'MFS-DL-DFSP-005',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Delhi Fire Service (DFS) — FSC Disclosure & Inspection Portal',
    authorityLevel: 'state',
    category: 'fire_inspection_disclosure',
    recordTier: 'inspection_disclosure',
    workflowStages: ['disclosure_lookup', 'fire_inspection', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'extinguisher_access', 'hydrant_or_alarm', 'corrective_followup'],
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: 'All Delhi NCT Districts',
      municipality: 'MCD / NDMC / Delhi Cantonment',
    },
    source: {
      title: 'Delhi Fire Service (DFS) Official Portal',
      issuingAuthority: 'Delhi Fire Service, Govt. of NCT of Delhi',
      jurisdiction: 'Delhi (NCT)',
      url: 'https://dfs.delhigovt.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'inspection_disclosure',
    statutoryRequirement:
      'Under the Delhi Fire Service Act, 2007 and Rules, 2010 (Rules 33, 35, 37; Section 25), notified mercantile buildings must hold a Fire Safety Certificate (FSC), maintain unobstructed exits and active fire-fighting gear, and cure shortcoming notices.',
    officialGuidance:
      'Check published FSC renewal records and shortcoming communications on the DFS portal; report blocked corridors or locked market shutters to DFS / MCD market wing.',
    maintainerNote:
      'Verified official DFS portal; smaller single-storey markets below DFS statutory thresholds remain under municipal trade-licence/building rules.',
    limitationNotice:
      'Missing an online FSC record for an older or low-rise bazaar does not establish whether the structure is exempt or non-compliant.',
    nextRecordId: 'MFS-DL-MCDO-006',
  },
  {
    id: 'MFS-DL-MCDO-006',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'MCD / OBPS Municipal Building, Trade & Market Corridor Authority (Delhi)',
    authorityLevel: 'municipal',
    category: 'municipal_market_clearance',
    recordTier: 'official_guidance',
    workflowStages: ['hazard_observation', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'mixed_occupancy', 'corrective_followup'],
    jurisdiction: {
      scope: 'municipal',
      state: 'Delhi',
      district: 'Delhi',
      municipality: 'Municipal Corporation of Delhi (MCD)',
    },
    source: {
      title: 'MCD Online / Building Plan & Civic Services Portal',
      issuingAuthority: 'Municipal Corporation of Delhi (MCD)',
      jurisdiction: 'Delhi Municipal Areas',
      url: 'https://mcdonline.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'partial',
    availabilityState: 'partial',
    freshnessTier: 'municipal_market_circular',
    statutoryRequirement:
      'Municipal corporations regulate market corridor encroachments, hawking/storage obstructions in public passages, and commercial trade licences alongside building-plan compliance.',
    officialGuidance:
      'Route public market passage encroachment and shuttered corridor access issues to MCD Zonal Licensing / Maintenance wing while routing Fire Safety Certificate shortcomings to DFS.',
    maintainerNote:
      'Verified official HTTPS MCD portal; NDMC and Delhi Cantonment markets fall under separate local bodies.',
    limitationNotice:
      'Trade-licence issuance status on municipal portals may not automatically sync with DFS Fire Safety Certificate expiry.',
  },
  {
    id: 'MFS-MH-MFSP-007',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Maharashtra Fire Services / Mumbai Fire Brigade — Form B & Fire Act Portal',
    authorityLevel: 'state',
    category: 'fire_inspection_disclosure',
    recordTier: 'statutory_requirement',
    workflowStages: ['disclosure_lookup', 'fire_inspection', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'extinguisher_access', 'hydrant_or_alarm', 'corrective_followup'],
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: 'Mumbai & Maharashtra Urban Areas',
      municipality: 'BMC / State Municipal Corporations',
    },
    source: {
      title: 'Directorate of Maharashtra Fire Services Portal',
      issuingAuthority: 'Directorate of Maharashtra Fire Services, Govt. of Maharashtra',
      jurisdiction: 'Maharashtra',
      url: 'https://mahafireservice.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'inspection_disclosure',
    statutoryRequirement:
      'Under the Maharashtra Fire Prevention and Life Safety Measures Act, 2006 (Section 3, Section 6, Section 8), notified commercial/mercantile premises must maintain life-safety measures and submit bi-annual Form B certificates (January & July) from licensed fire agencies.',
    officialGuidance:
      'Inspect whether bi-annual Form B compliance or Section 6/8 rectification directions apply to the market complex and verify with Mumbai Fire Brigade / Municipal CFO.',
    maintainerNote:
      'Verified official Maharashtra Fire Services portal; BMC AutoDCR covers Mumbai building proposal scrutiny.',
    limitationNotice:
      'Individual municipal corporation market registers across non-BMC districts may not appear in one consolidated public feed.',
    nextRecordId: 'MFS-MH-BMCE-008',
  },
  {
    id: 'MFS-MH-BMCE-008',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Municipal Market Licence vs State Fire Portal Split Disclosure Notice (Maharashtra)',
    authorityLevel: 'municipal',
    category: 'corrective_action_notice',
    recordTier: 'inspection_disclosure',
    workflowStages: ['disclosure_lookup', 'corrective_action_followup'],
    hazardScopes: ['corrective_followup', 'mixed_occupancy'],
    jurisdiction: {
      scope: 'municipal',
      state: 'Maharashtra',
      district: 'Mumbai',
      municipality: 'Brihanmumbai Municipal Corporation (BMC)',
    },
    source: {
      title: 'BMC AutoDCR / Municipal Fire & Building Scrutiny Portal',
      issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
      jurisdiction: 'Mumbai (BMC Limits)',
      url: 'https://autodcr.mcgm.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-26',
    },
    verificationStatus: 'conflicting',
    availabilityState: 'partial',
    freshnessTier: 'corrective_order',
    statutoryRequirement:
      'Municipal shop/market establishment licences and Chief Fire Officer (CFO) fire-compliance renewals are tracked under separate statutory powers and schedules.',
    officialGuidance:
      'When a market displays an active municipal trade/stall licence while a fire renewal or Form-B submission is overdue, flag the discrepancy rather than assuming overall fire clearance.',
    maintainerNote:
      'Marked conflicting boundary notice so users check both BMC market/building records and Maharashtra Fire Services Form-B registers.',
    limitationNotice:
      'Public building-proposal links do not expose real-time internal market stall inspection dockets.',
  },
  {
    id: 'MFS-KA-KSFE-009',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Karnataka State Fire and Emergency Services (KSFES) Citizen Portal',
    authorityLevel: 'state',
    category: 'fire_inspection_disclosure',
    recordTier: 'inspection_disclosure',
    workflowStages: ['disclosure_lookup', 'fire_inspection', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'extinguisher_access', 'hydrant_or_alarm', 'corrective_followup'],
    jurisdiction: {
      scope: 'state',
      state: 'Karnataka',
      district: 'Bengaluru & Karnataka Districts',
      municipality: 'BBMP / Urban Local Bodies',
    },
    source: {
      title: 'KSFES Official Citizen & Fire Clearance Portal',
      issuingAuthority: 'Karnataka State Fire and Emergency Services (KSFES)',
      jurisdiction: 'Karnataka',
      url: 'https://ksfes.karnataka.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'inspection_disclosure',
    statutoryRequirement:
      'Under the Karnataka Fire Force Act, 1964 and Rules, 1971, notified mercantile complexes require a Fire Clearance Certificate (FCC) and periodic renewal subject to physical fire-officer inspection.',
    officialGuidance:
      'Distinguish building-plan NOC from post-completion Fire Clearance Certificate (FCC) and check Sakala inspection timelines.',
    maintainerNote:
      'Verified official KSFES HTTPS portal.',
    limitationNotice:
      'Open-air street markets without permanent buildings are governed primarily by municipal ULB / BBMP market bylaws.',
    nextRecordId: 'MFS-KA-BBMP-010',
  },
  {
    id: 'MFS-KA-BBMP-010',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'BBMP Municipal Market Wing & Trade Corridor Rules (Bengaluru)',
    authorityLevel: 'municipal',
    category: 'municipal_market_clearance',
    recordTier: 'official_guidance',
    workflowStages: ['hazard_observation', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'extinguisher_access', 'mixed_occupancy'],
    jurisdiction: {
      scope: 'municipal',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    },
    source: {
      title: 'BBMP Official Municipal Portal',
      issuingAuthority: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
      jurisdiction: 'Bengaluru (BBMP Limits)',
      url: 'https://bbmp.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-26',
    },
    verificationStatus: 'partial',
    availabilityState: 'partial',
    freshnessTier: 'municipal_market_circular',
    statutoryRequirement:
      'BBMP Market and Health/Trade Licence wings oversee municipal market stall leases, passage encroachments, and market maintenance works.',
    officialGuidance:
      'Log blocked municipal market aisles or missing common-corridor extinguishers with BBMP Market Officer alongside KSFES if the building falls under Fire Act thresholds.',
    maintainerNote:
      'Verified BBMP root portal; individual market-wise periodic fire inspection logs are not published in a searchable public ledger.',
    limitationNotice:
      'Market-by-market fire audit reports are not published centrally on the portal.',
  },
  {
    id: 'MFS-TN-TNFR-011',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Tamil Nadu Fire and Rescue Services (TNFRS) Compliance & Inspection Portal',
    authorityLevel: 'state',
    category: 'fire_inspection_disclosure',
    recordTier: 'statutory_requirement',
    workflowStages: ['disclosure_lookup', 'fire_inspection', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'extinguisher_access', 'hydrant_or_alarm', 'corrective_followup'],
    jurisdiction: {
      scope: 'state',
      state: 'Tamil Nadu',
      district: 'Chennai & Tamil Nadu Districts',
      municipality: 'Greater Chennai Corporation (GCC) / ULBs',
    },
    source: {
      title: 'TNFRS Official Online Services Portal',
      issuingAuthority: 'Tamil Nadu Fire and Rescue Services Department (TNFRS)',
      jurisdiction: 'Tamil Nadu',
      url: 'https://tnfrs.tn.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'inspection_disclosure',
    statutoryRequirement:
      'Under the Tamil Nadu Fire Service Act, 1985 and TNCDBR 2019, notified commercial and multi-storeyed market buildings require TNFRS Compliance Certificate / annual Fire Service Licence renewal.',
    officialGuidance:
      'Check Divisional Officer inspection records and MSB Panel compliance notes for large enclosed markets.',
    maintainerNote:
      'Verified official TNFRS portal.',
    limitationNotice:
      'Does not publish informal street bazaar electrical layouts or private stall wiring audits.',
  },
  {
    id: 'MFS-UP-UPFS-012',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Uttar Pradesh Fire & Emergency Services — Fire Safety NOC Portal',
    authorityLevel: 'state',
    category: 'fire_inspection_disclosure',
    recordTier: 'inspection_disclosure',
    workflowStages: ['disclosure_lookup', 'fire_inspection', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'extinguisher_access', 'hydrant_or_alarm', 'corrective_followup'],
    jurisdiction: {
      scope: 'state',
      state: 'Uttar Pradesh',
      district: 'All UP Districts',
      municipality: 'Urban Local Bodies & UP Mandi Parishad',
    },
    source: {
      title: 'Uttar Pradesh Fire Services Official Portal',
      issuingAuthority: 'Directorate of Fire & Emergency Services, Govt. of Uttar Pradesh',
      jurisdiction: 'Uttar Pradesh',
      url: 'https://upfireservice.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'inspection_disclosure',
    statutoryRequirement:
      'Under the Uttar Pradesh Fire Prevention and Fire Safety Act, 2005 and Rules, 2005, commercial and market complexes above prescribed thresholds require Fire Safety NOC and unobstructed access for fire tenders.',
    officialGuidance:
      'Verify district Chief Fire Officer (CFO) inspection status and retain application/grievance numbers on Jan Sunwai / Nivesh Mitra where applicable.',
    maintainerNote:
      'Verified official UP Fire Service portal.',
    limitationNotice:
      'Rural haats and open wholesale mandi sheds may fall under UP Mandi Parishad / Zila Panchayat maintenance rather than urban high-rise NOC rules.',
    nextRecordId: 'MFS-UP-JANS-013',
  },
  {
    id: 'MFS-UP-JANS-013',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'UP Jan Sunwai / IGRS Public Grievance Channel (Market Safety Follow-Up)',
    authorityLevel: 'state',
    category: 'grievance_submission_channel',
    recordTier: 'official_guidance',
    workflowStages: ['hazard_observation', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'unsafe_wiring', 'extinguisher_access', 'corrective_followup'],
    jurisdiction: {
      scope: 'state',
      state: 'Uttar Pradesh',
      district: 'District Magistrate / Municipal Commissioner / CFO Routing',
      municipality: null,
    },
    source: {
      title: 'UP Jansunwai (IGRS) Official Grievance Portal',
      issuingAuthority: 'Government of Uttar Pradesh',
      jurisdiction: 'Uttar Pradesh',
      url: 'https://jansunwai.up.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-27',
    },
    verificationStatus: 'verified',
    availabilityState: 'available',
    freshnessTier: 'grievance_channel',
    statutoryRequirement:
      'Jansunwai routes district-level municipal, fire-safety, and mandi safety grievances to District Magistrates, Municipal Commissioners, and Chief Fire Officers.',
    officialGuidance:
      'Use only after calling 112/101 for any active hazard; attach redacted passage/wiring photos and exact market block identifiers.',
    maintainerNote:
      'Verified official UP IGRS portal; Civic Help Setu prepares checklists locally and does not file grievances directly.',
    limitationNotice:
      'Not an emergency dispatch service.',
  },
  {
    id: 'MFS-DI-CEIG-014',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'District Electrical Inspectorate (CEIG) & Market Feeder Safety Audit Register',
    authorityLevel: 'district',
    category: 'electrical_safety_statute',
    recordTier: 'inspection_disclosure',
    workflowStages: ['electrical_audit', 'corrective_action_followup'],
    hazardScopes: ['unsafe_wiring', 'corrective_followup'],
    jurisdiction: {
      scope: 'district',
      state: 'All-India / Central',
      district: 'District Electrical Inspectorate (State-Specific)',
      municipality: null,
    },
    source: {
      title: 'Local District Electrical Inspection Register (Not Centrally Published)',
      issuingAuthority: 'State Chief Electrical Inspectorate / District Electrical Inspector',
      jurisdiction: 'District-level across States & UTs',
      url: null,
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-20',
    },
    verificationStatus: 'unavailable',
    availabilityState: 'unavailable',
    freshnessTier: 'corrective_order',
    statutoryRequirement:
      'Periodic electrical safety inspection certificates for market transformers, high-load feeders, and common distribution panels are issued at district/state electrical inspectorate level.',
    officialGuidance:
      'Check the market office notice board or request inspection details from the local DISCOM sub-division / State Electrical Inspectorate; do not assume a market passed electrical audit when online records are missing.',
    maintainerNote:
      'Marked unavailable centrally because district electrical inspection registers are not published in a unified national portal.',
    limitationNotice:
      'Unavailable online centrally; missing disclosure does not imply compliance or defect.',
  },
  {
    id: 'MFS-DI-DDMA-015',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'District Disaster Management Authority (DDMA) & Local Market Fire Drill Advisories',
    authorityLevel: 'district',
    category: 'district_emergency_coordination',
    recordTier: 'official_guidance',
    workflowStages: ['hazard_observation', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'extinguisher_access', 'corrective_followup'],
    jurisdiction: {
      scope: 'district',
      state: 'All-India / Central',
      district: 'District Magistrate / DDMA',
      municipality: null,
    },
    source: {
      title: 'National Disaster Management Authority (NDMA) Fire Safety Guidance',
      issuingAuthority: 'NDMA & District Disaster Management Authorities',
      jurisdiction: 'All India · District DDMA Coordination',
      url: 'https://ndma.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-26',
    },
    verificationStatus: 'partial',
    availabilityState: 'partial',
    freshnessTier: 'municipal_market_circular',
    statutoryRequirement:
      'Under the Disaster Management Act, 2005, District Collectors / DDMAs coordinate multi-agency market fire-hazard drives involving Fire Services, Municipal Enforcement, and Police/Traffic clearance.',
    officialGuidance:
      'Escalate recurring market lane encroachments or festival-season crowd/wiring hazards to the District Collector / DDMA office when single-agency follow-up stalls.',
    maintainerNote:
      'Links to national NDMA portal because individual district DDMA market inspection orders are published on separate district NIC sites.',
    limitationNotice:
      'District-specific market orders must be verified on the district NIC portal.',
  },
  {
    id: 'MFS-IN-MTAU-016',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Market Traders Association, Complex Custodian & Local DISCOM Feeder Desk',
    authorityLevel: 'institutional',
    category: 'market_custodian_boundary',
    recordTier: 'official_guidance',
    workflowStages: ['hazard_observation', 'fire_inspection', 'electrical_audit', 'corrective_action_followup'],
    hazardScopes: ['blocked_exits', 'unsafe_wiring', 'extinguisher_access', 'corrective_followup'],
    jurisdiction: {
      scope: 'institutional',
      state: 'All-India / Central',
      district: null,
      municipality: 'Market Complex / Cooperative Society / APMC Yard',
    },
    source: {
      title: 'Market Custodian & Association Maintenance Desk (Local Only — Not Centrally Listed)',
      issuingAuthority: 'Market Traders Association / Complex Management / APMC Yard Office',
      jurisdiction: 'On-site market premises',
      url: null,
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-20',
    },
    verificationStatus: 'unavailable',
    availabilityState: 'unavailable',
    freshnessTier: 'municipal_market_circular',
    statutoryRequirement:
      'Common corridor upkeep, unlocked exit management during business hours, common-area extinguisher servicing logs, and internal meter-room access sit with the market association, complex owner, or APMC custodian alongside statutory fire/electrical inspections.',
    officialGuidance:
      'Check the market notice board for the custodian office and DISCOM fault helpline; keep trader names and personal phone numbers out of Civic Help Setu drafts.',
    maintainerNote:
      'Intentionally marked unavailable centrally to avoid publishing unverified or personal phone numbers of market association office-bearers.',
    limitationNotice:
      'Market association notices are private/local maintenance actions and do not replace statutory Fire Service or CEIG inspections.',
  },
  {
    id: 'MFS-IN-STAL-017',
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'National Portal of India — State Municipal & Fire Service Link Index (Scheduled Re-Check)',
    authorityLevel: 'central',
    category: 'grievance_submission_channel',
    recordTier: 'official_guidance',
    workflowStages: ['disclosure_lookup'],
    hazardScopes: ['blocked_exits', 'unsafe_wiring', 'extinguisher_access', 'corrective_followup'],
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'National Portal of India (india.gov.in)',
      issuingAuthority: 'National Informatics Centre (NIC), Govt. of India',
      jurisdiction: 'All India · Directory Pointer',
      url: 'https://www.india.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-06-01',
    },
    verificationStatus: 'verified',
    availabilityState: 'partial',
    freshnessTier: 'grievance_channel',
    statutoryRequirement:
      'Directory pointer for locating State Government and Municipal portals across States and Union Territories not individually catalogued.',
    officialGuidance:
      'Verify any unlisted state fire directorate or municipal portal via india.gov.in; note the stale-source warning below when the verification window has elapsed.',
    maintainerNote:
      'Kept with an older verification timestamp to demonstrate automatic stale-record detection and warning banners.',
    limitationNotice:
      'General directory only; stale-source warning triggers once the 30-day review window expires until a maintainer re-verifies.',
  },
]);
