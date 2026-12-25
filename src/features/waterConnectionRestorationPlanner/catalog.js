/**
 * Reference catalog for Public Water Connection Application Rejection and
 * Road Restoration Follow-up Planner (Issue #5482).
 *
 * - All jurisdiction rules list explicit source verification dates and official HTTPS URLs.
 * - All sample cases use strictly synthetic, invented identifiers.
 * - No entry infers technical feasibility or guarantees connection approval.
 */

export const PLANNER_DISCLAIMER =
  'This workspace organizes case records and follow-up checklists only. It does NOT assess technical feasibility, confirm network capacity, verify live portal status, or guarantee water connection approval or road restoration completion.';

export const PRIVACY_NOTICE =
  'Household identifiers (address/door number, consumer ID, application number, phone, email, meter serial) and payment details (receipt/UTR reference, UPI ID, bank account, IFSC, card number) are redacted by default. Never enter Aadhaar numbers, OTPs, PINs, passwords, or full bank credentials.';

export const FRESHNESS_THRESHOLD_DAYS = 90;

export const ISSUE_TRACKS = [
  {
    id: 'connection_eligibility',
    label: 'Connection Eligibility & Application',
    shortLabel: 'Eligibility',
    description:
      'Application intake, property/occupancy evidence, service-area confirmation, tariff category, document deficiencies, and written rejection reasons.',
    ownerHint: 'Water utility / Revenue & Assessment division',
    badgeClass: 'wcp-track--eligibility',
  },
  {
    id: 'excavation',
    label: 'Road Excavation & Trenching',
    shortLabel: 'Excavation',
    description:
      'Road-cut permissions, trench scheduling, safety barricading, underground utility clearance, and contractor site handoff prior to restoration.',
    ownerHint: 'Municipal Roads / Engineering department & trenching contractor',
    badgeClass: 'wcp-track--excavation',
  },
  {
    id: 'reinstatement',
    label: 'Road Restoration & Reinstatement',
    shortLabel: 'Reinstatement',
    description:
      'Backfilling, compaction, patchwork or surface sealing, footpath/kerb repair, post-work sinking or potholes, debris clearance, and defect-liability follow-up.',
    ownerHint: 'Reinstatement contractor & Ward Engineering / Roads inspection team',
    badgeClass: 'wcp-track--reinstatement',
  },
  {
    id: 'service_activation',
    label: 'Service Activation & Metering',
    shortLabel: 'Activation',
    description:
      'Ferrule/service pipe connection, meter installation, initial reading record, pressure/flow check, consumer account activation, and billing start.',
    ownerHint: 'Water utility distribution / metering team',
    badgeClass: 'wcp-track--activation',
  },
];

export const TRACK_BY_ID = Object.freeze(
  Object.fromEntries(ISSUE_TRACKS.map((track) => [track.id, track]))
);

export const TRACK_STATUS_OPTIONS = [
  { id: 'not_started', label: 'Not started' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'delayed', label: 'Delayed / stalled' },
  { id: 'action_needed', label: 'Action needed' },
  { id: 'rejected', label: 'Rejected / objected' },
  { id: 'pending_handoff', label: 'Pending handoff' },
  { id: 'completed', label: 'Completed (resident-logged)' },
];

export const FEE_CATEGORIES = [
  {
    id: 'official_fee',
    label: 'Official Fee / Deposit',
    shortLabel: 'Official fee',
    description:
      'Charge published in an official utility or municipal fee schedule and payable directly to the authority with an official receipt.',
    trustNote: 'Requires matching official schedule version and payment receipt.',
    badgeClass: 'wcp-fee--official',
  },
  {
    id: 'contractor_quotation',
    label: 'Contractor Quotation',
    shortLabel: 'Contractor quote',
    description:
      'Estimate or work quotation from a licensed plumber or private contractor for internal/on-site plumbing or non-departmental works.',
    trustNote: 'Not an official government fee. Confirm scope and whether the authority requires it.',
    badgeClass: 'wcp-fee--quote',
  },
  {
    id: 'unverified_demand',
    label: 'Unverified Demand',
    shortLabel: 'Unverified demand',
    description:
      'Informal, verbal, or undocumented payment request without a matching published tariff order, demand note, or official receipt.',
    trustNote: 'Do not treat as payable until confirmed in writing by the official authority.',
    badgeClass: 'wcp-fee--unverified',
  },
];

export const FEE_CATEGORY_BY_ID = Object.freeze(
  Object.fromEntries(FEE_CATEGORIES.map((category) => [category.id, category]))
);

export const FEE_VERIFICATION_STATUSES = [
  { id: 'verified_official', label: 'Receipt matched to official schedule' },
  { id: 'pending_receipt', label: 'Awaiting official receipt / demand note' },
  { id: 'revised_schedule_mismatch', label: 'Schedule version mismatch — verify' },
  { id: 'disputed_unverified', label: 'Disputed / unverified request' },
  { id: 'private_quote', label: 'Private quotation (non-official)' },
];

export const DOCUMENT_STATUS_OPTIONS = [
  { id: 'requested', label: 'Requested' },
  { id: 'missing', label: 'Missing / incomplete' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'under_review', label: 'Under review' },
  { id: 'rejected', label: 'Returned / rejected' },
  { id: 'verified', label: 'Acknowledged as received' },
];

export const REJECTION_REASON_MODES = [
  { id: 'written_reason_given', label: 'Written reason provided' },
  { id: 'no_written_reason', label: 'No written reason provided' },
  { id: 'verbal_only', label: 'Verbal refusal / informal message only' },
  { id: 'unclear_code', label: 'Generic / unclear rejection code' },
];

export const ACTOR_TYPES = [
  { id: 'department', label: 'Municipal / Utility Department' },
  { id: 'contractor', label: 'Contractor / Vendor' },
];

export const HANDOFF_STATUS_OPTIONS = [
  { id: 'complete', label: 'Handover documented' },
  { id: 'incomplete', label: 'Incomplete handover (gaps open)' },
  { id: 'unacknowledged', label: 'Unacknowledged by receiving party' },
  { id: 'disputed', label: 'Responsibility disputed' },
];

export const MILESTONE_STATUS_OPTIONS = [
  { id: 'planned', label: 'Planned' },
  { id: 'completed', label: 'Completed' },
  { id: 'delayed', label: 'Delayed' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'returned', label: 'Returned for action' },
];

export const DAMAGE_SEVERITY_OPTIONS = [
  { id: 'none', label: 'No post-work road defect noted' },
  { id: 'minor', label: 'Minor patchwork unevenness / debris' },
  { id: 'moderate', label: 'Settling trench / loose gravel / water pooling' },
  { id: 'severe', label: 'Open pothole / collapsed patch / safety hazard' },
];

export const REQUIRED_APPLICATION_DOCS = [
  'Official application acknowledgement copy (store redacted ref)',
  'Property ownership, tenancy, or occupancy document (as specified by local rules)',
  'Identity proof checklist item (confirm accepted list; do not upload ID numbers here)',
  'Site sketch / locality note (without publishing full address)',
  'Existing tax or utility receipt if required by the local authority',
  'Plumber / internal line readiness declaration (if mandated by local rules)',
];

/**
 * Jurisdiction rule packs and official appeal/grievance routes.
 * URLs reference real official .gov.in portals already cataloged in this repository.
 * Every rule pack lists published/effective and last-verified dates explicitly.
 */
export const JURISDICTION_RULES = [
  {
    id: 'general_india',
    name: 'General / Other Indian Local Body',
    state: 'India (confirm local state rules)',
    waterAuthority: 'Local Municipal Body / State Water Supply Board',
    roadAuthority: 'Municipal Roads / Public Works Department',
    activeFeeSchedule: {
      version: 'LOCAL-VERIFY-REQUIRED',
      effectiveDate: null,
      label: 'Confirm current local fee schedule directly with your utility',
      summary:
        'Fee amounts and deposit slabs vary by municipality, pipe size, and consumer category. Never rely on unverified verbal quotes.',
    },
    previousFeeSchedules: [],
    rules: [
      {
        id: 'gen-elig-rule',
        track: 'connection_eligibility',
        title: 'National service discovery & official portal lookup',
        authority: 'National Government Services Portal',
        summary:
          'Locate the official state or municipal water connection portal, required document list, and citizen charter before paying or appealing.',
        sourceUrl: 'https://services.india.gov.in/',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
      {
        id: 'gen-water-rule',
        track: 'service_activation',
        title: 'Ministry of Jal Shakti — water supply reference',
        authority: 'Department of Drinking Water and Sanitation',
        summary:
          'Use as a central reference directory while confirming local distribution, metering, and activation rules with the city or panchayat water utility.',
        sourceUrl: 'https://jalshakti-ddws.gov.in/',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
      {
        id: 'gen-road-rule',
        track: 'reinstatement',
        title: 'Separate road-cut restoration verification',
        authority: 'Local Municipal Roads / Engineering Department',
        summary:
          'Road excavation permissions and surface reinstatement standards are typically governed separately from water connection eligibility. Confirm which department holds defect-liability oversight.',
        sourceUrl: 'https://www.india.gov.in/',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
    ],
    routes: [
      {
        id: 'gen-grievance',
        track: 'connection_eligibility',
        stage: 'Appeal / escalation',
        label: 'Central Public Grievance Portal (CPGRAMS)',
        authority: 'DARPG (for covered central/escalated matters; confirm local state portal first)',
        url: 'https://pgportal.gov.in/',
        notes: 'Check whether your state or municipal authority has a dedicated first-tier grievance portal first.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'gen-portal-lookup',
        track: 'excavation',
        stage: 'Local route lookup',
        label: 'Find Municipal Road / Utility Grievance Portal',
        authority: 'India.gov.in / Services Directory',
        url: 'https://services.india.gov.in/',
        notes: 'Locate the municipal engineering or road-cut grievance channel for your city.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'gen-reinstatement-lookup',
        track: 'reinstatement',
        stage: 'Road defect follow-up',
        label: 'Central Public Grievance Portal (fallback lookup)',
        authority: 'DARPG / State Portal Directory',
        url: 'https://www.india.gov.in/',
        notes: 'File post-work road damage with your city municipal engineering department using your redacted photo checklist.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'gen-activation-lookup',
        track: 'service_activation',
        stage: 'Activation follow-up',
        label: 'Jal Shakti Reference Directory',
        authority: 'Ministry of Jal Shakti',
        url: 'https://jalshakti-ddws.gov.in/',
        notes: 'Confirm metering and activation escalation with your serving water board.',
        lastVerified: '2026-12-25',
      },
    ],
  },
  {
    id: 'mumbai_bmc',
    name: 'Mumbai · Brihanmumbai Municipal Corporation (BMC)',
    state: 'Maharashtra',
    waterAuthority: 'BMC Hydraulic Engineer (HE) Department',
    roadAuthority: 'BMC Roads & Traffic / Ward Maintenance Department',
    activeFeeSchedule: {
      version: 'BMC-HE-2026-R2',
      effectiveDate: '2026-04-01',
      label: 'Revised HE Schedule (verify live circular on portal.mcgm.gov.in)',
      summary:
        'Illustrative reference version tag representing a revised schedule effective 2026-04-01. Always verify exact fee slabs on the official BMC circular.',
    },
    previousFeeSchedules: [
      {
        version: 'BMC-HE-2024-R1',
        effectiveDate: '2024-04-01',
        supersededOn: '2026-03-31',
        label: 'Prior HE Schedule (superseded reference tag)',
      },
    ],
    rules: [
      {
        id: 'bmc-trench',
        track: 'excavation',
        title: 'Comprehensive Trench Policy Guidelines · page 59',
        authority: 'Brihanmumbai Municipal Corporation',
        summary:
          'Documents recording the agency, permit dates, and trench completion milestones before the reinstatement stage begins.',
        sourceUrl:
          'https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Public%20Relation%20Officer/Press%20Release/Comprehensive%20Trench%20Policy%20Guidelines%20dtd.18.05.2023.pdf#page=59',
        publishedDate: '2023-05-18',
        lastVerified: '2026-12-25',
      },
      {
        id: 'bmc-complaints',
        track: 'reinstatement',
        title: 'General procedure for handling civic complaints · page 3',
        authority: 'Brihanmumbai Municipal Corporation',
        summary:
          'Civic complaints (including road surface defects and incomplete reinstatement) are accepted via helpline 1916 and the municipal portal for ward routing.',
        sourceUrl:
          'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
      {
        id: 'bmc-water-portal',
        track: 'connection_eligibility',
        title: 'BMC Citizen Services & Fee Circulars',
        authority: 'Brihanmumbai Municipal Corporation',
        summary:
          'Confirm current water connection eligibility checklists, written refusal reasons, and active fee schedule circulars directly with the ward HE office.',
        sourceUrl: 'https://portal.mcgm.gov.in/',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
    ],
    routes: [
      {
        id: 'bmc-route-elig',
        track: 'connection_eligibility',
        stage: 'Application / grievance',
        label: 'BMC Complaints Portal',
        authority: 'BMC',
        url: 'https://portal.mcgm.gov.in/complaints',
        notes: 'Use to lodge a grievance for delayed applications or missing written rejection reasons; keep reference private.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'bmc-route-excav',
        track: 'excavation',
        stage: 'Trench policy & status',
        label: 'BMC Comprehensive Trench Policy Guidelines',
        authority: 'BMC',
        url: 'https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Public%20Relation%20Officer/Press%20Release/Comprehensive%20Trench%20Policy%20Guidelines%20dtd.18.05.2023.pdf#page=59',
        notes: 'Ask the ward office which trench permit amendments and agency handoff records apply.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'bmc-route-reinst',
        track: 'reinstatement',
        stage: 'Complaint status check',
        label: 'MyBMC · Check Status of Complaint',
        authority: 'BMC',
        url: 'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
        notes: 'Also reachable via helpline 1916. Request a fresh ward inspection if reinstatement settles or cracks.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'bmc-route-act',
        track: 'service_activation',
        stage: 'Escalation',
        label: 'BMC Portal — Ward Water Office Escalation',
        authority: 'BMC Hydraulic Engineer Department',
        url: 'https://portal.mcgm.gov.in/',
        notes: 'Request written confirmation of meter installation date, initial reading, and consumer account activation.',
        lastVerified: '2026-12-25',
      },
    ],
  },
  {
    id: 'chennai_cmwssb_gcc',
    name: 'Chennai · CMWSSB & Greater Chennai Corporation (GCC)',
    state: 'Tamil Nadu',
    waterAuthority: 'Chennai Metropolitan Water Supply & Sewerage Board (CMWSSB)',
    roadAuthority: 'Greater Chennai Corporation (GCC) Works / Bus Route Roads',
    activeFeeSchedule: {
      version: 'CMWSSB-2026-R1',
      effectiveDate: '2026-01-01',
      label: 'Current CMWSSB tariff reference tag (verify on cmwssb.tn.gov.in)',
      summary:
        'Confirm exact connection charges, road-cut deposit requirements, and effective dates from CMWSSB before paying.',
    },
    previousFeeSchedules: [
      {
        version: 'CMWSSB-2024-R1',
        effectiveDate: '2024-01-01',
        supersededOn: '2025-12-31',
        label: 'Prior CMWSSB schedule reference tag',
      },
    ],
    rules: [
      {
        id: 'gcc-roadcut-sop',
        track: 'reinstatement',
        title: 'GCC Road Cut Restoration — Standard Operating Procedure',
        authority: 'Greater Chennai Corporation',
        summary:
          'Describes a permitted work period and upload of site photos and completion certificate by the service provider before closing road-cut works.',
        sourceUrl: 'https://chennaicorporation.gov.in/gcc/SOP/Roadcut_SOP.pdf',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
      {
        id: 'cmwssb-area',
        track: 'connection_eligibility',
        title: 'CMWSSB Area Offices & Contact Directory',
        authority: 'CMWSSB',
        summary:
          'Confirm the serving area office for new water connection eligibility, document clarification, and written rejection orders.',
        sourceUrl: 'https://cmwssb.tn.gov.in/area-offices',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
      {
        id: 'gcc-citizen-services',
        track: 'excavation',
        title: 'GCC Citizen Services Directory',
        authority: 'Greater Chennai Corporation',
        summary:
          'Check municipal road-cut coordination and zonal office contact channels separately from CMWSSB water connection status.',
        sourceUrl: 'https://chennaicorporation.gov.in/gcc/citizen-services/',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
    ],
    routes: [
      {
        id: 'ch-route-elig',
        track: 'connection_eligibility',
        stage: 'Utility grievance',
        label: 'CMWSSB Grievance Portal',
        authority: 'CMWSSB',
        url: 'https://cmwssb.tn.gov.in/grievance',
        notes: 'Raise delayed connection approvals or requests for written rejection reasons.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'ch-route-excav',
        track: 'excavation',
        stage: 'Register road-cut complaint',
        label: 'GCC Public Grievance Registration',
        authority: 'Greater Chennai Corporation',
        url: 'https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do',
        notes: 'Report unsafe open trenches or uncoordinated road cuts; keep the complaint number private.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'ch-route-reinst',
        track: 'reinstatement',
        stage: 'Track road restoration',
        label: 'GCC Public Grievance Redressal System (1913)',
        authority: 'Greater Chennai Corporation',
        url: 'https://erp.chennaicorporation.gov.in/pgr/',
        notes: 'Track restoration follow-up or link repeat road damage to an earlier closed request.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'ch-route-act',
        track: 'service_activation',
        stage: 'Contact utility',
        label: 'CMWSSB Contact & Dial-for-Water Info',
        authority: 'CMWSSB',
        url: 'https://cmwssb.tn.gov.in/contact-us',
        notes: 'Escalate meter installation and activation delays with your area office.',
        lastVerified: '2026-12-25',
      },
    ],
  },
  {
    id: 'bengaluru_bwssb_bbmp',
    name: 'Bengaluru · BWSSB & BBMP',
    state: 'Karnataka',
    waterAuthority: 'Bangalore Water Supply and Sewerage Board (BWSSB)',
    roadAuthority: 'Bruhat Bengaluru Mahanagara Palike (BBMP) Road Infrastructure',
    activeFeeSchedule: {
      version: 'BWSSB-2026-R1',
      effectiveDate: '2026-04-01',
      label: 'Current BWSSB tariff notice tag (verify on bwssb.karnataka.gov.in)',
      summary:
        'Check published pro-rata charges, sanitary/water fees, and road-cutting charges directly against the latest official tariff notification.',
    },
    previousFeeSchedules: [
      {
        version: 'BWSSB-2023-R1',
        effectiveDate: '2023-04-01',
        supersededOn: '2026-03-31',
        label: 'Prior BWSSB schedule reference tag',
      },
    ],
    rules: [
      {
        id: 'bwssb-tariff',
        track: 'connection_eligibility',
        title: 'BWSSB Tariff Notification Portal',
        authority: 'BWSSB',
        summary:
          'Verify official tariff orders and confirm which schedule version applies to your application date before paying revised demands.',
        sourceUrl: 'https://bwssb.karnataka.gov.in/tariff-notification',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
      {
        id: 'bwssb-subdiv',
        track: 'service_activation',
        title: 'BWSSB Sub-Divisions Directory',
        authority: 'BWSSB',
        summary:
          'Confirm the serving sub-division office responsible for site inspection, ferrule connection, and meter activation.',
        sourceUrl: 'https://bwssb.karnataka.gov.in/sub-divisions',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
    ],
    routes: [
      {
        id: 'blr-route-elig',
        track: 'connection_eligibility',
        stage: 'Sub-division review',
        label: 'BWSSB Sub-Divisions & Helpline',
        authority: 'BWSSB',
        url: 'https://bwssb.karnataka.gov.in/helpline',
        notes: 'Ask for the written order if an application is returned or rejected.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'blr-route-reinst',
        track: 'reinstatement',
        stage: 'Road defect escalation',
        label: 'BWSSB Helpline / BBMP Coordination Check',
        authority: 'BWSSB / BBMP',
        url: 'https://bwssb.karnataka.gov.in/war-room',
        notes: 'Confirm whether BWSSB or BBMP Roads owns the reinstatement work order for the cut stretch.',
        lastVerified: '2026-12-25',
      },
    ],
  },
  {
    id: 'delhi_djb',
    name: 'Delhi · Delhi Jal Board (DJB)',
    state: 'NCT of Delhi',
    waterAuthority: 'Delhi Jal Board (DJB)',
    roadAuthority: 'MCD / PWD / Local Land-Owning Agency (verify stretch)',
    activeFeeSchedule: {
      version: 'DJB-2026-R1',
      effectiveDate: '2026-04-01',
      label: 'Current DJB citizen charter / tariff reference (verify online)',
      summary:
        'Confirm applicable infrastructure, development, and meter charges with the serving DJB Zonal Revenue Office (ZRO).',
    },
    previousFeeSchedules: [
      {
        version: 'DJB-2024-R1',
        effectiveDate: '2024-04-01',
        supersededOn: '2026-03-31',
        label: 'Prior DJB schedule reference tag',
      },
    ],
    rules: [
      {
        id: 'djb-charter',
        track: 'connection_eligibility',
        title: 'DJB Water Supply Citizen Charter',
        authority: 'Delhi Jal Board',
        summary:
          'Check published timelines, required documents, and grievance channels for new connections and activation follow-up.',
        sourceUrl: 'https://delhijalboard.delhi.gov.in/water-supply-citizen-charter',
        publishedDate: null,
        lastVerified: '2026-12-25',
      },
    ],
    routes: [
      {
        id: 'djb-route-elig',
        track: 'connection_eligibility',
        stage: 'Utility grievance',
        label: 'Delhi Jal Board Grievance Portal',
        authority: 'Delhi Jal Board',
        url: 'https://delhijalboard.delhi.gov.in/grievance',
        notes: 'Use to follow up on stalled new connection requests or unstated rejection reasons.',
        lastVerified: '2026-12-25',
      },
      {
        id: 'djb-route-act',
        track: 'service_activation',
        stage: 'Contact utility',
        label: 'DJB Contact Us / ZRO Lookup',
        authority: 'Delhi Jal Board',
        url: 'https://delhijalboard.delhi.gov.in/contact-us',
        notes: 'Request written confirmation of ferrule release and initial meter reading.',
        lastVerified: '2026-12-25',
      },
    ],
  },
];

export const JURISDICTION_BY_ID = Object.freeze(
  Object.fromEntries(JURISDICTION_RULES.map((entry) => [entry.id, entry]))
);

/**
 * Create a clean blank case structure.
 */
export function createBlankCase(jurisdictionId = 'general_india') {
  const jurisdiction = JURISDICTION_BY_ID[jurisdictionId] || JURISDICTION_RULES[0];
  return {
    id: `case-${Date.now().toString(36)}`,
    title: 'New Water Connection Follow-up Case',
    jurisdictionId: jurisdiction.id,
    localityLabel: '',
    householdRef: '',
    applicationRef: '',
    consumerRef: '',
    propertyCategory: 'Residential (single household)',
    appliedDate: '',
    caseNotes: '',
    trackStatuses: {
      connection_eligibility: 'not_started',
      excavation: 'not_started',
      reinstatement: 'not_started',
      service_activation: 'not_started',
    },
    actors: [
      {
        id: 'actor-water-dept',
        name: jurisdiction.waterAuthority,
        type: 'department',
        role: 'Water connection review & metering',
        tracks: ['connection_eligibility', 'service_activation'],
        referenceChannel: 'Official zonal/ward office',
      },
      {
        id: 'actor-roads-dept',
        name: jurisdiction.roadAuthority,
        type: 'department',
        role: 'Road-cut permit & reinstatement oversight',
        tracks: ['excavation', 'reinstatement'],
        referenceChannel: 'Municipal engineering / ward office',
      },
    ],
    handoffs: [],
    milestones: [],
    documents: [],
    inspections: [],
    rejections: [],
    fees: [],
    customSources: [],
    checkedEvidenceIds: [],
  };
}

/**
 * Five realistic synthetic sample scenarios matching every test scenario
 * requested in Issue #5482. All identifiers are invented placeholders.
 */
export const SAMPLE_SCENARIOS = [
  {
    id: 'incomplete_application',
    label: 'Incomplete Application',
    shortTag: 'Missing docs',
    description:
      'Application stalled because required occupancy proof and site sketch are missing or returned without acknowledgement.',
    data: {
      id: 'sample-incomplete-01',
      title: 'Delayed New Connection — Missing Documents (Synthetic)',
      jurisdictionId: 'general_india',
      localityLabel: 'Ward 14 — Example Colony (synthetic)',
      householdRef: 'Door No. 42-B, Example Lane',
      applicationRef: 'APP-2026-009841',
      consumerRef: '',
      propertyCategory: 'Residential (single household)',
      appliedDate: '2026-11-10',
      caseNotes:
        'Synthetic scenario demonstrating an incomplete water connection file. Does not infer approval or feasibility.',
      trackStatuses: {
        connection_eligibility: 'action_needed',
        excavation: 'not_started',
        reinstatement: 'not_started',
        service_activation: 'not_started',
      },
      actors: [
        {
          id: 'act-water-1',
          name: 'Municipal Water Supply Division',
          type: 'department',
          role: 'Application intake & document scrutiny',
          tracks: ['connection_eligibility', 'service_activation'],
          referenceChannel: 'Ward intake counter',
        },
      ],
      handoffs: [],
      milestones: [
        {
          id: 'ms-1',
          date: '2026-11-10',
          track: 'connection_eligibility',
          actorId: 'act-water-1',
          title: 'Initial online application drafted',
          status: 'completed',
          reference: 'ACK-SYN-1110',
          notes: 'Submitted preliminary details through local portal.',
        },
        {
          id: 'ms-2',
          date: '2026-11-19',
          track: 'connection_eligibility',
          actorId: 'act-water-1',
          title: 'Application placed on hold for deficiencies',
          status: 'returned',
          reference: 'HOLD-SYN-1119',
          notes: 'Deficiency memo lists two missing attachments.',
        },
      ],
      documents: [
        {
          id: 'doc-1',
          track: 'connection_eligibility',
          name: 'Occupancy / tenancy proof',
          requestedBy: 'Municipal Water Supply Division',
          requestedDate: '2026-11-19',
          dueDate: '2026-12-10',
          submittedDate: '',
          status: 'missing',
          notes: 'Need to confirm whether municipal tax receipt or registered lease copy is accepted.',
        },
        {
          id: 'doc-2',
          track: 'connection_eligibility',
          name: 'Site layout sketch',
          requestedBy: 'Municipal Water Supply Division',
          requestedDate: '2026-11-19',
          dueDate: '2026-12-10',
          submittedDate: '',
          status: 'requested',
          notes: 'Sketch must avoid personal IDs; mark main road distance only if requested by authority.',
        },
        {
          id: 'doc-3',
          track: 'connection_eligibility',
          name: 'Application acknowledgement copy',
          requestedBy: 'Resident file',
          requestedDate: '2026-11-10',
          dueDate: '',
          submittedDate: '2026-11-10',
          status: 'verified',
          notes: 'Retained offline with redacted reference.',
        },
      ],
      inspections: [],
      rejections: [],
      fees: [
        {
          id: 'fee-1',
          track: 'connection_eligibility',
          category: 'official_fee',
          label: 'Application scrutiny fee',
          amount: 250,
          payee: 'Municipal Water Supply Division',
          scheduleVersion: 'LOCAL-VERIFY-REQUIRED',
          date: '2026-11-10',
          receiptRef: 'RCPT-2026-88421',
          paymentMethod: 'UPI demo-user@okaxis',
          verificationStatus: 'pending_receipt',
          notes: 'Awaiting downloadable stamped receipt copy from the portal.',
        },
      ],
      customSources: [],
      checkedEvidenceIds: [],
    },
  },
  {
    id: 'no_written_reason',
    label: 'No Written Rejection Reason',
    shortTag: 'Verbal refusal',
    description:
      'Portal shows "Rejected" or staff gave a verbal refusal without any written speaking order or policy citation.',
    data: {
      id: 'sample-no-reason-02',
      title: 'Rejected Without Written Reason (Synthetic)',
      jurisdictionId: 'chennai_cmwssb_gcc',
      localityLabel: 'Area IX — Example Street (synthetic)',
      householdRef: 'Flat 3A, Sample Residency',
      applicationRef: 'CMW-2026-441092',
      consumerRef: '',
      propertyCategory: 'Residential (apartment unit)',
      appliedDate: '2026-10-18',
      caseNotes:
        'Resident was told verbally that the connection cannot proceed, with no written rejection notice uploaded.',
      trackStatuses: {
        connection_eligibility: 'rejected',
        excavation: 'not_started',
        reinstatement: 'not_started',
        service_activation: 'not_started',
      },
      actors: [
        {
          id: 'act-cmwssb',
          name: 'CMWSSB Area Office',
          type: 'department',
          role: 'Eligibility review & written orders',
          tracks: ['connection_eligibility', 'service_activation'],
          referenceChannel: 'CMWSSB Area Office / Grievance Portal',
        },
      ],
      handoffs: [],
      milestones: [
        {
          id: 'ms-nr-1',
          date: '2026-10-18',
          track: 'connection_eligibility',
          actorId: 'act-cmwssb',
          title: 'Connection application submitted',
          status: 'completed',
          reference: 'ACK-NR-1018',
          notes: 'All initial forms uploaded.',
        },
        {
          id: 'ms-nr-2',
          date: '2026-11-28',
          track: 'connection_eligibility',
          actorId: 'act-cmwssb',
          title: 'Portal marked status as Rejected (blank remark)',
          status: 'blocked',
          reference: 'STS-NR-1128',
          notes: 'No downloadable order attached to portal entry.',
        },
      ],
      documents: [
        {
          id: 'doc-nr-1',
          track: 'connection_eligibility',
          name: 'Ownership / tax assessment extract',
          requestedBy: 'CMWSSB Area Office',
          requestedDate: '2026-10-18',
          dueDate: '',
          submittedDate: '2026-10-18',
          status: 'submitted',
          notes: 'Submitted at intake.',
        },
      ],
      inspections: [
        {
          id: 'insp-nr-1',
          date: '2026-11-09',
          track: 'connection_eligibility',
          actorId: 'act-cmwssb',
          inspectorRole: 'Area depot visit',
          observation: 'Staff inspected frontage briefly and indicated verbally that file would be rejected. No signed sheet given.',
          damageSeverity: 'none',
          followUpAction: 'Request signed written inspection remark and speaking order.',
          evidenceTag: 'Visit date notebook entry',
        },
      ],
      rejections: [
        {
          id: 'rej-nr-1',
          date: '2026-11-28',
          track: 'connection_eligibility',
          authority: 'CMWSSB Area Office',
          reasonMode: 'no_written_reason',
          statedReason: 'Verbal comment only; portal rejection field is blank.',
          policyCited: '',
          appealDeadline: '2026-12-28',
          writtenOrderRequested: false,
          notes: 'Need to formally request a written speaking order with rule citation.',
        },
      ],
      fees: [
        {
          id: 'fee-nr-1',
          track: 'connection_eligibility',
          category: 'official_fee',
          label: 'Initial registration fee',
          amount: 500,
          payee: 'CMWSSB',
          scheduleVersion: 'CMWSSB-2026-R1',
          date: '2026-10-18',
          receiptRef: 'UTR-991002384712',
          paymentMethod: 'Netbanking Acct ****7821',
          verificationStatus: 'verified_official',
          notes: 'Official receipt saved offline.',
        },
        {
          id: 'fee-nr-2',
          track: 'connection_eligibility',
          category: 'unverified_demand',
          label: 'Informal "clearance" demand reported by visitor',
          amount: 2500,
          payee: 'Unnamed intermediary',
          scheduleVersion: 'NONE',
          date: '2026-11-09',
          receiptRef: '',
          paymentMethod: 'Cash requested',
          verificationStatus: 'disputed_unverified',
          notes: 'No demand note or official schedule supports this amount. Do not pay unverified requests.',
        },
      ],
      customSources: [],
      checkedEvidenceIds: [],
    },
  },
  {
    id: 'road_damage_after_work',
    label: 'Road Damage After Work',
    shortTag: 'Post-work defect',
    description:
      'Water connection was approved and dug, but trench settled into a pothole with loose debris and unfinished surface sealing.',
    data: {
      id: 'sample-road-damage-03',
      title: 'Post-Work Road Settling & Incomplete Patch (Synthetic)',
      jurisdictionId: 'chennai_cmwssb_gcc',
      localityLabel: 'Zone 10 — Sample Cross Road (synthetic)',
      householdRef: 'House 17, Example Avenue',
      applicationRef: 'CMW-2026-512004',
      consumerRef: 'CON-88342019',
      propertyCategory: 'Residential (independent house)',
      appliedDate: '2026-09-05',
      caseNotes:
        'Eligibility is closed; current issue is strictly incomplete road reinstatement and pending meter activation.',
      trackStatuses: {
        connection_eligibility: 'completed',
        excavation: 'completed',
        reinstatement: 'action_needed',
        service_activation: 'delayed',
      },
      actors: [
        {
          id: 'act-rd-water',
          name: 'CMWSSB Area Office',
          type: 'department',
          role: 'Water line tapping & meter activation',
          tracks: ['connection_eligibility', 'service_activation'],
          referenceChannel: 'CMWSSB Portal',
        },
        {
          id: 'act-rd-gcc',
          name: 'Greater Chennai Corporation — Zonal Engineering',
          type: 'department',
          role: 'Road-cut permit & reinstatement sign-off',
          tracks: ['excavation', 'reinstatement'],
          referenceChannel: 'GCC PGR / 1913',
        },
        {
          id: 'act-rd-contractor',
          name: 'Example Civil Patchworks Pvt Ltd (synthetic)',
          type: 'contractor',
          role: 'Temporary backfill & road surface restoration',
          tracks: ['reinstatement'],
          referenceChannel: 'Work order via GCC Zonal office',
        },
      ],
      handoffs: [
        {
          id: 'ho-rd-1',
          date: '2026-10-14',
          track: 'reinstatement',
          fromActorId: 'act-rd-water',
          toActorId: 'act-rd-gcc',
          status: 'complete',
          handoverDocRef: 'HO-RD-1014',
          openItems: 'Surface restoration & photo completion upload pending.',
          notes: 'Pipe laid and backfilled temporarily before handover.',
        },
      ],
      milestones: [
        {
          id: 'ms-rd-1',
          date: '2026-10-08',
          track: 'excavation',
          actorId: 'act-rd-water',
          title: 'Road trench excavated for ferrule connection',
          status: 'completed',
          reference: 'CUT-SYN-1008',
          notes: 'Trench opened across half carriageway.',
        },
        {
          id: 'ms-rd-2',
          date: '2026-10-14',
          track: 'reinstatement',
          actorId: 'act-rd-contractor',
          title: 'Loose gravel backfill placed (no sealing)',
          status: 'delayed',
          reference: 'PAT-SYN-1014',
          notes: 'Permanent bituminous patch still pending.',
        },
        {
          id: 'ms-rd-3',
          date: '2026-12-01',
          track: 'service_activation',
          actorId: 'act-rd-water',
          title: 'Meter installation & flow activation pending',
          status: 'delayed',
          reference: 'MTR-PENDING-03',
          notes: 'No initial meter reading slip received yet.',
        },
      ],
      documents: [
        {
          id: 'doc-rd-1',
          track: 'reinstatement',
          name: 'Completion certificate / before-after photos',
          requestedBy: 'Resident follow-up',
          requestedDate: '2026-11-20',
          dueDate: '2026-12-20',
          submittedDate: '',
          status: 'missing',
          notes: 'SOP calls for service provider to upload completion record.',
        },
      ],
      inspections: [
        {
          id: 'insp-rd-1',
          date: '2026-12-05',
          track: 'reinstatement',
          actorId: 'act-rd-gcc',
          inspectorRole: 'Resident observation',
          observation: 'Trench settled ~12 cm after rain, leaving an open pothole and loose aggregate across footpath edge.',
          damageSeverity: 'severe',
          followUpAction: 'Request urgent barricading, compaction check, and permanent surface reinstatement.',
          evidenceTag: 'Dated wide-angle photos (no faces/plates)',
        },
      ],
      rejections: [],
      fees: [
        {
          id: 'fee-rd-1',
          track: 'reinstatement',
          category: 'official_fee',
          label: 'Official road-cut restoration deposit',
          amount: 4200,
          payee: 'CMWSSB / GCC Treasury',
          scheduleVersion: 'CMWSSB-2026-R1',
          date: '2026-09-25',
          receiptRef: 'RCPT-RC-77312',
          paymentMethod: 'Portal NEFT',
          verificationStatus: 'verified_official',
          notes: 'Road-cut charge paid officially; separate from private plumber work.',
        },
        {
          id: 'fee-rd-2',
          track: 'service_activation',
          category: 'contractor_quotation',
          label: 'Licensed plumber internal pipe quotation',
          amount: 3600,
          payee: 'Local Plumber Works (synthetic)',
          scheduleVersion: 'PRIVATE-QUOTE',
          date: '2026-09-29',
          receiptRef: 'QT-PLM-104',
          paymentMethod: 'Bank transfer (optional private)',
          verificationStatus: 'private_quote',
          notes: 'Private internal plumbing quotation; not a government fee.',
        },
      ],
      customSources: [],
      checkedEvidenceIds: [],
    },
  },
  {
    id: 'contractor_handoff',
    label: 'Multi-Department Contractor Handoff',
    shortTag: 'Handoff gap',
    description:
      'Two departments and two contractors involved — trenching completed by Contractor A, but reinstatement Contractor B disputes handover.',
    data: {
      id: 'sample-handoff-04',
      title: 'Unclear Handoff Between Trenching & Restoration Contractors (Synthetic)',
      jurisdictionId: 'mumbai_bmc',
      localityLabel: 'K/West Ward — Example Cross Lane (synthetic)',
      householdRef: 'Plot 8, Sample CHS',
      applicationRef: 'BMC-HE-2026-667312',
      consumerRef: '',
      propertyCategory: 'Residential (housing society)',
      appliedDate: '2026-09-12',
      caseNotes:
        'Trenching Contractor A closed its ticket, while Reinstatement Contractor B says no signed handover memo was issued.',
      trackStatuses: {
        connection_eligibility: 'completed',
        excavation: 'completed',
        reinstatement: 'pending_handoff',
        service_activation: 'in_progress',
      },
      actors: [
        {
          id: 'act-ho-he',
          name: 'BMC Hydraulic Engineer (HE) Department',
          type: 'department',
          role: 'Water connection sanction & meter release',
          tracks: ['connection_eligibility', 'service_activation'],
          referenceChannel: 'Ward HE Office',
        },
        {
          id: 'act-ho-roads',
          name: 'BMC Roads & Traffic Department',
          type: 'department',
          role: 'Trench permit & reinstatement supervision',
          tracks: ['excavation', 'reinstatement'],
          referenceChannel: 'MyBMC / 1916',
        },
        {
          id: 'act-ho-c1',
          name: 'Contractor A — Pipe & Trench Works (synthetic)',
          type: 'contractor',
          role: 'Excavation & service pipe laying',
          tracks: ['excavation'],
          referenceChannel: 'HE Work Order Ref',
        },
        {
          id: 'act-ho-c2',
          name: 'Contractor B — Asphalt Reinstatement Co (synthetic)',
          type: 'contractor',
          role: 'Surface compaction & asphalt sealing',
          tracks: ['reinstatement'],
          referenceChannel: 'Roads Dept Work Order Ref',
        },
      ],
      handoffs: [
        {
          id: 'ho-c1-c2',
          date: '2026-11-18',
          track: 'reinstatement',
          fromActorId: 'act-ho-c1',
          toActorId: 'act-ho-c2',
          status: 'disputed',
          handoverDocRef: '',
          openItems: 'No joint compaction sign-off; trench edges not saw-cut before handover.',
          notes: 'Contractor B states trench depth/width differs from permit sheet. Ward engineer confirmation requested.',
        },
        {
          id: 'ho-he-roads',
          date: '2026-11-22',
          track: 'excavation',
          fromActorId: 'act-ho-he',
          toActorId: 'act-ho-roads',
          status: 'incomplete',
          handoverDocRef: 'INT-MEMO-DRAFT',
          openItems: 'Actual trench completion date missing from joint record.',
          notes: 'Pending formal countersignature.',
        },
      ],
      milestones: [
        {
          id: 'ms-ho-1',
          date: '2026-11-15',
          track: 'excavation',
          actorId: 'act-ho-c1',
          title: 'Trenching & main pipe tapping completed by Contractor A',
          status: 'completed',
          reference: 'TRN-SYN-1115',
          notes: 'Temporary metal plate removed after pipe test.',
        },
        {
          id: 'ms-ho-2',
          date: '2026-11-22',
          track: 'reinstatement',
          actorId: 'act-ho-c2',
          title: 'Reinstatement on hold pending handover sign-off',
          status: 'blocked',
          reference: 'RNS-HOLD-1122',
          notes: 'Open gravel patch causing uneven footing.',
        },
      ],
      documents: [
        {
          id: 'doc-ho-1',
          track: 'excavation',
          name: 'Trench permit & completion date memo',
          requestedBy: 'BMC Roads & Traffic Department',
          requestedDate: '2026-11-18',
          dueDate: '2026-12-05',
          submittedDate: '',
          status: 'missing',
          notes: 'Needed to confirm which contractor holds responsibility.',
        },
      ],
      inspections: [
        {
          id: 'insp-ho-1',
          date: '2026-11-29',
          track: 'reinstatement',
          actorId: 'act-ho-roads',
          inspectorRole: 'Ward resident log',
          observation: 'Unsealed trench seam along kerbside; debris piled beside storm grate.',
          damageSeverity: 'moderate',
          followUpAction: 'Ask ward engineer to log formal handoff date between Contractor A and Contractor B.',
          evidenceTag: 'Joint site photo reference',
        },
      ],
      rejections: [],
      fees: [
        {
          id: 'fee-ho-1',
          track: 'excavation',
          category: 'official_fee',
          label: 'Road-cut / trenching deposit',
          amount: 12500,
          payee: 'BMC Treasury',
          scheduleVersion: 'BMC-HE-2026-R2',
          date: '2026-10-02',
          receiptRef: 'BMC-RCPT-449012',
          paymentMethod: 'Online Challan',
          verificationStatus: 'verified_official',
          notes: 'Matches active reference schedule tag.',
        },
      ],
      customSources: [],
      checkedEvidenceIds: [],
    },
  },
  {
    id: 'revised_fee_schedule',
    label: 'Revised Fee Schedule Dispute',
    shortTag: 'Fee mismatch',
    description:
      'Application was filed under an older fee schedule, then a revised demand arrived alongside a private quotation and an unverified extra demand.',
    data: {
      id: 'sample-revised-fee-05',
      title: 'Revised Fee Schedule vs Quotation & Unverified Demand (Synthetic)',
      jurisdictionId: 'mumbai_bmc',
      localityLabel: 'Ward H/East — Example Nagar (synthetic)',
      householdRef: 'Bungalow 9, Sample Society',
      applicationRef: 'BMC-HE-2026-301944',
      consumerRef: '',
      propertyCategory: 'Residential (independent house)',
      appliedDate: '2026-03-18',
      caseNotes:
        'Application predates the 2026-04-01 schedule revision tag. Verify in writing which effective date governs the official demand note.',
      trackStatuses: {
        connection_eligibility: 'action_needed',
        excavation: 'not_started',
        reinstatement: 'not_started',
        service_activation: 'not_started',
      },
      actors: [
        {
          id: 'act-rf-he',
          name: 'BMC Hydraulic Engineer (HE) Department',
          type: 'department',
          role: 'Fee assessment & demand note issuance',
          tracks: ['connection_eligibility', 'service_activation'],
          referenceChannel: 'Ward HE Counter',
        },
        {
          id: 'act-rf-plumber',
          name: 'Registered Plumbing Services (synthetic)',
          type: 'contractor',
          role: 'Internal connection quote',
          tracks: ['service_activation'],
          referenceChannel: 'Private quotation',
        },
      ],
      handoffs: [],
      milestones: [
        {
          id: 'ms-rf-1',
          date: '2026-03-18',
          track: 'connection_eligibility',
          actorId: 'act-rf-he',
          title: 'Application submitted under BMC-HE-2024-R1 schedule',
          status: 'completed',
          reference: 'ACK-RF-0318',
          notes: 'Filed before illustrative April 2026 schedule revision.',
        },
        {
          id: 'ms-rf-2',
          date: '2026-04-22',
          track: 'connection_eligibility',
          actorId: 'act-rf-he',
          title: 'Revised demand note issued referencing new schedule',
          status: 'delayed',
          reference: 'DMD-RF-0422',
          notes: 'Need written clarification on grandfathering / transition rule.',
        },
      ],
      documents: [
        {
          id: 'doc-rf-1',
          track: 'connection_eligibility',
          name: 'Official tariff transition circular copy',
          requestedBy: 'Resident verification',
          requestedDate: '2026-04-25',
          dueDate: '2026-05-15',
          submittedDate: '',
          status: 'requested',
          notes: 'Confirm whether applications submitted before 2026-04-01 follow the older or revised schedule.',
        },
      ],
      inspections: [],
      rejections: [],
      fees: [
        {
          id: 'fee-rf-1',
          track: 'connection_eligibility',
          category: 'official_fee',
          label: 'Initial official filing fee (prior schedule)',
          amount: 1000,
          payee: 'BMC Treasury',
          scheduleVersion: 'BMC-HE-2024-R1',
          date: '2026-03-18',
          receiptRef: 'BMC-2024R1-99102',
          paymentMethod: 'Card ****4321',
          verificationStatus: 'revised_schedule_mismatch',
          notes: 'Paid under superseded schedule BMC-HE-2024-R1 before effective date 2026-04-01.',
        },
        {
          id: 'fee-rf-2',
          track: 'connection_eligibility',
          category: 'official_fee',
          label: 'Revised supplementary demand note',
          amount: 3400,
          payee: 'BMC Treasury',
          scheduleVersion: 'BMC-HE-2026-R2',
          date: '2026-04-22',
          receiptRef: 'DMD-2026R2-55810',
          paymentMethod: 'Pending verification',
          verificationStatus: 'pending_receipt',
          notes: 'Verify effective-date applicability with HE office before paying difference.',
        },
        {
          id: 'fee-rf-3',
          track: 'service_activation',
          category: 'contractor_quotation',
          label: 'Private plumber material & labour quote',
          amount: 6500,
          payee: 'Registered Plumbing Services (synthetic)',
          scheduleVersion: 'PRIVATE-QUOTE',
          date: '2026-04-24',
          receiptRef: 'QT-RPS-772',
          paymentMethod: 'Not paid',
          verificationStatus: 'private_quote',
          notes: 'Separate commercial estimate — never combine with official fee totals.',
        },
        {
          id: 'fee-rf-4',
          track: 'excavation',
          category: 'unverified_demand',
          label: 'Unverified "fast-track road fee" call',
          amount: 4000,
          payee: 'Unknown caller',
          scheduleVersion: 'NONE',
          date: '2026-04-26',
          receiptRef: '',
          paymentMethod: 'UPI requested: fastpay@okicici',
          verificationStatus: 'disputed_unverified',
          notes: 'No official demand note or circular backs this request.',
        },
      ],
      customSources: [],
      checkedEvidenceIds: [],
    },
  },
];
