/**
 * @file catalog.js
 * @description Official disaster-relief appeal/grievance sources, scheme & state
 * variations, deadline variation rules, evidence checklists, cross-links, and
 * plain-language glossary for Issue #8060.
 *
 * Honesty & provenance rules:
 * - Zero invented phone numbers, emails, office hours, payout amounts, or
 *   uniform statutory deadlines.
 * - Every official URL is HTTPS and restricted to government (.gov.in / .nic.in)
 *   or exact statutory/state-authority hosts cross-checked against existing
 *   Civic Help Setu disaster registries on 2026-12-30.
 * - Live portal uptime, active Government Orders (GOs), and event-specific
 *   filing windows are NOT fetched live and must be verified on the cited portal.
 */

export const CATALOG_SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_AFTER_DAYS = 180;

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
]);

export const ALLOWED_EXACT_OFFICIAL_HOSTS = Object.freeze([
  'cms.rbi.org.in',
  'www.osdma.org',
  'india.gov.in',
  'www.india.gov.in',
  'indiacode.nic.in',
  'www.indiacode.nic.in',
]);

export const SOURCE_HEALTH_META = Object.freeze({
  verified: { code: '[VERIFIED]', label: 'Verified (within 180 days)' },
  stale: { code: '[STALE]', label: 'Stale (>180 days — re-verify live)' },
  conflicting: { code: '[CONFLICT]', label: 'Conflicting official guidance' },
  unavailable: { code: '[UNAVAILABLE]', label: 'Source unavailable / unconfirmed' },
  incomplete: { code: '[INCOMPLETE]', label: 'Incomplete local detail' },
});

export const ISSUE_TYPES = Object.freeze([
  {
    id: 'delayed',
    label: 'Delayed application or pending payment',
    shortLabel: 'Delayed / Pending',
    summary:
      'Application, inspection, approval, or disbursement has no clear update or appears stuck between offices.',
  },
  {
    id: 'rejected',
    label: 'Rejected or closed application',
    shortLabel: 'Rejected / Closed',
    summary:
      'Claim or relief application was marked rejected, ineligible, duplicate, or closed without resolution.',
  },
  {
    id: 'recorded_incorrectly',
    label: 'Recorded incorrectly (damage, name, category, or plot/unit)',
    shortLabel: 'Recorded Incorrectly',
    summary:
      'Official entry shows wrong damage grade, missing affected member, wrong plot/household unit, or mistyped non-financial record detail.',
  },
]);

export const SCHEMES = Object.freeze([
  {
    id: 'sdrf_ndrf_ex_gratia',
    channelType: 'government_relief',
    name: 'SDRF / NDRF Ex-Gratia & Immediate Relief',
    shortLabel: 'SDRF / NDRF Relief',
    summary:
      'State/National Disaster Response Fund assistance for notified disasters (ex-gratia, emergency relief, temporary shelter/essentials, or notified loss categories).',
    competentAuthorityBaseline:
      'Tehsildar / Sub-Divisional Magistrate (SDM) and District Collectorate / District Disaster Management Authority (DDMA)',
    appealLadderBaseline: [
      {
        tier: 1,
        title: 'Local Relief Desk / Revenue Officer Review',
        action:
          'Request a written status note, deficiency list, or survey/record check with a stamped acknowledgment or diary number.',
        escalationTrigger:
          'No written update, missing survey entry, or clerical error after follow-up.',
        sourceId: 'mha_ndmindia',
      },
      {
        tier: 2,
        title: 'SDM / District Collector / DDMA Grievance Representation',
        action:
          'File a signed written grievance or review request citing the masked reference (if issued), disaster event date, and copies of enclosures kept offline.',
        escalationTrigger:
          'Rejection without written reasons, disputed assessment, or prolonged delay without sanction status.',
        sourceId: 'ndma_portal',
      },
      {
        tier: 3,
        title: 'State Relief Commissioner / State Grievance Portal',
        action:
          'Escalate through the State/UT Disaster Management Department or integrated State Grievance Portal with prior acknowledgment dates.',
        escalationTrigger:
          'Unresolved district grievance or cross-district / state-order discrepancy.',
        sourceId: 'india_gov_states',
      },
      {
        tier: 4,
        title: 'CPGRAMS / RTI / Free Legal Aid Support Check',
        action:
          'Where applicable, submit a central/routed grievance on CPGRAMS, seek file/status copies under RTI, or consult NALSA/DLSA for free legal aid regarding procedure.',
        escalationTrigger:
          'Persistent non-response, missing written rejection order, or need to understand formal statutory remedies.',
        sourceId: 'cpgrams',
      },
    ],
    deadlineProfile: {
      kind: 'order_dependent',
      summary:
        'No single national appeal day-limit applies across all SDRF/NDRF grievances. Deadlines depend on the active State/UT Government Order (GO) and district notification for that specific disaster event.',
      publishedWindowNote:
        'Check the exact notification/rejection letter date and the State/UT circular before assuming any day limit.',
      sourceId: 'mha_ndmindia',
      conflictingOptions: [],
    },
    sourceIds: ['mha_ndmindia', 'ndma_portal', 'pfms_portal', 'cpgrams'],
  },
  {
    id: 'house_damage_assistance',
    channelType: 'government_relief',
    name: 'Household / Dwelling Damage Assistance',
    shortLabel: 'House Damage Relief',
    summary:
      'Disaster-relief assistance for fully or partially damaged dwellings, huts, or affected household units assessed via field panchnama/survey.',
    competentAuthorityBaseline:
      'Patwari / Lekhpal / Ward Revenue Inspector → Tehsildar / BDO → District Collector / DDMA',
    appealLadderBaseline: [
      {
        tier: 1,
        title: 'Request Copy of Field Survey / Panchnama Entry',
        action:
          'Ask for the recorded damage category, inspection date, and household entry summary before filing an objection.',
        escalationTrigger:
          'Survey missed the dwelling, recorded a lower damage category, or omitted an affected household unit.',
        sourceId: 'mha_ndmindia',
      },
      {
        tier: 2,
        title: 'Written Re-Inspection / Correction Request (Tehsil / BDO / ULB)',
        action:
          'Submit a dated objection listing specific mismatches (date, location, unit count, or recorded category) and attach dated evidence offline.',
        escalationTrigger:
          'No re-inspection scheduled, rejection without written basis, or unchanged clerical mismatch.',
        sourceId: 'ndma_portal',
      },
      {
        tier: 3,
        title: 'District Collector / ADM Relief Branch Appeal',
        action:
          'Escalate with copies of the first representation, receipt/diary number, and any discrepancy between local notice and recorded decision.',
        escalationTrigger:
          'Dispute remains unresolved after district review or order appears superseded.',
        sourceId: 'india_gov_states',
      },
      {
        tier: 4,
        title: 'State Grievance Portal / CPGRAMS / Legal Aid',
        action:
          'Log unresolved procedural delays on the State Grievance Portal or CPGRAMS, or request recorded file notes via RTI.',
        escalationTrigger:
          'No written reasoned order received despite escalated requests.',
        sourceId: 'rti_online',
      },
    ],
    deadlineProfile: {
      kind: 'order_dependent',
      summary:
        'Objection and re-inspection windows for dwelling damage vary by State/UT relief manual and event-specific district notices.',
      publishedWindowNote:
        'Confirm whether your district order sets a fixed objection period from the date of survey notice or list publication.',
      sourceId: 'mha_ndmindia',
      conflictingOptions: [],
    },
    sourceIds: ['mha_ndmindia', 'ndma_portal', 'india_gov_states', 'rti_online'],
  },
  {
    id: 'crop_loss_input_subsidy',
    channelType: 'government_relief',
    name: 'State / SDRF Agricultural Crop-Loss Input Subsidy',
    shortLabel: 'Crop-Loss Input Subsidy',
    summary:
      'Government relief input subsidy for notified crop loss (separate from commercial or PMFBY crop insurance indemnity).',
    competentAuthorityBaseline:
      'Village Revenue Officer / Agriculture Assistant → Tehsildar / District Agriculture Officer → District Collector',
    appealLadderBaseline: [
      {
        tier: 1,
        title: 'Joint Field Verification Record Check (Revenue / Agriculture)',
        action:
          'Verify the recorded crop, affected area/percentage note, and survey list inclusion with the local Revenue or Agriculture office.',
        escalationTrigger:
          'Plot/crop omitted, incorrect area or loss band recorded, or delayed joint verification.',
        sourceId: 'mha_ndmindia',
      },
      {
        tier: 2,
        title: 'Written Objection to Tehsildar / District Agriculture Officer',
        action:
          'File a written correction or re-verification request keeping land/crop/sowing records outside this app.',
        escalationTrigger:
          'Unresolved omission or conflicting list between Revenue and Agriculture desks.',
        sourceId: 'india_gov_states',
      },
      {
        tier: 3,
        title: 'District Collector / State Relief Commissioner',
        action:
          'Escalate unresolved delay or exclusion referencing the State/UT input-subsidy notification.',
        escalationTrigger:
          'Pending disbursement after approval without status explanation, or disputed exclusion.',
        sourceId: 'dbt_bharat',
      },
      {
        tier: 4,
        title: 'State Grievance Portal / CPGRAMS / RTI',
        action:
          'Submit a procedural grievance or request sanction-list status/reasoned refusal copy.',
        escalationTrigger:
          'Persistent non-response or unclear reason for exclusion.',
        sourceId: 'cpgrams',
      },
    ],
    deadlineProfile: {
      kind: 'order_dependent',
      summary:
        'Crop-loss input subsidy objection windows differ across States/UTs and crop seasons; do not confuse SDRF input-subsidy rules with PMFBY insurance timelines.',
      publishedWindowNote:
        'Confirm both the state revenue department order and whether a separate PMFBY insurance policy applies (different authority and timeline).',
      sourceId: 'mha_ndmindia',
      conflictingOptions: [],
    },
    sourceIds: ['mha_ndmindia', 'dbt_bharat', 'pfms_portal', 'cpgrams'],
  },
  {
    id: 'pmfby_crop_insurance',
    channelType: 'insurance',
    name: 'PMFBY Crop Insurance Claim Grievance',
    shortLabel: 'PMFBY Insurance',
    summary:
      'Insurance claim dispute or delay under Pradhan Mantri Fasal Bima Yojana — handled by empanelled insurers and grievance committees, separate from SDRF/NDRF relief.',
    competentAuthorityBaseline:
      'Empanelled Insurance Company Grievance Officer → District Level Grievance Redressal Committee (DGRC) → State Level Grievance Redressal Committee (SLGRC)',
    appealLadderBaseline: [
      {
        tier: 1,
        title: 'Insurer / PMFBY Official Portal Grievance Registration',
        action:
          'Obtain the written claim/intimation status and register a ticket with the empanelled insurer or official PMFBY channel (do not send raw policy IDs into this tool).',
        escalationTrigger:
          'No written claim decision, missing intimation acknowledgment, or rejected claim reason unclear.',
        sourceId: 'pmfby_portal',
      },
      {
        tier: 2,
        title: 'District Level Grievance Redressal Committee (DGRC)',
        action:
          'Escalate insurer disputes, yield/crop-cutting record mismatches, or delayed settlements to the DGRC via the District Agriculture Officer.',
        escalationTrigger:
          'Insurer reply unsatisfactory, unresolved within published scheme process, or record mismatch.',
        sourceId: 'pmfby_portal',
      },
      {
        tier: 3,
        title: 'State Level Grievance Redressal Committee (SLGRC)',
        action:
          'If dissatisfied with DGRC resolution, appeal in writing to SLGRC with copies of insurer and DGRC records kept offline.',
        escalationTrigger:
          'Unresolved DGRC decision or contested scheme interpretation.',
        sourceId: 'pmfby_portal',
      },
      {
        tier: 4,
        title: 'IRDAI / RBI CMS (Bank Lapse) Check',
        action:
          'Check IRDAI grievance channels for insurer conduct issues, or RBI CMS specifically when a bank failed to forward premium/details or delayed credit.',
        escalationTrigger:
          'Suspected insurer service deficiency or bank-side processing error.',
        sourceId: 'irdai_portal',
      },
    ],
    deadlineProfile: {
      kind: 'published_scheme_check',
      summary:
        'PMFBY operational guidelines publish specific intimation and committee-escalation rules by season and revision year — verify the exact Operational Guidelines revision active for your insured season on pmfby.gov.in.',
      publishedWindowNote:
        'Do not rely on an outdated season circular or mix PMFBY insurance deadlines with SDRF government relief deadlines.',
      sourceId: 'pmfby_portal',
      conflictingOptions: [],
    },
    sourceIds: ['pmfby_portal', 'irdai_portal', 'rbi_cms'],
  },
  {
    id: 'state_relief_fund',
    channelType: 'government_relief',
    name: 'State Disaster / Special Relief Fund Assistance',
    shortLabel: 'State Relief Fund',
    summary:
      'State/UT-specific emergency relief, livelihood assistance, or supplementary ex-gratia announced via State Government Orders.',
    competentAuthorityBaseline:
      'Issuing State Relief Department / Block / Tehsil Nodal Office → District Collector / Relief Commissioner',
    appealLadderBaseline: [
      {
        tier: 1,
        title: 'Issuing Nodal Desk Verification',
        action:
          'Confirm which specific State Government Order (GO) governs the assistance and request written confirmation of current file stage.',
        escalationTrigger:
          'Order mismatch, missing portal entry, or delayed verification.',
        sourceId: 'india_gov_states',
      },
      {
        tier: 2,
        title: 'District Collector / State Relief Portal Grievance',
        action:
          'Lodge a dated representation citing the GO reference and masked case tracking detail on the State grievance portal.',
        escalationTrigger:
          'No reasoned response or incorrect recording of household/loss details.',
        sourceId: 'india_gov_states',
      },
      {
        tier: 3,
        title: 'State Relief Commissioner / Secretary',
        action:
          'Request administrative review if local authority cites outdated criteria or superseded GO.',
        escalationTrigger:
          'Conflicting local vs. state instructions or prolonged pending sanction.',
        sourceId: 'mha_ndmindia',
      },
      {
        tier: 4,
        title: 'CPGRAMS / RTI / Legal Aid Reference',
        action:
          'Use RTI to seek copies of orders and file movement, or NALSA/DLSA for free legal guidance on procedural options.',
        escalationTrigger:
          'Unresolved non-response after state-level escalation.',
        sourceId: 'nalsa_portal',
      },
    ],
    deadlineProfile: {
      kind: 'unavailable',
      summary:
        'Published timelines for State-specific supplementary relief funds are not consolidated in this static reference. Confirm directly from the operative State Government Order.',
      publishedWindowNote:
        'Treat any informal verbal deadline cautiously until confirmed in an official dated circular.',
      sourceId: 'india_gov_states',
      conflictingOptions: [],
    },
    sourceIds: ['india_gov_states', 'mha_ndmindia', 'nalsa_portal', 'cpgrams'],
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    id: 'all_india',
    code: 'IN',
    name: 'All India (National Baseline)',
    isFallback: true,
    department: 'Ministry of Home Affairs (DM Division) / State Relief Department',
    portalNote:
      'National framework baseline. Always confirm State/UT Government Orders and district collectorate notices for local procedures, forms, and filing windows.',
    sourceIds: ['mha_ndmindia', 'ndma_portal', 'india_gov_states', 'cpgrams'],
    deadlineOverride: null,
    conflictNote: '',
  },
  {
    id: 'up',
    code: 'UP',
    name: 'Uttar Pradesh',
    isFallback: false,
    department: 'Relief Commissioner Office, Revenue Department (Uttar Pradesh)',
    portalNote:
      'Two official UP Rahat domains appear across public documents (`rahat.up.gov.in` and `rahat.up.nic.in`). Verify active instructions on the live portal and use Jansunwai for state grievance tracking.',
    sourceIds: ['up_rahat_gov', 'up_rahat_nic', 'up_jansunwai', 'cpgrams'],
    deadlineOverride: {
      kind: 'conflicting',
      summary:
        'Conflicting portal references: confirm active filing windows on the current UP Relief Commissioner order rather than assuming a single deadline across domains.',
      publishedWindowNote:
        'Both official domains are shown side-by-side below without choosing a winner.',
      sourceId: 'up_rahat_gov',
      conflictingOptions: [
        {
          label: 'UP Relief Commissioner Portal (rahat.up.gov.in)',
          windowNote: 'Check active disaster GO / corrigendum published for your event.',
          sourceId: 'up_rahat_gov',
        },
        {
          label: 'UP Rahat Portal — NIC domain (rahat.up.nic.in)',
          windowNote: 'Verify whether circulars mirror or supersede older PDFs listed on the .gov.in portal.',
          sourceId: 'up_rahat_nic',
        },
      ],
    },
    conflictNote:
      'Official UP Rahat guidance is referenced across two domains (rahat.up.gov.in and rahat.up.nic.in). Confirm which circular is currently in force before citing a deadline.',
  },
  {
    id: 'od',
    code: 'OD',
    name: 'Odisha',
    isFallback: false,
    department: 'Revenue & Disaster Management Department / OSDMA',
    portalNote:
      'Cross-check district notices against State Revenue & Disaster Management orders and use Jana Sunani for grievance follow-up.',
    sourceIds: ['odisha_rdm', 'odisha_osdma', 'odisha_janasunani', 'odisha_gov'],
    deadlineOverride: {
      kind: 'conflicting',
      summary:
        'Illustrative conflict flagged in existing Civic Help Setu Odisha registry: district-level notices and state-level corrigenda can state different objection windows (exact dates depend on the operative order — confirm live on revenue.odisha.gov.in).',
      publishedWindowNote:
        'When a district notice and state corrigendum disagree, keep dated copies of both and ask the District Collectorate in writing which order governs your case.',
      sourceId: 'odisha_rdm',
      conflictingOptions: [
        {
          label: 'State Revenue & Disaster Management Dept. order',
          windowNote: 'Confirm the active state-level corrigendum and effective date directly on revenue.odisha.gov.in.',
          sourceId: 'odisha_rdm',
        },
        {
          label: 'District Collectorate / local event notice',
          windowNote: 'Check the notice issue date and whether a subsequent state addendum superseded the local period.',
          sourceId: 'odisha_osdma',
        },
      ],
    },
    conflictNote:
      'State corrigenda and district-level notices may specify different filing windows. Do not assume which controls without checking the official issue dates and superseding clause.',
  },
  {
    id: 'kl',
    code: 'KL',
    name: 'Kerala',
    isFallback: false,
    department: 'Kerala State Disaster Management Authority (KSDMA) / Revenue Dept.',
    portalNote:
      'Confirm event-specific rehabilitation or relief orders directly with KSDMA and your District Collectorate / Village Office.',
    sourceIds: ['kl_sdma', 'mha_ndmindia', 'cpgrams'],
    deadlineOverride: null,
    conflictNote: '',
  },
  {
    id: 'as',
    code: 'AS',
    name: 'Assam',
    isFallback: false,
    department: 'Assam State Disaster Management Authority (ASDMA) / District Administration',
    portalNote:
      'Active ASDMA portal domain is `asdma.assam.gov.in`. A legacy `asdma.gov.in` reference previously flagged in Civic Help Setu is marked unavailable — avoid relying on cached annexes from the unavailable endpoint.',
    sourceIds: ['as_asdma_active', 'as_asdma_legacy_unavailable', 'mha_ndmindia'],
    deadlineOverride: {
      kind: 'unavailable',
      summary:
        'Legacy annex reference (`asdma.gov.in`) is unavailable for verification. Confirm active Assam filing windows directly on `asdma.assam.gov.in` or your District Disaster Management Office notice board.',
      publishedWindowNote:
        'No static day count is displayed until verified on an active official circular.',
      sourceId: 'as_asdma_legacy_unavailable',
      conflictingOptions: [],
    },
    conflictNote: '',
  },
  {
    id: 'mh',
    code: 'MH',
    name: 'Maharashtra',
    isFallback: false,
    department: 'Government of Maharashtra Relief & Rehabilitation / District Collectorate',
    portalNote:
      'State-level disaster appeal timelines and local Tehsil/Municipal procedures are not fully consolidated here. Check your District Collectorate notice and active Government Resolution (GR).',
    sourceIds: ['mh_gov', 'mha_ndmindia', 'cpgrams'],
    deadlineOverride: {
      kind: 'unavailable',
      summary:
        'Local Maharashtra GR timelines and municipal disaster relief appeal windows are marked incomplete in this dataset.',
      publishedWindowNote:
        'Verify the exact GR number and date before submitting time-sensitive objections.',
      sourceId: 'mh_gov',
      conflictingOptions: [],
    },
    conflictNote: '',
  },
  {
    id: 'dl',
    code: 'DL',
    name: 'NCT of Delhi',
    isFallback: false,
    department: 'Delhi Disaster Management Authority (DDMA) / Revenue Department',
    portalNote:
      'Bundled Delhi source metadata is older than 180 days and automatically marked [STALE]. Re-verify live orders and SDM/District Magistrate procedures before acting.',
    sourceIds: ['dl_ddma_stale', 'mha_ndmindia', 'cpgrams'],
    deadlineOverride: {
      kind: 'order_dependent',
      summary:
        'Delhi disaster-relief source metadata is stale (>180 days since last verification). Confirm current orders directly on the official portal.',
      publishedWindowNote:
        'Do not treat older guidance as current without checking for amended orders.',
      sourceId: 'dl_ddma_stale',
      conflictingOptions: [],
    },
    conflictNote: '',
  },
  {
    id: 'wb',
    code: 'WB',
    name: 'West Bengal',
    isFallback: false,
    department: 'Disaster Management & Civil Defence Department, West Bengal',
    portalNote:
      'Verify district/block-level relief lists and grievance desk procedures via the West Bengal Disaster Management portal and local BDO/SDO notices.',
    sourceIds: ['wb_dmd', 'mha_ndmindia', 'cpgrams'],
    deadlineOverride: null,
    conflictNote: '',
  },
  {
    id: 'other',
    code: 'OTHER',
    name: 'Other State / Union Territory (Use All-India Fallback)',
    isFallback: true,
    department: 'Concerned State/UT Relief & Disaster Management Department',
    portalNote:
      'Specific State/UT rules for this selection are not bundled here. Falling back to the All-India framework and the official India.gov.in State/UT portal directory.',
    sourceIds: ['india_gov_states', 'mha_ndmindia', 'ndma_portal', 'cpgrams'],
    deadlineOverride: {
      kind: 'unavailable',
      summary:
        'State/UT-specific appeal timelines are not bundled for this selection. Use the official State/UT portal directory to locate your Relief Department orders.',
      publishedWindowNote:
        'Always verify local filing windows directly with your District Collectorate / Tehsildar.',
      sourceId: 'india_gov_states',
      conflictingOptions: [],
    },
    conflictNote: '',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'mha_ndmindia',
    title: 'Ministry of Home Affairs — Disaster Management Division (NDM India)',
    authority: 'Ministry of Home Affairs, Government of India',
    jurisdiction: 'All India (Central)',
    url: 'https://ndmindia.mha.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Publishes national SDRF/NDRF framework documents, advisories, and disaster management norms.',
  },
  {
    id: 'ndma_portal',
    title: 'National Disaster Management Authority (NDMA)',
    authority: 'NDMA, Government of India',
    jurisdiction: 'All India (Central)',
    url: 'https://ndma.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'National disaster guidelines, policy references, and institutional structure.',
  },
  {
    id: 'india_code',
    title: 'India Code — Digital Repository of Central Acts',
    authority: 'Ministry of Law and Justice, Government of India',
    jurisdiction: 'All India (Central)',
    url: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Statutory text repository for checking the Disaster Management Act and any amendments directly.',
  },
  {
    id: 'india_gov_states',
    title: 'India.gov.in — Official Websites of States and Union Territories',
    authority: 'National Informatics Centre (NIC)',
    jurisdiction: 'All India (State/UT Directory)',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Authoritative fallback directory for locating State/UT Relief & Revenue Department portals.',
  },
  {
    id: 'cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    authority: 'DARPG, Government of India',
    jurisdiction: 'All India (Central & Linked State Grievances)',
    url: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Official public grievance portal for unresolved administrative delays or service failures.',
  },
  {
    id: 'pmfby_portal',
    title: 'Pradhan Mantri Fasal Bima Yojana (PMFBY) Official Portal',
    authority: 'Ministry of Agriculture & Farmers Welfare',
    jurisdiction: 'All India (Crop Insurance)',
    url: 'https://pmfby.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Official crop insurance portal for operational guidelines, claim stages, and grievance escalation.',
  },
  {
    id: 'irdai_portal',
    title: 'IRDAI — Insurance Regulatory and Development Authority of India',
    authority: 'IRDAI',
    jurisdiction: 'All India (Insurance Regulation)',
    url: 'https://irdai.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Regulatory reference for policyholder grievance redressal against insurers.',
  },
  {
    id: 'rbi_cms',
    title: 'RBI Complaint Management System (CMS)',
    authority: 'Reserve Bank of India',
    jurisdiction: 'All India (Regulated Banks & Payment Entities)',
    url: 'https://cms.rbi.org.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Bank/payment-intermediary complaint channel where a bank fails to forward premiums or credit approved funds.',
  },
  {
    id: 'pfms_portal',
    title: 'PFMS — Public Financial Management System',
    authority: 'Controller General of Accounts, Ministry of Finance',
    jurisdiction: 'All India (Treasury / DBT Tracking)',
    url: 'https://pfms.nic.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Reference portal for understanding central/state payment routing statuses (no live integration in this tool).',
  },
  {
    id: 'dbt_bharat',
    title: 'DBT Bharat Official Portal',
    authority: 'DBT Mission, Cabinet Secretariat',
    jurisdiction: 'All India (Direct Benefit Transfer)',
    url: 'https://dbtbharat.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Reference information on Direct Benefit Transfer workflows and beneficiary validation.',
  },
  {
    id: 'rti_online',
    title: 'RTI Online Portal',
    authority: 'Department of Personnel & Training (DoPT)',
    jurisdiction: 'All India (Central Public Authorities)',
    url: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Official portal for central RTI requests; State authorities use respective State RTI channels.',
  },
  {
    id: 'nalsa_portal',
    title: 'National Legal Services Authority (NALSA)',
    authority: 'NALSA',
    jurisdiction: 'All India (Free Legal Aid)',
    url: 'https://nalsa.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Reference for connecting with State/District Legal Services Authorities for free legal advice.',
  },
  {
    id: 'up_rahat_gov',
    title: 'UP Relief Commissioner (Rahat Portal — .gov.in)',
    authority: 'Relief Commissioner Office, Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh (UP)',
    url: 'https://rahat.up.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'conflicting',
    coverageNote:
      'Referenced alongside rahat.up.nic.in across public records. Confirm active Government Orders directly on the live portal.',
  },
  {
    id: 'up_rahat_nic',
    title: 'UP Rahat Portal (.nic.in domain)',
    authority: 'Relief Commissioner Office, Uttar Pradesh (NIC)',
    jurisdiction: 'Uttar Pradesh (UP)',
    url: 'https://rahat.up.nic.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'conflicting',
    coverageNote:
      'Secondary official domain referenced alongside rahat.up.gov.in. Verify whether circulars match current .gov.in notices.',
  },
  {
    id: 'up_jansunwai',
    title: 'UP Jansunwai — Samadhan Grievance Portal',
    authority: 'Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh (UP)',
    url: 'https://jansunwai.up.nic.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Official state-level grievance portal for tracking district/department follow-ups.',
  },
  {
    id: 'odisha_rdm',
    title: 'Odisha Revenue & Disaster Management Department',
    authority: 'Government of Odisha',
    jurisdiction: 'Odisha (OD)',
    url: 'https://revenue.odisha.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'conflicting',
    coverageNote:
      'Official department portal; verify active state corrigenda where district notices state different filing windows.',
  },
  {
    id: 'odisha_osdma',
    title: 'Odisha State Disaster Management Authority (OSDMA)',
    authority: 'OSDMA, Government of Odisha',
    jurisdiction: 'Odisha (OD)',
    url: 'https://www.osdma.org/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'State disaster management authority portal for advisories and preparedness references.',
  },
  {
    id: 'odisha_janasunani',
    title: 'Odisha Jana Sunani Grievance Portal',
    authority: 'Government of Odisha',
    jurisdiction: 'Odisha (OD)',
    url: 'https://janasunani.odisha.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'State public grievance filing and tracking portal.',
  },
  {
    id: 'odisha_gov',
    title: 'Government of Odisha Official Portal',
    authority: 'Government of Odisha',
    jurisdiction: 'Odisha (OD)',
    url: 'https://odisha.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Official state portal directory for department links and notices.',
  },
  {
    id: 'kl_sdma',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    authority: 'Government of Kerala',
    jurisdiction: 'Kerala (KL)',
    url: 'https://sdma.kerala.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Official Kerala authority portal for disaster alerts, orders, and guidance.',
  },
  {
    id: 'as_asdma_active',
    title: 'Assam State Disaster Management Authority (ASDMA — .assam.gov.in)',
    authority: 'Government of Assam',
    jurisdiction: 'Assam (AS)',
    url: 'https://asdma.assam.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Active ASDMA portal domain for Assam disaster management notices.',
  },
  {
    id: 'as_asdma_legacy_unavailable',
    title: 'ASDMA Legacy Reference (asdma.gov.in — Unavailable)',
    authority: 'Government of Assam (Legacy Reference)',
    jurisdiction: 'Assam (AS)',
    url: 'https://asdma.gov.in/',
    lastVerifiedAt: '2026-05-01',
    status: 'unavailable',
    coverageNote:
      'Legacy domain previously flagged unavailable in Civic Help Setu registry. Do not rely on cached circulars from this address.',
  },
  {
    id: 'mh_gov',
    title: 'Government of Maharashtra Official Portal',
    authority: 'Government of Maharashtra',
    jurisdiction: 'Maharashtra (MH)',
    url: 'https://maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'incomplete',
    coverageNote:
      'Local Government Resolutions (GRs) and district disaster appeal windows are not consolidated here.',
  },
  {
    id: 'dl_ddma_stale',
    title: 'NCT of Delhi — Disaster Management Portal',
    authority: 'Government of NCT of Delhi',
    jurisdiction: 'NCT of Delhi (DL)',
    url: 'https://delhi.gov.in/disaster-management',
    lastVerifiedAt: '2026-04-15',
    status: 'verified',
    coverageNote:
      'Deliberately retains older verification date (>180 days) to demonstrate automatic stale-data warning and re-verification prompting.',
  },
  {
    id: 'wb_dmd',
    title: 'West Bengal Disaster Management & Civil Defence Department',
    authority: 'Government of West Bengal',
    jurisdiction: 'West Bengal (WB)',
    url: 'https://wbdmd.gov.in/',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote:
      'Official state portal for disaster management notices and district reference links.',
  },
]);

export const EVIDENCE_ITEMS = Object.freeze([
  // Common to all pathways
  {
    id: 'event_notice_copy',
    label: 'Copy or date of the disaster notification / local public notice',
    note: 'Keep off-device or in your own folder; note the issuing office and date.',
    requirement: 'recommended',
    schemes: 'all',
    issues: 'all',
    sourceId: 'mha_ndmindia',
  },
  {
    id: 'masked_app_receipt',
    label: 'Original application receipt, portal acknowledgment, or inward diary number',
    note: 'Track only a masked hint in this tool — never paste raw Aadhaar, bank, or full claim numbers.',
    requirement: 'core',
    schemes: 'all',
    issues: 'all',
    sourceId: 'cpgrams',
  },
  {
    id: 'written_followup_log',
    label: 'Dated log of prior visits, written representations, and office responses',
    note: 'Helps show chronology when escalating from local office to district/state authority.',
    requirement: 'recommended',
    schemes: 'all',
    issues: 'all',
    sourceId: 'cpgrams',
  },
  // Missing-reference recovery items (included dynamically when hasReference === false)
  {
    id: 'missing_ref_diary_request',
    label: 'Written request asking for an inward/diary number or copy of the submission register entry',
    note: 'If no reference was given, keep a dated duplicate copy and request a stamped receiving endorsement.',
    requirement: 'core',
    schemes: 'all',
    issues: 'missing_reference',
    sourceId: 'cpgrams',
  },
  {
    id: 'missing_ref_alt_proof',
    label: 'Alternative filing proof (camp attendance slip, CSC receipt, postal dispatch slip, or SMS/date log)',
    note: 'Do not store personal mobile numbers or raw tracking codes inside this app.',
    requirement: 'recommended',
    schemes: 'all',
    issues: 'missing_reference',
    sourceId: 'ndma_portal',
  },
  // Delayed specific
  {
    id: 'delay_stage_note',
    label: 'Last recorded file stage (e.g., pending survey, pending SDM sign-off, pending treasury batch)',
    note: 'Ask the issuing desk which exact office currently holds the file.',
    requirement: 'core',
    schemes: 'all',
    issues: ['delayed'],
    sourceId: 'pfms_portal',
  },
  {
    id: 'delay_escalation_reminder',
    label: 'Copy of earlier reminder letter asking for written status and expected process step',
    note: 'Use neutral factual wording; do not assume a payout date unless published in an official order.',
    requirement: 'recommended',
    schemes: 'all',
    issues: ['delayed'],
    sourceId: 'cpgrams',
  },
  // Rejected specific
  {
    id: 'rejection_order_copy',
    label: 'Written rejection/closure order or screenshot of official rejection status',
    note: 'If only a verbal refusal was given, request written reasons with the cited rule/order number.',
    requirement: 'core',
    schemes: 'all',
    issues: ['rejected'],
    sourceId: 'rti_online',
  },
  {
    id: 'rejection_rebuttal_points',
    label: 'Point-by-point factual note addressing each stated reason for rejection',
    note: 'Reference the exact clause of the active Government Order or scheme guideline.',
    requirement: 'core',
    schemes: 'all',
    issues: ['rejected'],
    sourceId: 'india_code',
  },
  // Recorded incorrectly specific
  {
    id: 'record_mismatch_sheet',
    label: 'Two-column comparison sheet: "What is recorded" vs. "What supporting records show"',
    note: 'Cover wrong damage grade, missing member, wrong crop/area, or spelling mismatch without entering sensitive IDs here.',
    requirement: 'core',
    schemes: 'all',
    issues: ['recorded_incorrectly'],
    sourceId: 'ndma_portal',
  },
  {
    id: 'record_supporting_proof',
    label: 'Supporting official record copies kept offline (e.g., land/tenancy/residence/survey copy)',
    note: 'Do not upload files here — keep originals and copies offline for submission to the competent authority.',
    requirement: 'core',
    schemes: 'all',
    issues: ['recorded_incorrectly'],
    sourceId: 'mha_ndmindia',
  },
  // Scheme-specific
  {
    id: 'house_panchnama_copy',
    label: 'Field panchnama / dwelling-damage survey sheet or dated damage photographs (kept offline)',
    note: 'Confirm whether tenant/informal dwelling eligibility differs in your State/UT order.',
    requirement: 'core',
    schemes: ['house_damage_assistance'],
    issues: 'all',
    sourceId: 'mha_ndmindia',
  },
  {
    id: 'crop_joint_survey',
    label: 'Joint Revenue/Agriculture crop-loss list extract and seasonal sowing record (kept offline)',
    note: 'Keep SDRF input-subsidy paperwork separate from any PMFBY insurance claim.',
    requirement: 'core',
    schemes: ['crop_loss_input_subsidy'],
    issues: 'all',
    sourceId: 'mha_ndmindia',
  },
  {
    id: 'pmfby_intimation_proof',
    label: 'Proof of crop-loss intimation to insurer / portal / bank and insurer written reply (kept offline)',
    note: 'Store raw policy numbers offline; note only date and masked label here.',
    requirement: 'core',
    schemes: ['pmfby_crop_insurance'],
    issues: 'all',
    sourceId: 'pmfby_portal',
  },
  {
    id: 'pmfby_bank_forwarding',
    label: 'Bank acknowledgment showing premium debit / forwarding status (if bank lapse is suspected)',
    note: 'Relevant when evaluating whether to approach DGRC or RBI CMS for bank-side errors.',
    requirement: 'conditional',
    schemes: ['pmfby_crop_insurance'],
    issues: 'all',
    sourceId: 'rbi_cms',
  },
  {
    id: 'bank_seeding_check',
    label: 'Written confirmation from bank/treasury if payment returned or failed validation',
    note: 'If bank/Aadhaar seeding rejection is confirmed, also review Civic Help Setu’s dedicated bank-rejection navigator.',
    requirement: 'conditional',
    schemes: ['sdrf_ndrf_ex_gratia', 'house_damage_assistance', 'crop_loss_input_subsidy', 'state_relief_fund'],
    issues: ['delayed', 'rejected'],
    sourceId: 'dbt_bharat',
  },
]);

export const RELATED_CIVIC_HELP_TOOLS = Object.freeze([
  {
    to: '/learn/district-disaster-relief-status-hub',
    label: 'District disaster relief status & document hub',
    note: 'Organize initial application status checks and missing-document follow-ups.',
  },
  {
    to: '/learn/disaster-compensation-bank-rejection-navigator',
    label: 'Disaster compensation bank rejection & Aadhaar seeding navigator',
    note: 'Use when a claim is approved but credit failed due to bank/PFMS/NPCI seeding issues.',
  },
  {
    to: '/learn/disaster-relief-household-damage-claim-guide',
    label: 'Household damage assessment & claim guide',
    note: 'Guidance for initial field assessment, panchnama, and damage categories.',
  },
  {
    to: '/learn/state-disaster-compensation-rule-engine',
    label: 'State disaster compensation rule version & appeal comparison engine',
    note: 'Compare versioned orders, corrigenda, and editorial source-health flags.',
  },
  {
    to: '/learn/disaster-compensation-orders',
    label: 'Disaster compensation orders archive',
    note: 'Browse published order references.',
  },
  {
    to: '/disaster-relief-compensation-guide',
    label: 'General disaster relief compensation checklist',
    note: 'Introductory overview checklist.',
  },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'SDRF / NDRF',
    meaning:
      'State Disaster Response Fund / National Disaster Response Fund — government relief frameworks used for notified disasters. They are separate from commercial or crop insurance policies.',
    sourceId: 'mha_ndmindia',
  },
  {
    term: 'Ex-gratia',
    meaning:
      'Discretionary or guideline-based government relief payment after a notified disaster, distinct from court-awarded damages or insurance indemnity.',
    sourceId: 'mha_ndmindia',
  },
  {
    term: 'Acknowledgement / Diary Number',
    meaning:
      'A stamped inward number or portal token showing an office received your application or appeal on a specific date. If missing, request one in writing.',
    sourceId: 'cpgrams',
  },
  {
    term: 'Panchnama / Field Survey',
    meaning:
      'On-site official record documenting household, dwelling, or crop damage after a disaster event.',
    sourceId: 'ndma_portal',
  },
  {
    term: 'DGRC / SLGRC (PMFBY)',
    meaning:
      'District Level and State Level Grievance Redressal Committees under Pradhan Mantri Fasal Bima Yojana for resolving crop-insurance disputes.',
    sourceId: 'pmfby_portal',
  },
  {
    term: 'CPGRAMS',
    meaning:
      'Centralised Public Grievance Redress and Monitoring System — the official portal for lodging unresolved public-service grievances.',
    sourceId: 'cpgrams',
  },
  {
    term: 'Reasoned Written Order',
    meaning:
      'A dated written reply explaining why a claim was rejected or reduced and citing the relevant rule or circular. Needed to prepare a focused appeal.',
    sourceId: 'rti_online',
  },
  {
    term: 'Conflicting Guidance',
    meaning:
      'When two official notices, domains, or circulars appear to disagree on a rule or filing window. This tool displays both side-by-side without deciding which one wins.',
    sourceId: 'india_gov_states',
  },
]);
