/**
 * @file catalog.js
 * @description Cremation and burial fee audit workflow, facility classes,
 * charge categories, dispute categories, and authority-directory placeholders for Issue #5494.
 */

export const CATALOG_DATA_DISCLOSURE =
  'Demonstration catalog only: the listed facility entries, fee amounts, schedule names and references, dates, and grievance contacts are not verified current authority records. Do not use these examples to decide what a real facility may charge, claim a refund, or contact an office. Confirm the applicable schedule and channel from a current, facility-specific official publication.';

export const CHARGE_CATEGORIES = Object.freeze({
  STATUTORY_FEE: 'statutory_fee',
  OPTIONAL_SERVICE: 'optional_service',
  DONATION: 'donation',
  UNVERIFIED_CHARGE: 'unverified_charge',
});

export const CHARGE_CATEGORY_META = Object.freeze({
  [CHARGE_CATEGORIES.STATUTORY_FEE]: {
    id: CHARGE_CATEGORIES.STATUTORY_FEE,
    label: 'Statutory / Municipal Fee',
    description:
      'Prescribed charge published in an official municipal tariff or statutory registration rule.',
    mandatoryWhenRequested: true,
  },
  [CHARGE_CATEGORIES.OPTIONAL_SERVICE]: {
    id: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
    label: 'Optional Service',
    description:
      'Add-on service (such as extra fuel, ritual assistance, waiting hall, or upgraded transport) that requires family consent.',
    mandatoryWhenRequested: false,
  },
  [CHARGE_CATEGORIES.DONATION]: {
    id: CHARGE_CATEGORIES.DONATION,
    label: 'Voluntary Donation',
    description:
      'Purely voluntary contribution to a trust or welfare fund; cannot be required as a condition of service.',
    mandatoryWhenRequested: false,
  },
  [CHARGE_CATEGORIES.UNVERIFIED_CHARGE]: {
    id: CHARGE_CATEGORIES.UNVERIFIED_CHARGE,
    label: 'Unverified / Unexplained Charge',
    description:
      'Charge not matched to an available official schedule item or lacking itemized explanation. Absence from an incomplete schedule does not by itself make a charge illegal.',
    mandatoryWhenRequested: false,
  },
});

export const FACILITY_CLASSES = Object.freeze({
  ELECTRIC_CREMATORIUM: 'electric_crematorium',
  CNG_CREMATORIUM: 'cng_crematorium',
  TRADITIONAL_WOOD_CREMATORIUM: 'traditional_wood_crematorium',
  MUNICIPAL_BURIAL_GROUND: 'municipal_burial_ground',
  COMPOSITE_FACILITY: 'composite_facility',
});

export const FACILITY_CLASS_META = Object.freeze({
  [FACILITY_CLASSES.ELECTRIC_CREMATORIUM]: {
    id: FACILITY_CLASSES.ELECTRIC_CREMATORIUM,
    label: 'Electric Crematorium',
  },
  [FACILITY_CLASSES.CNG_CREMATORIUM]: {
    id: FACILITY_CLASSES.CNG_CREMATORIUM,
    label: 'CNG / PNG Crematorium',
  },
  [FACILITY_CLASSES.TRADITIONAL_WOOD_CREMATORIUM]: {
    id: FACILITY_CLASSES.TRADITIONAL_WOOD_CREMATORIUM,
    label: 'Traditional Wood Cremation Ground',
  },
  [FACILITY_CLASSES.MUNICIPAL_BURIAL_GROUND]: {
    id: FACILITY_CLASSES.MUNICIPAL_BURIAL_GROUND,
    label: 'Municipal Burial Ground / Cemetery',
  },
  [FACILITY_CLASSES.COMPOSITE_FACILITY]: {
    id: FACILITY_CLASSES.COMPOSITE_FACILITY,
    label: 'Composite Cremation & Burial Complex',
  },
});

export const DISPUTE_CATEGORIES = Object.freeze([
  {
    id: 'overcharge_vs_schedule',
    label: 'Amount billed exceeds published schedule rate',
  },
  {
    id: 'disputed_optional_service',
    label: 'Optional service billed without consent or presented as mandatory',
  },
  {
    id: 'bundled_charge_unitemized',
    label: 'Bundled charge without line-item breakdown',
  },
  {
    id: 'missing_receipt_or_unprinted',
    label: 'Payment collected without an itemized official receipt',
  },
  {
    id: 'unverified_or_unexplained_fee',
    label: 'Unexplained fee not listed in the published schedule (clarification needed)',
  },
  {
    id: 'forced_donation',
    label: 'Voluntary donation presented as a compulsory charge',
  },
  {
    id: 'outdated_tariff_applied',
    label: 'Superseded tariff applied after revised schedule took effect',
  },
]);

export const COMPLAINT_STATUSES = Object.freeze([
  { id: 'draft', label: 'Draft organizer note' },
  { id: 'submitted', label: 'Submitted to municipal office' },
  { id: 'acknowledged', label: 'Acknowledged / grievance number issued' },
  { id: 'clarification_requested', label: 'Department requested clarification / copy' },
  { id: 'refund_approved', label: 'Refund or adjustment approved' },
  { id: 'refund_disbursed', label: 'Refund disbursed' },
  { id: 'closed_with_explanation', label: 'Closed with written schedule explanation' },
]);

export const LOCAL_AUTHORITIES = Object.freeze([
  {
    id: 'mcd_delhi',
    name: 'Municipal Corporation of Delhi (MCD)',
    city: 'New Delhi',
    state: 'Delhi',
    department: 'Public Health & Cremation Grounds Division',
  },
  {
    id: 'bmc_mumbai',
    name: 'Brihanmumbai Municipal Corporation (BMC)',
    city: 'Mumbai',
    state: 'Maharashtra',
    department: 'Public Health Department — Cemeteries & Crematoria',
  },
  {
    id: 'bbmp_bengaluru',
    name: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    city: 'Bengaluru',
    state: 'Karnataka',
    department: 'Health & Engineering — Electric Crematoria Cell',
  },
  {
    id: 'lmc_lucknow',
    name: 'Lucknow Municipal Corporation (LMC)',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    department: 'Urban Sanitation & Antim Niwas Management',
  },
]);

export const FACILITIES = Object.freeze([
  {
    id: 'mcd_nigambodh_cng',
    authorityId: 'mcd_delhi',
    name: 'Nigambodh Ghat CNG & Electric Wing',
    facilityClass: FACILITY_CLASSES.CNG_CREMATORIUM,
    wardOrZone: 'City-SP Zone',
  },
  {
    id: 'mcd_punjabi_bagh_wood',
    authorityId: 'mcd_delhi',
    name: 'Punjabi Bagh Traditional Wood Cremation Ground',
    facilityClass: FACILITY_CLASSES.TRADITIONAL_WOOD_CREMATORIUM,
    wardOrZone: 'West Zone',
  },
  {
    id: 'mcd_ito_kabristan',
    authorityId: 'mcd_delhi',
    name: 'Jadid Kabristan Municipal Burial Ground',
    facilityClass: FACILITY_CLASSES.MUNICIPAL_BURIAL_GROUND,
    wardOrZone: 'Central Zone',
  },
  {
    id: 'bmc_shivaji_park_electric',
    authorityId: 'bmc_mumbai',
    name: 'Shivaji Park Municipal Electric Crematorium',
    facilityClass: FACILITY_CLASSES.ELECTRIC_CREMATORIUM,
    wardOrZone: 'G/North Ward',
  },
  {
    id: 'bmc_sewri_cemetery',
    authorityId: 'bmc_mumbai',
    name: 'Sewri Municipal Christian & Public Cemetery',
    facilityClass: FACILITY_CLASSES.MUNICIPAL_BURIAL_GROUND,
    wardOrZone: 'F/South Ward',
  },
  {
    id: 'bbmp_wilson_garden_electric',
    authorityId: 'bbmp_bengaluru',
    name: 'Wilson Garden Electric Crematorium',
    facilityClass: FACILITY_CLASSES.ELECTRIC_CREMATORIUM,
    wardOrZone: 'South Zone',
  },
  {
    id: 'lmc_bhaisakund_composite',
    authorityId: 'lmc_lucknow',
    name: 'Bhaisakund Composite Cremation & Burial Complex',
    facilityClass: FACILITY_CLASSES.COMPOSITE_FACILITY,
    wardOrZone: 'Zone 1',
  },
]);

/**
 * Synthetic fee-schedule examples indexed by authority, facility class / facility, and period.
 * They exercise revision and incomplete-schedule logic but are not verified public tariffs.
 */
const FEE_SCHEDULE_FIXTURES = [
  {
    id: 'mcd-cng-2024-v1',
    authorityId: 'mcd_delhi',
    facilityId: 'mcd_nigambodh_cng',
    facilityClass: FACILITY_CLASSES.CNG_CREMATORIUM,
    scheduleVersion: '2024-R1 (Superseded)',
    effectiveFrom: '2024-04-01',
    effectiveTo: '2025-03-31',
    isRevised: false,
    supersededById: 'mcd-cng-2025-v2',
    scheduleCompleteness: 'complete',
    completenessNote:
      'Covers standard municipal CNG cremation, receipt slip, and listed optional utilities for FY 2024-25.',
    provenance: {
      sourceTitle: 'MCD Public Health Circular on CNG Crematorium User Charges (FY 2024-25)',
      sourceRef: 'MCD/PH/CR/2024/118',
      sourceUrl: 'https://mcdonline.nic.in/',
      publishedDate: '2024-03-25',
      verifiedDate: '2025-04-02',
    },
    items: [
      {
        code: 'STAT_CNG_CHAMBER',
        serviceName: 'CNG furnace cremation (standard municipal slot)',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 500,
        unit: 'per cremation',
        optionalByDefault: false,
      },
      {
        code: 'STAT_SLIP',
        serviceName: 'Official cremation receipt / death-memo counterfoil',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 0,
        unit: 'per receipt',
        optionalByDefault: false,
      },
      {
        code: 'OPT_URN_KIT',
        serviceName: 'Standard earthen ash container (optional)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 150,
        unit: 'per kit',
        optionalByDefault: true,
      },
      {
        code: 'OPT_PRIEST_ASSIST',
        serviceName: 'Facility-empanelled ritual priest assistance (optional)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 500,
        unit: 'per ceremony',
        optionalByDefault: true,
      },
      {
        code: 'DON_TRUST',
        serviceName: 'Voluntary maintenance trust contribution',
        chargeCategory: CHARGE_CATEGORIES.DONATION,
        approvedAmountInr: null,
        unit: 'voluntary only',
        optionalByDefault: true,
      },
    ],
  },
  {
    id: 'mcd-cng-2025-v2',
    authorityId: 'mcd_delhi',
    facilityId: 'mcd_nigambodh_cng',
    facilityClass: FACILITY_CLASSES.CNG_CREMATORIUM,
    scheduleVersion: '2025-R2 (Revised)',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2027-03-31',
    isRevised: true,
    supersedesScheduleId: 'mcd-cng-2024-v1',
    scheduleCompleteness: 'complete',
    completenessNote:
      'Revised FY 2025-27 schedule; CNG slot fee revised to INR 600 and municipal hearse option added.',
    provenance: {
      sourceTitle: 'MCD Revised Cremation & Burial Fee Notification (2025-2027)',
      sourceRef: 'MCD/PH/CR/2025/042',
      sourceUrl: 'https://mcdonline.nic.in/',
      publishedDate: '2025-03-27',
      verifiedDate: '2026-11-15',
    },
    items: [
      {
        code: 'STAT_CNG_CHAMBER',
        serviceName: 'CNG furnace cremation (standard municipal slot)',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 600,
        unit: 'per cremation',
        optionalByDefault: false,
      },
      {
        code: 'STAT_SLIP',
        serviceName: 'Official cremation receipt / death-memo counterfoil',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 0,
        unit: 'per receipt',
        optionalByDefault: false,
      },
      {
        code: 'OPT_URN_KIT',
        serviceName: 'Standard earthen ash container (optional)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 200,
        unit: 'per kit',
        optionalByDefault: true,
      },
      {
        code: 'OPT_MUNICIPAL_HEARSE',
        serviceName: 'Municipal hearse transfer within zone (optional)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 500,
        unit: 'per trip',
        optionalByDefault: true,
      },
      {
        code: 'OPT_PRIEST_ASSIST',
        serviceName: 'Facility-empanelled ritual priest assistance (optional)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 600,
        unit: 'per ceremony',
        optionalByDefault: true,
      },
      {
        code: 'DON_TRUST',
        serviceName: 'Voluntary maintenance trust contribution',
        chargeCategory: CHARGE_CATEGORIES.DONATION,
        approvedAmountInr: null,
        unit: 'voluntary only',
        optionalByDefault: true,
      },
    ],
  },
  {
    id: 'mcd-wood-2025-v1',
    authorityId: 'mcd_delhi',
    facilityId: 'mcd_punjabi_bagh_wood',
    facilityClass: FACILITY_CLASSES.TRADITIONAL_WOOD_CREMATORIUM,
    scheduleVersion: '2025-Wood-v1',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2027-03-31',
    isRevised: false,
    scheduleCompleteness: 'partial',
    completenessNote:
      'Official municipal order publishes platform and standard firewood rates; private samagri kits or external porter charges are not catalogued in this schedule.',
    provenance: {
      sourceTitle: 'MCD Zonal Traditional Wood Cremation Ground Rate Display',
      sourceRef: 'MCD/WZ/SHM/2025/19',
      sourceUrl: 'https://mcdonline.nic.in/',
      publishedDate: '2025-04-01',
      verifiedDate: '2026-10-18',
    },
    items: [
      {
        code: 'STAT_WOOD_PLATFORM',
        serviceName: 'Cremation platform & municipal registration fee',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 300,
        unit: 'per cremation',
        optionalByDefault: false,
      },
      {
        code: 'OPT_STANDARD_WOOD_300KG',
        serviceName: 'Standard municipal firewood allotment (300 kg)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 2100,
        unit: 'per allotment',
        optionalByDefault: true,
      },
      {
        code: 'OPT_LOCKER_ASHES',
        serviceName: 'Temporary asthi locker (optional, up to 7 days)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 100,
        unit: 'per booking',
        optionalByDefault: true,
      },
    ],
  },
  {
    id: 'mcd-burial-2025-v1',
    authorityId: 'mcd_delhi',
    facilityId: 'mcd_ito_kabristan',
    facilityClass: FACILITY_CLASSES.MUNICIPAL_BURIAL_GROUND,
    scheduleVersion: '2025-Burial-v1',
    effectiveFrom: '2025-01-01',
    effectiveTo: '2027-12-31',
    isRevised: false,
    scheduleCompleteness: 'complete',
    completenessNote: 'Covers standard adult/child burial plot allocation and municipal burial permit.',
    provenance: {
      sourceTitle: 'MCD Burial Ground Fee Schedule & Maintenance Guidelines',
      sourceRef: 'MCD/PH/BG/2025/07',
      sourceUrl: 'https://mcdonline.nic.in/',
      publishedDate: '2025-01-01',
      verifiedDate: '2026-11-01',
    },
    items: [
      {
        code: 'STAT_BURIAL_PLOT',
        serviceName: 'Standard municipal burial plot & digging',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 500,
        unit: 'per burial',
        optionalByDefault: false,
      },
      {
        code: 'STAT_BURIAL_PERMIT',
        serviceName: 'Official burial register entry & counterfoil slip',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 0,
        unit: 'per slip',
        optionalByDefault: false,
      },
      {
        code: 'OPT_MASONRY_LINING',
        serviceName: 'Optional brick/slab grave lining',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 1200,
        unit: 'per plot',
        optionalByDefault: true,
      },
    ],
  },
  {
    id: 'bmc-electric-2024-v1',
    authorityId: 'bmc_mumbai',
    facilityId: 'bmc_shivaji_park_electric',
    facilityClass: FACILITY_CLASSES.ELECTRIC_CREMATORIUM,
    scheduleVersion: '2024-BMC-v1 (Superseded)',
    effectiveFrom: '2024-01-01',
    effectiveTo: '2025-12-31',
    isRevised: false,
    supersededById: 'bmc-electric-2026-v2',
    scheduleCompleteness: 'complete',
    completenessNote: 'BMC electric crematorium schedule effective 2024-2025.',
    provenance: {
      sourceTitle: 'BMC Public Health Department — Electric Crematorium Charges (2024)',
      sourceRef: 'BMC/PH/CEM/2024/88',
      sourceUrl: 'https://portal.mcgm.gov.in/',
      publishedDate: '2023-12-20',
      verifiedDate: '2025-12-10',
    },
    items: [
      {
        code: 'STAT_ELEC_CREMATION',
        serviceName: 'Municipal electric crematorium usage',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 0,
        unit: 'per cremation (subsidized)',
        optionalByDefault: false,
      },
      {
        code: 'STAT_REGISTRATION',
        serviceName: 'Crematorium register & death slip issuance',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 50,
        unit: 'per slip',
        optionalByDefault: false,
      },
      {
        code: 'OPT_COOLING_ROOM',
        serviceName: 'Mortuary / waiting cooling room (optional, per 6 hrs)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 300,
        unit: 'per 6 hours',
        optionalByDefault: true,
      },
    ],
  },
  {
    id: 'bmc-electric-2026-v2',
    authorityId: 'bmc_mumbai',
    facilityId: 'bmc_shivaji_park_electric',
    facilityClass: FACILITY_CLASSES.ELECTRIC_CREMATORIUM,
    scheduleVersion: '2026-BMC-v2 (Revised)',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2027-12-31',
    isRevised: true,
    supersedesScheduleId: 'bmc-electric-2024-v1',
    scheduleCompleteness: 'complete',
    completenessNote:
      'Revised 2026-2027 circular retains zero-fee electric furnace cremation and sets standard cooling-room & slip rates.',
    provenance: {
      sourceTitle: 'BMC Revised Crematorium Schedule Circular (2026-2027)',
      sourceRef: 'BMC/PH/CEM/2026/014',
      sourceUrl: 'https://portal.mcgm.gov.in/',
      publishedDate: '2025-12-22',
      verifiedDate: '2026-11-20',
    },
    items: [
      {
        code: 'STAT_ELEC_CREMATION',
        serviceName: 'Municipal electric crematorium usage',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 0,
        unit: 'per cremation (subsidized)',
        optionalByDefault: false,
      },
      {
        code: 'STAT_REGISTRATION',
        serviceName: 'Crematorium register & death slip issuance',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 75,
        unit: 'per slip',
        optionalByDefault: false,
      },
      {
        code: 'OPT_COOLING_ROOM',
        serviceName: 'Mortuary / waiting cooling room (optional, per 6 hrs)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 350,
        unit: 'per 6 hours',
        optionalByDefault: true,
      },
    ],
  },
  {
    id: 'bmc-burial-2026-v1',
    authorityId: 'bmc_mumbai',
    facilityId: 'bmc_sewri_cemetery',
    facilityClass: FACILITY_CLASSES.MUNICIPAL_BURIAL_GROUND,
    scheduleVersion: '2026-Cemetery-v1',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2027-12-31',
    isRevised: false,
    scheduleCompleteness: 'partial',
    completenessNote:
      'Covers municipal burial plot opening and permit fee; third-party headstone or floral services are outside the municipal tariff.',
    provenance: {
      sourceTitle: 'BMC Municipal Cemetery Rate Notification',
      sourceRef: 'BMC/PH/SEW/2026/05',
      sourceUrl: 'https://portal.mcgm.gov.in/',
      publishedDate: '2026-01-02',
      verifiedDate: '2026-11-10',
    },
    items: [
      {
        code: 'STAT_GRAVE_OPENING',
        serviceName: 'Municipal grave allocation & opening charge',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 400,
        unit: 'per burial',
        optionalByDefault: false,
      },
      {
        code: 'OPT_CHAPEL_HALL',
        serviceName: 'Prayer / chapel hall booking (optional)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 500,
        unit: 'per 2 hours',
        optionalByDefault: true,
      },
    ],
  },
  {
    id: 'bbmp-electric-2025-v1',
    authorityId: 'bbmp_bengaluru',
    facilityId: 'bbmp_wilson_garden_electric',
    facilityClass: FACILITY_CLASSES.ELECTRIC_CREMATORIUM,
    scheduleVersion: '2025-BBMP-v1',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2027-03-31',
    isRevised: false,
    scheduleCompleteness: 'complete',
    completenessNote: 'Covers BBMP electric crematorium chamber fee and optional hearse / locker.',
    provenance: {
      sourceTitle: 'BBMP Health Department Electric Crematoria User Fee Chart',
      sourceRef: 'BBMP/HD/EC/2025/31',
      sourceUrl: 'https://bbmp.gov.in/',
      publishedDate: '2025-03-29',
      verifiedDate: '2026-11-12',
    },
    items: [
      {
        code: 'STAT_BBMP_CHAMBER',
        serviceName: 'Electric crematorium chamber & disposal fee',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 250,
        unit: 'per cremation',
        optionalByDefault: false,
      },
      {
        code: 'OPT_BBMP_HEARSE',
        serviceName: 'BBMP hearse van service (optional, up to 15 km)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 400,
        unit: 'per trip',
        optionalByDefault: true,
      },
    ],
  },
  {
    id: 'lmc-composite-2025-v1',
    authorityId: 'lmc_lucknow',
    facilityId: 'lmc_bhaisakund_composite',
    facilityClass: FACILITY_CLASSES.COMPOSITE_FACILITY,
    scheduleVersion: '2025-LMC-Composite-v1',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2027-03-31',
    isRevised: false,
    scheduleCompleteness: 'partial',
    completenessNote:
      'Covers municipal electric cremation and burial plot registration; firewood/private ritual contractor items are separately priced and not fully enumerated here.',
    provenance: {
      sourceTitle: 'LMC Composite Cremation & Burial Complex Fee Notice',
      sourceRef: 'LMC/SWM/2025/104',
      sourceUrl: 'https://lmc.up.nic.in/',
      publishedDate: '2025-04-01',
      verifiedDate: '2026-10-30',
    },
    items: [
      {
        code: 'STAT_LMC_ELECTRIC',
        serviceName: 'Composite complex electric chamber fee',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 300,
        unit: 'per cremation',
        optionalByDefault: false,
      },
      {
        code: 'STAT_LMC_BURIAL',
        serviceName: 'Composite complex burial plot allocation',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        approvedAmountInr: 350,
        unit: 'per burial',
        optionalByDefault: false,
      },
      {
        code: 'OPT_LMC_SHELTER',
        serviceName: 'Reserved family shelter room (optional)',
        chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
        approvedAmountInr: 250,
        unit: 'per slot',
        optionalByDefault: true,
      },
    ],
  },
];

export const FEE_SCHEDULES = Object.freeze(
  FEE_SCHEDULE_FIXTURES.map((schedule) => ({
    ...schedule,
    dataProvenance: 'synthetic_fixture',
  })),
);

/**
 * Example grievance/audit channel fields pending current, direct-source verification.
 * No built-in channel is presented as verified or linked as a confirmed contact.
 */
export const GRIEVANCE_CHANNELS = Object.freeze([
  {
    id: 'mcd-grievance-portal',
    authorityId: 'mcd_delhi',
    channelType: 'municipal_grievance',
    officeName: 'MCD Unified Public Grievance Redressal (MCD 311)',
    portalUrl: 'https://mcdonline.nic.in/portal/grievance',
    helpline: 'Not verified — check the current MCD directory',
    verified: false,
    verifiedDate: null,
    sourceTitle: 'MCD Official Citizen Grievance Directory',
  },
  {
    id: 'mcd-vigilance-audit',
    authorityId: 'mcd_delhi',
    channelType: 'audit_oversight',
    officeName: 'MCD Chief Vigilance Officer & Municipal Accounts Audit Desk',
    portalUrl: 'https://mcdonline.nic.in/',
    helpline: 'Not verified — check the current MCD directory',
    verified: false,
    verifiedDate: null,
    sourceTitle: 'MCD Vigilance & Receipt Audit Contact Notification',
  },
  {
    id: 'bmc-grievance-portal',
    authorityId: 'bmc_mumbai',
    channelType: 'municipal_grievance',
    officeName: 'BMC Disaster & Citizen Grievance Redressal Cell (1916)',
    portalUrl: 'https://portal.mcgm.gov.in/',
    helpline: 'Not verified — check the current BMC directory',
    verified: false,
    verifiedDate: null,
    sourceTitle: 'BMC Public Health Citizen Charter',
  },
  {
    id: 'bmc-audit-oversight',
    authorityId: 'bmc_mumbai',
    channelType: 'audit_oversight',
    officeName: 'BMC Chief Auditor (Municipal Receipt & Cemetery Fee Audit)',
    portalUrl: 'https://portal.mcgm.gov.in/',
    helpline: 'Not verified — check the current BMC directory',
    verified: false,
    verifiedDate: null,
    sourceTitle: 'BMC Municipal Audit Department Directory',
  },
  {
    id: 'bbmp-sahaaya-grievance',
    authorityId: 'bbmp_bengaluru',
    channelType: 'municipal_grievance',
    officeName: 'BBMP Sahaaya 2.0 Public Grievance & Crematoria Desk',
    portalUrl: 'https://bbmp.gov.in/',
    helpline: 'Not verified — check the current BBMP directory',
    verified: false,
    verifiedDate: null,
    sourceTitle: 'BBMP Official Helpline & Grievance Directory',
  },
  {
    id: 'lmc-grievance-unverified-audit',
    authorityId: 'lmc_lucknow',
    channelType: 'audit_oversight',
    officeName: 'LMC Zonal Receipt Audit Counter (Zone 1)',
    portalUrl: '',
    helpline: 'Verify current counter hours at LMC Zone 1 office',
    verified: false,
    verifiedDate: null,
    sourceTitle: 'Pending direct portal URL verification',
  },
  {
    id: 'lmc-grievance-portal',
    authorityId: 'lmc_lucknow',
    channelType: 'municipal_grievance',
    officeName: 'UP Jansunwai / LMC Municipal Grievance Cell',
    portalUrl: 'https://jansunwai.up.nic.in/',
    helpline: 'Not verified — check the current UP / LMC directory',
    verified: false,
    verifiedDate: null,
    sourceTitle: 'UP Integrated Grievance Redressal System (IGRS)',
  },
]);
