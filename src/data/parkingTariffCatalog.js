/**
 * Versioned, authoritative public source catalog for Municipal Parking Fee Dispute
 * and Digital Receipt Verification (#4318).
 *
 * Grounding policy:
 *  - Every URL comes directly from verified public government portals inspected for this feature.
 *  - Exact dates or per-lot tariff amounts that could not be verified from a stable public circular
 *    are explicitly set to `null` or marked `variable_by_lot` / `missing` / `unsupported`.
 *  - Official requirements, explanatory tips, and maintainer notes are strictly separated.
 */

import { PARKING_SCHEMA_VERSION } from '../constants/parkingDispute.js';

export const PARKING_CATALOG_VERSION = '2026.12.27-1';

const RAW_PARKING_TARIFF_CATALOG = [
  {
    id: 'PRK-DEL-NDMC-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'NDMC Parking Management System — Surface & Pass Tariff Reference',
    authorityLevel: 'municipal',
    issuingAuthority: 'New Delhi Municipal Council (NDMC)',
    jurisdiction: {
      scope: 'municipality',
      state: 'Delhi',
      district: 'New Delhi',
      municipality: 'NDMC',
    },
    category: 'tariff_schedule',
    verificationStatus: 'verified',
    tariffDataStatus: 'published_base_rates',
    freshnessTier: 'dynamic_tariff',
    freshnessIntervalDays: 30,
    source: {
      title: 'NDMC Official Portal — Parking Management System',
      issuingAuthority: 'New Delhi Municipal Council (NDMC)',
      jurisdiction: 'New Delhi Municipal Council, Delhi',
      url: 'https://ndmc.gov.in',
      publicationDate: null,
      publicationDateNote: 'Exact tariff circular publication date not verified; confirm active notice on ndmc.gov.in.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'Published base off-street/surface parking fees and monthly pass rates for NDMC-managed lots. Indoor/MLCP sites and active air-quality surge orders can differ.',
    eligibility: 'Applies only to designated NDMC parking sites, not private lots or adjacent MCD/DDA lots.',
    fees: 'Base surface rates listed below. Temporary air-quality (GRAP) surges may double off-street rates when notified.',
    deadlines: 'Not specified on the base tariff summary; confirm site-specific dispute timelines on ndmc.gov.in.',
    tariffs: [
      {
        vehicleType: 'four_wheeler',
        siteType: 'surface_off_street',
        hourlyRateInr: 20,
        dailyCapInr: 100,
        monthlyPassInr: 2000,
        evExemptDuringSurgeNote: 'Verify current CAQM/NDMC order; published surge notices typically exempt EVs and monthly pass holders.',
      },
      {
        vehicleType: 'two_wheeler',
        siteType: 'surface_off_street',
        hourlyRateInr: 10,
        dailyCapInr: 50,
        monthlyPassInr: 1000,
        evExemptDuringSurgeNote: 'Verify current CAQM/NDMC order; published surge notices typically exempt EVs and monthly pass holders.',
      },
    ],
    conflicts: [
      {
        type: 'conditional_surge',
        note: 'When GRAP Stage II or stricter CAQM orders are active in Delhi-NCR, NDMC may temporarily double off-street parking charges (for example ₹40/hr for cars and ₹20/hr for two-wheelers in notified zones). Always check the active GRAP stage date before flagging a discrepancy.',
      },
    ],
    officialRequirements: [
      'Confirm that the lot is an NDMC-managed site before applying NDMC base rates.',
      'Check whether an indoor/Multi-Level Car Parking (MLCP) schedule or an active GRAP surge directive applies on the parking date.',
    ],
    explanatoryTips: [
      'Photograph the posted tariff board alongside the date/time of entry and exit so the applicable slab is documented.',
      'Keep the printed or digital receipt showing entry time, exit time, vehicle category, and amount charged.',
    ],
    maintainerNotes: [
      'MLCP rates differ by facility and are not hardcoded here; verify facility-specific circulars before expanding.',
      'Re-verify monthly during winter GRAP season because fee multipliers change rapidly.',
    ],
    grievanceDestinations: [
      {
        label: 'NDMC official portal',
        url: 'https://ndmc.gov.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: null,
      email: null,
      address: null,
    },
    keywords: ['ndmc', 'delhi', 'connaught place', 'surface parking', 'monthly pass', '20 per hour', '10 per hour', 'tariff', 'rate'],
  },
  {
    id: 'PRK-DEL-MCD-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'MCD Authorized Parking Sites & MCD 311 Grievance Channel',
    authorityLevel: 'municipal',
    issuingAuthority: 'Municipal Corporation of Delhi (MCD)',
    jurisdiction: {
      scope: 'municipality',
      state: 'Delhi',
      district: 'All MCD Zones',
      municipality: 'MCD',
    },
    category: 'municipal_grievance',
    verificationStatus: 'partial',
    tariffDataStatus: 'variable_by_lot',
    freshnessTier: 'municipal_circular',
    freshnessIntervalDays: 90,
    source: {
      title: 'MCD Citizen Portal — Public Grievances & Remunerative Project Cell',
      issuingAuthority: 'Municipal Corporation of Delhi (MCD)',
      jurisdiction: 'Municipal Corporation of Delhi, Delhi',
      url: 'https://mcdonline.nic.in',
      publicationDate: null,
      publicationDateNote: 'Site-level rate orders are issued per tender/Area Parking Plan; check current portal notice.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'Official MCD citizen portal and helpline (155305) for checking authorized parking sites and lodging overcharging or mismanagement complaints through MCD 311.',
    eligibility: 'Applies to authorized MCD parking lots and public spaces under MCD jurisdiction (excluding NDMC, Delhi Cantonment, and private lots unless regulated).',
    fees: 'No portal fee reported for filing a public grievance. Parking fee rates vary by site, vehicle category, and active Remunerative Project Cell contract.',
    deadlines: 'Resolution SLA not verified in this record; retain your MCD 311 complaint reference number.',
    tariffs: [],
    conflicts: [],
    officialRequirements: [
      'Use MCD 311 / Public Grievances on mcdonline.nic.in or call Citizen Call Centre 155305 for parking overcharging or unauthorized-lot complaints.',
      'Reference the Remunerative Project Cell / Parking Management Area Plan when verifying whether a site is authorized.',
    ],
    explanatoryTips: [
      'Record the parking lot name, nearest landmark, contractor name shown on the board (if any), and slip date before filing.',
      'If no receipt was issued, note the time, payment method, and amount requested as an observation.',
    ],
    maintainerNotes: [
      'Per-lot tariff slabs vary across MCD zones and tender cycles; intentionally left empty instead of guessing a single flat rate.',
      'Confirm whether IT helpdesk email mcd-ithelpdesk@mcd.nic.in accepts direct parking complaints vs portal routing only.',
    ],
    grievanceDestinations: [
      {
        label: 'MCD online portal (MCD 311 / Public Grievances)',
        url: 'https://mcdonline.nic.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: '155305',
      email: 'mcd-ithelpdesk@mcd.nic.in',
      address: 'Dr. S.P.M. Civic Centre, Minto Road, New Delhi – 110002',
    },
    keywords: ['mcd', 'delhi', '155305', 'mcd 311', 'overcharge', 'unauthorized parking', 'remunerative project cell', 'receipt'],
  },
  {
    id: 'PRK-DEL-TRN-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Delhi Maintenance and Management of Parking Places Rules, 2019',
    authorityLevel: 'state',
    issuingAuthority: 'Transport Department, Government of NCT of Delhi',
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: null,
      municipality: null,
    },
    category: 'regulatory_framework',
    verificationStatus: 'verified',
    tariffDataStatus: 'not_applicable',
    freshnessTier: 'statutory_rules',
    freshnessIntervalDays: 180,
    source: {
      title: 'Transport Department, GNCTD — Acts, Rules & Parking Notifications',
      issuingAuthority: 'Transport Department, Government of NCT of Delhi',
      jurisdiction: 'NCT of Delhi',
      url: 'https://transport.delhi.gov.in',
      publicationDate: null,
      publicationDateNote: 'Rules adopted in 2019 under the Motor Vehicles Act, 1988; exact gazette day not verified here.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'State regulatory framework covering public on-street/off-street parking, Area Parking Plans, commercial spaces (malls, hospitals, cinemas), and user-pay pricing principles in Delhi.',
    eligibility: 'Applies across NCT of Delhi public parking agencies and covered commercial premises.',
    fees: 'Framework sets pricing principles rather than a single flat ticket rate.',
    deadlines: 'Not applicable — refer to notified Area Parking Plans and specific enforcement notices.',
    tariffs: [],
    conflicts: [],
    officialRequirements: [
      'Consult notified Area Parking Plans and gazette amendments under Acts and Rules on transport.delhi.gov.in.',
      'End-of-Life Vehicles (diesel older than 10 years, petrol older than 15 years) are prohibited from parking in public places under enforced guidelines.',
    ],
    explanatoryTips: [
      'Cite the governing rule framework when asking an authority to confirm which Area Parking Plan covers a contested lot.',
    ],
    maintainerNotes: [
      'Add verified direct gazette PDF link once confirmed and link-checked.',
    ],
    grievanceDestinations: [
      {
        label: 'Delhi Transport Department portal',
        url: 'https://transport.delhi.gov.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: null,
      email: null,
      address: null,
    },
    keywords: ['delhi', 'transport department', 'parking rules 2019', 'area parking plan', 'motor vehicles act', 'elv', 'mall', 'hospital'],
  },
  {
    id: 'PRK-NCR-CAQM-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'CAQM GRAP Air-Quality Orders Affecting Parking Fees (Delhi-NCR)',
    authorityLevel: 'central',
    issuingAuthority: 'Commission for Air Quality Management (CAQM)',
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: 'Delhi-NCR',
      municipality: null,
    },
    category: 'emergency_surge_rule',
    verificationStatus: 'partial',
    tariffDataStatus: 'conditional',
    freshnessTier: 'dynamic_tariff',
    freshnessIntervalDays: 30,
    source: {
      title: 'Commission for Air Quality Management (CAQM) — GRAP Directives',
      issuingAuthority: 'Commission for Air Quality Management in NCR and Adjoining Areas',
      jurisdiction: 'Delhi-NCR (statutory authority)',
      url: 'https://caqm.nic.in',
      publicationDate: null,
      publicationDateNote: 'GRAP stage orders activate and revoke dynamically based on AQI; verify the active order date.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'Statutory air-quality directives under GRAP Stage II (AQI 301–400) that instruct NCR agencies to enhance parking fees to discourage private vehicle use.',
    eligibility: 'Applies only during dates and jurisdictions where a CAQM GRAP order is officially active.',
    fees: 'No standalone fixed fee; sets directive implemented by municipal bodies such as NDMC and MCD.',
    deadlines: 'Effective only while the relevant GRAP stage order remains in force.',
    tariffs: [],
    conflicts: [
      {
        type: 'date_dependent_order',
        note: 'Operators sometimes quote GRAP surge rates after an order has been revoked. Always check the active order timestamp on caqm.nic.in for your receipt date.',
      },
    ],
    officialRequirements: [
      'Confirm whether GRAP Stage II or higher was officially invoked on the exact date printed on your parking receipt.',
    ],
    explanatoryTips: [
      'Save the active CAQM GRAP press note or order reference when disputing a surge fee charged on a non-GRAP date.',
    ],
    maintainerNotes: [
      'Dynamic status — Civic Help Setu does NOT stream live AQI/GRAP stages; users must verify directly on caqm.nic.in.',
    ],
    grievanceDestinations: [
      {
        label: 'CAQM official website (GRAP orders)',
        url: 'https://caqm.nic.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: null,
      email: null,
      address: null,
    },
    keywords: ['caqm', 'grap', 'surge', 'double parking fee', 'ncr', 'delhi', 'pollution', 'stage ii', 'aqi'],
  },
  {
    id: 'PRK-MH-BMC-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'BMC / MCGM Mumbai Public Parking Policy & Circulars',
    authorityLevel: 'municipal',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    jurisdiction: {
      scope: 'municipality',
      state: 'Maharashtra',
      district: 'Mumbai',
      municipality: 'BMC / MCGM',
    },
    category: 'municipal_grievance',
    verificationStatus: 'partial',
    tariffDataStatus: 'variable_by_lot',
    freshnessTier: 'municipal_circular',
    freshnessIntervalDays: 90,
    source: {
      title: 'BMC / MCGM Official Portal — Policies & Circulars',
      issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
      jurisdiction: 'Mumbai, Maharashtra',
      url: 'https://portal.mcgm.gov.in',
      publicationDate: null,
      publicationDateNote: 'Circular dates vary by lot and policy revision; confirm on portal.mcgm.gov.in.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'Official BMC portal publishing Mumbai parking policies, pay-and-park circulars, and GIS references for designated public parking lots.',
    eligibility: 'Applies to BMC-designated public pay-and-park lots within Mumbai municipal limits.',
    fees: 'Lot-specific rates are not tabulated in this record; verify posted board and active BMC circular.',
    deadlines: 'Not specified in this reference record.',
    tariffs: [],
    conflicts: [],
    officialRequirements: [
      'Check department circulars and policy documents directly on portal.mcgm.gov.in for the specific ward or parking lot.',
    ],
    explanatoryTips: [
      'Record ward/area name, street or building landmark, receipt timestamp, and whether the attendant wore or displayed authorization details.',
    ],
    maintainerNotes: [
      'Add verified direct circular URL and per-zone slab table only after inspecting an authoritative BMC PDF notification.',
    ],
    grievanceDestinations: [
      {
        label: 'BMC / MCGM official portal',
        url: 'https://portal.mcgm.gov.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: null,
      email: null,
      address: null,
    },
    keywords: ['bmc', 'mcgm', 'mumbai', 'maharashtra', 'pay and park', 'public parking lot', 'circular'],
  },
  {
    id: 'PRK-MH-PMC-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'PMC Pune Public Parking Policy & Pay-and-Park Projects',
    authorityLevel: 'municipal',
    issuingAuthority: 'Pune Municipal Corporation (PMC)',
    jurisdiction: {
      scope: 'municipality',
      state: 'Maharashtra',
      district: 'Pune',
      municipality: 'PMC',
    },
    category: 'municipal_grievance',
    verificationStatus: 'partial',
    tariffDataStatus: 'variable_by_lot',
    freshnessTier: 'municipal_circular',
    freshnessIntervalDays: 90,
    source: {
      title: 'PMC Official Portal — Public Parking Policy',
      issuingAuthority: 'Pune Municipal Corporation (PMC)',
      jurisdiction: 'Pune, Maharashtra',
      url: 'https://www.pmc.gov.in',
      publicationDate: null,
      publicationDateNote: 'Operational tenders and zone rates update separately; verify on pmc.gov.in.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'Pune Municipal Corporation reference for public parking policy, multi-level facilities, and municipal pay-and-park tenders.',
    eligibility: 'Applies to PMC-managed on-street and off-street parking zones in Pune.',
    fees: 'Varies by facility/tender; exact rupee slabs not stored here until a verified current circular is added.',
    deadlines: 'Not specified in this reference record.',
    tariffs: [],
    conflicts: [],
    officialRequirements: [
      'Confirm the active parking operator tender and notified fee schedule on pmc.gov.in before escalating.',
    ],
    explanatoryTips: [
      'Keep photographs of the displayed tariff board and any digital/printed receipt with entry and exit times.',
    ],
    maintainerNotes: [
      'Do not populate JM Road/FC Road/Laxmi Road figures from news articles; wait for an official PMC gazette/circular PDF.',
    ],
    grievanceDestinations: [
      {
        label: 'PMC official portal',
        url: 'https://www.pmc.gov.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: null,
      email: null,
      address: null,
    },
    keywords: ['pmc', 'pune', 'maharashtra', 'pay and park', 'multi level parking', 'public parking policy'],
  },
  {
    id: 'PRK-TS-GHMC-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'GHMC Hyderabad Commercial & Public Parking Compliance',
    authorityLevel: 'municipal',
    issuingAuthority: 'Greater Hyderabad Municipal Corporation (GHMC)',
    jurisdiction: {
      scope: 'municipality',
      state: 'Telangana',
      district: 'Hyderabad',
      municipality: 'GHMC',
    },
    category: 'commercial_parking_rule',
    verificationStatus: 'partial',
    tariffDataStatus: 'conditional',
    freshnessTier: 'municipal_circular',
    freshnessIntervalDays: 90,
    source: {
      title: 'GHMC Official Portal — Enforcement, Vigilance & Parking Rules',
      issuingAuthority: 'Greater Hyderabad Municipal Corporation (GHMC)',
      jurisdiction: 'GHMC limits, Telangana',
      url: 'https://www.ghmc.gov.in',
      publicationDate: null,
      publicationDateNote: 'Telangana G.O. Ms. No. 63 date not independently verified from gazette PDF here; confirm on ghmc.gov.in.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'GHMC Enforcement, Vigilance & Disaster Management (EV&DM) compliance reference, including the commercial complex rule referenced under Telangana G.O. Ms. No. 63.',
    eligibility: 'Commercial establishments, malls, and multiplexes within GHMC limits for the G.O. Ms. No. 63 rule; verify current exemptions and applicability.',
    fees: 'Commercial complexes: first 30 minutes referenced as free under G.O. Ms. No. 63; longer waivers may apply with an eligible shopping/movie bill. General street/MLCP fees are lot-specific.',
    deadlines: 'Not specified in this reference record.',
    tariffs: [],
    conflicts: [
      {
        type: 'rule_verification_needed',
        note: 'Exact bill-value thresholds and updated EV&DM notifications should be verified directly with GHMC before citing as binding in a formal dispute.',
      },
    ],
    officialRequirements: [
      'Check current commercial parking compliance directives issued by GHMC / EV&DM on ghmc.gov.in.',
    ],
    explanatoryTips: [
      'If a commercial complex denies the 30-minute window, save both the parking entry/exit timestamp slip and any store/movie bill (mask payment card digits first).',
    ],
    maintainerNotes: [
      'Attach authoritative Telangana G.O. Ms. No. 63 PDF URL once verified.',
    ],
    grievanceDestinations: [
      {
        label: 'GHMC official portal',
        url: 'https://www.ghmc.gov.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: null,
      email: null,
      address: null,
    },
    keywords: ['ghmc', 'hyderabad', 'telangana', 'mall', 'multiplex', '30 minutes free', 'go ms 63', 'evdm'],
  },
  {
    id: 'PRK-KA-BBMP-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Bengaluru Municipal Civic Grievance Portal (Sahaaya / Namma Bengaluru)',
    authorityLevel: 'municipal',
    issuingAuthority: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    jurisdiction: {
      scope: 'municipality',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      municipality: 'BBMP',
    },
    category: 'municipal_grievance',
    verificationStatus: 'conflicting',
    tariffDataStatus: 'missing',
    freshnessTier: 'grievance_portal',
    freshnessIntervalDays: 90,
    source: {
      title: 'Sahaaya / Namma Bengaluru Civic Grievance Portal',
      issuingAuthority: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
      jurisdiction: 'Bengaluru, Karnataka',
      url: 'https://nammabengaluru.org.in',
      publicationDate: null,
      publicationDateNote: 'Portal domain references include both legacy sahaaya.bbmp.gov.in and nammabengaluru.org.in.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'Municipal civic grievance channel (helpline 1533) for public property and municipal service issues in Bengaluru. Illegal/no-parking traffic violations are handled separately by Traffic Police.',
    eligibility: 'Applies to municipal civic issues inside BBMP limits. Paid commercial service-deficiency disputes go to consumer channels.',
    fees: 'No portal fee listed; active municipal parking tariff schedule is missing from this record.',
    deadlines: 'Not verified in this record.',
    tariffs: [],
    conflicts: [
      {
        type: 'portal_domain_transition',
        note: 'Legacy municipal guides cite sahaaya.bbmp.gov.in / bbmp.gov.in while newer listings reference nammabengaluru.org.in. Confirm the live BBMP grievance endpoint before submitting personal details.',
      },
    ],
    officialRequirements: [
      'Route municipal civic/public-space issues to BBMP Sahaaya (helpline 1533) and illegal footpath/no-parking obstructions to Bengaluru Traffic Police.',
    ],
    explanatoryTips: [
      'Before lodging a complaint, clarify whether the dispute involves a BBMP-managed lot, a private establishment, or a traffic violation.',
    ],
    maintainerNotes: [
      'Status marked conflicting until the canonical live BBMP `.gov.in` grievance URL and active parking tender tariff PDF are verified directly.',
    ],
    grievanceDestinations: [
      {
        label: 'Namma Bengaluru / Sahaaya civic portal',
        url: 'https://nammabengaluru.org.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: '1533',
      email: null,
      address: null,
    },
    keywords: ['bbmp', 'bengaluru', 'bangalore', 'karnataka', 'sahaaya', '1533', 'namma bengaluru'],
  },
  {
    id: 'PRK-IN-NCH-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'National Consumer Helpline (NCH) — Pre-Litigation Fee Dispute Channel',
    authorityLevel: 'central',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    jurisdiction: {
      scope: 'national',
      state: 'All India',
      district: null,
      municipality: null,
    },
    category: 'consumer_redressal',
    verificationStatus: 'verified',
    tariffDataStatus: 'not_applicable',
    freshnessTier: 'grievance_portal',
    freshnessIntervalDays: 90,
    source: {
      title: 'National Consumer Helpline (consumerhelpline.gov.in)',
      issuingAuthority: 'Department of Consumer Affairs, Government of India',
      jurisdiction: 'All India',
      url: 'https://consumerhelpline.gov.in',
      publicationDate: null,
      publicationDateNote: 'Ongoing national helpline service; verify working hours and convergence status on the live portal.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'Single-point pre-litigation platform for consumer grievances regarding overcharging, missing receipts, or service deficiency at paid commercial parking facilities.',
    eligibility: 'Applies where a consumer paid (or was billed) for a commercial parking service. Purely municipal/regulatory policy issues may be better suited to municipal grievance portals or CPGRAMS.',
    fees: 'Toll-free helpline numbers 1915 and 1800-11-4000 (no registration fee noted).',
    deadlines: 'Pre-litigation escalation; keep statutory limitation periods in mind if advancing to a Consumer Commission.',
    tariffs: [],
    conflicts: [],
    officialRequirements: [
      'Register online at consumerhelpline.gov.in or contact 1915 / 1800-11-4000 (Mon–Sun, 8:00 AM–8:00 PM except national holidays).',
      'Provide transaction/receipt details and merchant name directly on the official portal — do not enter payment credentials on Civic Help Setu.',
    ],
    explanatoryTips: [
      'Prepare a calm, factual timeline with entry time, exit time, posted rate, amount charged, and receipt number before calling or submitting.',
    ],
    maintainerNotes: [
      'Confirm WhatsApp/SMS (+91 8800001915) and email (nch-ca@gov.in) during each 90-day verification cycle.',
    ],
    grievanceDestinations: [
      {
        label: 'National Consumer Helpline portal',
        url: 'https://consumerhelpline.gov.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: '1915 / 1800-11-4000',
      email: 'nch-ca@gov.in',
      address: null,
    },
    keywords: ['nch', 'consumer helpline', '1915', 'overcharge', 'paid parking', 'mall', 'service deficiency', 'all india', 'national'],
  },
  {
    id: 'PRK-IN-EDK-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Consumer Commission Filing (e-Daakhil / e-Jagriti Reference)',
    authorityLevel: 'district',
    issuingAuthority: 'National / State / District Consumer Disputes Redressal Commissions',
    jurisdiction: {
      scope: 'district',
      state: 'All India',
      district: 'Jurisdictional District Commission',
      municipality: null,
    },
    category: 'consumer_redressal',
    verificationStatus: 'conflicting',
    tariffDataStatus: 'not_applicable',
    freshnessTier: 'grievance_portal',
    freshnessIntervalDays: 90,
    source: {
      title: 'e-Daakhil Consumer Commission Portal (verify e-Jagriti transition)',
      issuingAuthority: 'Consumer Disputes Redressal Commissions / Dept. of Consumer Affairs',
      jurisdiction: 'District / State / National Commissions, India',
      url: 'https://edakhil.nic.in',
      publicationDate: null,
      publicationDateNote: 'Filing portal references mention transition to integrated e-Jagriti framework; confirm live URL before filing.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'Formal consumer dispute redressal channel for paid-service deficiency claims (e.g. vehicle damage in a paid lot or persistent unfair overcharging after pre-litigation attempts).',
    eligibility: 'Formal paid-service consumer disputes only; not for illegal-parking traffic enforcement or general municipal rule grievances.',
    fees: 'Filing fees depend on claim value under Consumer Protection rules; exact slabs are not stored here — verify on the official portal.',
    deadlines: 'Verify statutory filing limitation periods directly on the official Consumer Commission portal or with legal aid.',
    tariffs: [],
    conflicts: [
      {
        type: 'portal_transition',
        note: 'Official sources reference both e-Daakhil (edakhil.nic.in) and the integrated e-Jagriti framework. Confirm the active filing destination before preparing final attachments.',
      },
    ],
    officialRequirements: [
      'Confirm the correct District, State, or National Commission based on claim value and location of the service/opposite party.',
    ],
    explanatoryTips: [
      'Attach copies of the receipt, tariff-board photo, written complaint to the operator, and any NCH docket reference.',
    ],
    maintainerNotes: [
      'Marked conflicting due to e-Daakhil -> e-Jagriti portal transition notice; verify canonical e-Jagriti `.gov.in` URL before upgrading status.',
    ],
    grievanceDestinations: [
      {
        label: 'e-Daakhil portal (check e-Jagriti redirect)',
        url: 'https://edakhil.nic.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: null,
      email: null,
      address: null,
    },
    keywords: ['edaakhil', 'e-jagriti', 'consumer commission', 'vehicle damage', 'formal complaint', 'district forum', 'all india'],
  },
  {
    id: 'PRK-IN-CPG-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'CPGRAMS — Public Authority Grievance Portal',
    authorityLevel: 'central',
    issuingAuthority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    jurisdiction: {
      scope: 'national',
      state: 'All India',
      district: null,
      municipality: null,
    },
    category: 'public_grievance_portal',
    verificationStatus: 'verified',
    tariffDataStatus: 'not_applicable',
    freshnessTier: 'grievance_portal',
    freshnessIntervalDays: 90,
    source: {
      title: 'CPGRAMS (pgportal.gov.in)',
      issuingAuthority: 'Department of Administrative Reforms & Public Grievances, Govt. of India',
      jurisdiction: 'Central Ministries / Participating State Departments, India',
      url: 'https://pgportal.gov.in',
      publicationDate: null,
      publicationDateNote: 'Ongoing Government of India portal.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      '24x7 online public grievance and tracking portal with an appeal option for unresolved service-delivery complaints against participating public authorities.',
    eligibility: 'Public authorities covered by CPGRAMS. Excludes RTI matters, sub-judice/court cases, religious matters, and purely private disputes with no government regulatory interface.',
    fees: 'No government filing fee.',
    deadlines: 'Retain the unique registration ID to track status and submit an appeal if dissatisfied with the officer response.',
    tariffs: [],
    conflicts: [],
    officialRequirements: [
      'Select the responsible ministry/department (or state government node where enabled) on pgportal.gov.in.',
      'Do not use CPGRAMS for RTI document requests or purely private commercial disputes.',
    ],
    explanatoryTips: [
      'Use municipal helplines (such as MCD 311 / BBMP Sahaaya) first for local lot-level complaints, then keep that ticket number if escalating.',
    ],
    maintainerNotes: [
      'Coverage of individual ULBs varies by state; verify participating authority list on pgportal.gov.in.',
    ],
    grievanceDestinations: [
      {
        label: 'CPGRAMS official portal',
        url: 'https://pgportal.gov.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: null,
      email: null,
      address: null,
    },
    keywords: ['cpgrams', 'pgportal', 'appeal', 'public authority', 'grievance', 'tracking', 'all india', 'central'],
  },
  {
    id: 'PRK-IN-RTI-001',
    schemaVersion: PARKING_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'RTI Online — Request Certified Parking Tenders & Tariff Schedules',
    authorityLevel: 'central',
    issuingAuthority: 'Department of Personnel & Training (DoPT) / Listed Public Authorities',
    jurisdiction: {
      scope: 'national',
      state: 'All India (Central & listed GNCTD authorities)',
      district: null,
      municipality: null,
    },
    category: 'rti_records',
    verificationStatus: 'partial',
    tariffDataStatus: 'unsupported',
    freshnessTier: 'statutory_rules',
    freshnessIntervalDays: 180,
    source: {
      title: 'RTI Online Portal (rtionline.gov.in)',
      issuingAuthority: 'Department of Personnel & Training, Government of India',
      jurisdiction: 'Central public authorities (separate state portals apply elsewhere)',
      url: 'https://www.rtionline.gov.in',
      publicationDate: null,
      publicationDateNote: 'Check live portal for the current list of onboarded public authorities and fee modes.',
      lastVerifiedDate: '2026-12-24',
    },
    summary:
      'Use Right to Information to request certified copies of parking tender terms, authorized contractor lists, Area Parking Plans, and official rate schedules.',
    eligibility: 'Supports Central public authorities and listed NCT of Delhi bodies (such as Transport Department). Municipalities in other states may require their own state RTI portal or offline filing.',
    fees: 'Statutory RTI application fee rules differ between central and state governments; verify the current fee directly on the applicable RTI portal.',
    deadlines: 'Verify statutory response and first-appeal timelines directly on the official RTI portal.',
    tariffs: [],
    conflicts: [],
    officialRequirements: [
      'Confirm that the target public authority is listed on rtionline.gov.in before filing online.',
      'Ask for specific existing records (lot ID, tender period, authorized tariff schedule) rather than open-ended legal opinions.',
    ],
    explanatoryTips: [
      'Keep your RTI question focused on the parking site name, date range, and copy of the approved tariff/tender notice.',
    ],
    maintainerNotes: [
      'Marked partial/unsupported for non-listed municipal bodies; state-specific RTI portal URLs should be added only after independent verification.',
    ],
    grievanceDestinations: [
      {
        label: 'RTI Online portal',
        url: 'https://www.rtionline.gov.in',
        channelType: 'portal',
      },
    ],
    contacts: {
      helpline: null,
      email: null,
      address: null,
    },
    keywords: ['rti', 'rtionline', 'tender', 'area parking plan', 'certified copy', 'public authority', 'contract'],
  },
];

const RECORD_RECONCILIATION_META = Object.freeze({
  'PRK-DEL-NDMC-001': {
    ruleTier: 'municipal',
    effectiveDate: null,
    effectiveDateNote: 'Base surface rate effective date not verified from a dated circular PDF; confirm active notice on ndmc.gov.in.',
    agencyScopeNote: 'NDMC sites only — does not apply to adjacent MCD, DDA, Cantonment, or private commercial lots.',
  },
  'PRK-DEL-MCD-001': {
    ruleTier: 'municipal',
    effectiveDate: null,
    effectiveDateNote: 'Effective dates vary per Area Parking Plan / tender cycle.',
    agencyScopeNote: 'MCD Remunerative Project Cell sites only (call 155305 / MCD 311).',
  },
  'PRK-DEL-TRN-001': {
    ruleTier: 'state',
    effectiveDate: null,
    effectiveDateNote: 'Rules adopted in 2019; exact gazette commencement date not yet verified in this record.',
    agencyScopeNote: 'GNCTD statutory framework governing parking agencies across NCT of Delhi.',
  },
  'PRK-NCR-CAQM-001': {
    ruleTier: 'agency',
    effectiveDate: null,
    effectiveDateNote: 'Dynamic GRAP orders activate and revoke by press note; verify the active date on caqm.nic.in.',
    agencyScopeNote: 'Statutory agency-specific air-quality directives implemented by NCR municipal bodies during active GRAP stages.',
  },
  'PRK-MH-BMC-001': {
    ruleTier: 'municipal',
    effectiveDate: null,
    effectiveDateNote: 'Circular effective dates vary by ward and pay-and-park tender.',
    agencyScopeNote: 'BMC / MCGM designated public parking lots within Mumbai municipal limits.',
  },
  'PRK-MH-PMC-001': {
    ruleTier: 'municipal',
    effectiveDate: null,
    effectiveDateNote: 'Facility tender effective dates differ by zone; verify on pmc.gov.in.',
    agencyScopeNote: 'PMC public pay-and-park and multi-level facilities in Pune.',
  },
  'PRK-TS-GHMC-001': {
    ruleTier: 'municipal',
    effectiveDate: null,
    effectiveDateNote: 'G.O. Ms. No. 63 effective date not independently verified from the gazette PDF here.',
    agencyScopeNote: 'GHMC / EV&DM commercial parking compliance rules within GHMC limits.',
  },
  'PRK-KA-BBMP-001': {
    ruleTier: 'municipal',
    effectiveDate: null,
    effectiveDateNote: 'Portal transition and active tariff effective date require verification.',
    agencyScopeNote: 'BBMP civic issues only; illegal no-parking enforcement belongs to Bengaluru Traffic Police.',
  },
  'PRK-IN-NCH-001': {
    ruleTier: 'national',
    effectiveDate: null,
    effectiveDateNote: 'Ongoing national consumer pre-litigation helpline; no single tariff effective date applies.',
    agencyScopeNote: 'Commercial paid-service overcharge or service deficiency disputes across India.',
  },
  'PRK-IN-EDK-001': {
    ruleTier: 'district',
    effectiveDate: null,
    effectiveDateNote: 'Portal transition to e-Jagriti ongoing; verify live filing rules before submitting.',
    agencyScopeNote: 'Jurisdictional District / State / National Consumer Commissions for formal complaints.',
  },
  'PRK-IN-CPG-001': {
    ruleTier: 'national',
    effectiveDate: null,
    effectiveDateNote: 'Ongoing central public grievance portal; authority onboarding varies by state.',
    agencyScopeNote: 'Participating public authorities only — excludes RTI requests, court matters, and private disputes.',
  },
  'PRK-IN-RTI-001': {
    ruleTier: 'national',
    effectiveDate: null,
    effectiveDateNote: 'Ongoing statutory RTI portal for central and listed public authorities.',
    agencyScopeNote: 'Central public authorities and listed GNCTD bodies only; other states use their own RTI portals.',
  },
});

export const PARKING_TARIFF_CATALOG = Object.freeze(
  RAW_PARKING_TARIFF_CATALOG.map((record) => {
    const meta = RECORD_RECONCILIATION_META[record.id] || {};
    const effectiveDate = meta.effectiveDate ?? record.source?.effectiveDate ?? null;
    const versionStatus =
      record.verificationStatus === 'conflicting'
        ? 'conflicting'
        : record.tariffDataStatus === 'missing'
          ? 'incomplete'
          : record.verificationStatus;
    return Object.freeze({
      ...record,
      ruleTier: meta.ruleTier || (record.authorityLevel === 'institutional' ? 'agency' : record.authorityLevel === 'central' ? 'national' : record.authorityLevel),
      agencyScopeNote: meta.agencyScopeNote || null,
      supersededBy: null,
      supersedes: null,
      source: Object.freeze({
        ...record.source,
        effectiveDate,
        effectiveDateNote: meta.effectiveDateNote || 'Effective date not verified; confirm active notice on the official portal.',
      }),
      sourceVersions: Object.freeze([
        Object.freeze({
          version: record.recordVersion || 1,
          publicationDate: record.source?.publicationDate ?? null,
          effectiveDate,
          lastVerifiedDate: record.source?.lastVerifiedDate ?? null,
          status: versionStatus,
          sourceUrl: record.source?.url || '',
          changeSummary:
            record.verificationStatus === 'conflicting'
              ? 'Initial catalog baseline flagged for portal/order conflict review.'
              : record.tariffDataStatus === 'missing'
                ? 'Initial catalog baseline — official tariff slab schedule not yet verified.'
                : 'Initial catalog baseline captured from inspected authoritative portal.',
        }),
      ]),
      amendmentHistory: Object.freeze([
        Object.freeze({
          version: record.recordVersion || 1,
          date: record.source?.lastVerifiedDate ?? null,
          type: 'catalog_baseline',
          summary: 'Verified portal metadata recorded without guessing unverified gazette dates or lot-specific slabs.',
          origin: 'official_reference',
        }),
      ]),
    });
  })
);
