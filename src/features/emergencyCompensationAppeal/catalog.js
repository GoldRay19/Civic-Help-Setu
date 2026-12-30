/**
 * @file catalog.js
 * @description Official disaster-relief appeal and grievance reference catalog
 * for Civic Help Setu Issue #8060.
 *
 * Provenance and honesty boundaries:
 * - Official URLs only (HTTPS on approved .gov.in / .nic.in or exact statutory
 *   authority hosts verified against government documentation and repo registries).
 * - Zero invented phone numbers, emails, office hours, payout amounts, or
 *   fabricated universal filing deadlines.
 * - Live portal uptime, event-specific Government Orders (GOs), and active
 *   circular revisions are NOT queried live.
 * - Re-verification target: every 180 days (STALE_AFTER_DAYS).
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
    label: 'Delayed application or pending relief payment',
    shortLabel: 'Delayed / Pending',
    summary:
      'Application, inspection, sanction, or bank transfer has no clear update or appears stalled across offices.',
  },
  {
    id: 'rejected',
    label: 'Rejected, ineligible, or closed application',
    shortLabel: 'Rejected / Closed',
    summary:
      'Application or claim was marked rejected, closed, duplicate, or ineligible without a clear resolution.',
  },
  {
    id: 'recorded_incorrectly',
    label: 'Recorded incorrectly (damage grade, member, plot, or spelling)',
    shortLabel: 'Recorded Incorrectly',
    summary:
      'Official entry lists the wrong damage category, omits an affected member, records the wrong plot/house unit, or has a clerical mismatch.',
  },
]);

export const SCHEMES = Object.freeze([
  {
    id: 'sdrf_ndrf_relief',
    channelType: 'government_relief',
    name: 'SDRF / NDRF Ex-Gratia & Immediate Relief',
    shortLabel: 'SDRF / NDRF Relief',
    summary:
      'Government assistance under State/National Disaster Response Fund norms for notified disasters (ex-gratia, emergency relief, or notified loss categories).',
    competentAuthorityBaseline:
      'Tehsildar / Sub-Divisional Magistrate (SDM) and District Collectorate / District Disaster Management Authority (DDMA)',
    appealLadder: [
      {
        tier: 1,
        title: 'Local Revenue / Relief Desk Review',
        action:
          'Request a written status note, deficiency memo, or survey record check and obtain a dated inward or diary acknowledgment.',
        escalationTrigger:
          'No written update, missing application entry, or clerical error after local follow-up.',
        sourceId: 'mha_ndmindia',
      },
      {
        tier: 2,
        title: 'SDM / District Collector / DDMA Representation',
        action:
          'Submit a signed written representation noting your disaster event date, masked reference label (if issued), and offline document list.',
        escalationTrigger:
          'Rejection without written reasons, disputed verification, or continued delay without sanction status.',
        sourceId: 'ndma_portal',
      },
      {
        tier: 3,
        title: 'State Relief Commissioner / State Grievance Portal',
        action:
          'Escalate through the State/UT Disaster Management Department or integrated State Grievance Portal referencing prior dated acknowledgments.',
        escalationTrigger:
          'Unresolved district representation or disagreement over State/UT relief order interpretation.',
        sourceId: 'india_gov_states',
      },
      {
        tier: 4,
        title: 'CPGRAMS / RTI / Free Legal Aid Check',
        action:
          'Where applicable, submit a routed public grievance on CPGRAMS, request recorded file status under RTI, or ask NALSA/DLSA for procedural guidance.',
        escalationTrigger:
          'Persistent non-response, missing written rejection order, or need to clarify formal remedies.',
        sourceId: 'cpgrams',
      },
    ],
    deadlineProfile: {
      kind: 'order_dependent',
      summary:
        'SDRF/NDRF relief application and appeal windows are NOT uniform nationwide. They depend on the notified disaster event and active State/UT Government Orders.',
      publishedWindowNote:
        'Check the active State/UT relief manual or district notice for any fixed objection window; if you received a written notice stating days, enter it in the Deadline Check below.',
      sourceId: 'mha_ndmindia',
      conflictingOptions: [],
    },
    sourceIds: ['mha_ndmindia', 'ndma_portal', 'india_gov_states', 'cpgrams', 'nalsa'],
  },
  {
    id: 'housing_damage_relief',
    channelType: 'government_relief',
    name: 'House / Dwelling Damage Relief Assistance',
    shortLabel: 'House Damage Relief',
    summary:
      'State/SDRF financial assistance for fully or partially damaged dwellings after a notified calamity, separate from private home insurance.',
    competentAuthorityBaseline:
      'Field Inspection Officer / Patwari or Village Officer → Tehsildar / Block Officer → SDM / District Collector / DDMA',
    appealLadder: [
      {
        tier: 1,
        title: 'Damage Assessment & Panchnama Record Check',
        action:
          'Ask to inspect the recorded dwelling damage grade, affected unit description, and survey date at the local revenue or relief office.',
        escalationTrigger:
          'Incorrect damage grade recorded, dwelling omitted from survey list, or unit attributed to the wrong person.',
        sourceId: 'mha_ndmindia',
      },
      {
        tier: 2,
        title: 'Re-Inspection / Objection Request to Tehsildar or SDM',
        action:
          'Submit a dated written objection asking for re-inspection or correction of the recorded entry; keep photographs and tenancy/ownership papers offline.',
        escalationTrigger:
          'Re-inspection refused without written note, or record still disagrees with actual damage.',
        sourceId: 'ndma_portal',
      },
      {
        tier: 3,
        title: 'District Collector / DDMA Appeal Representation',
        action:
          'Send a concise representation enclosing copies of earlier dated receipts and highlighting the specific mismatch between survey record and notice.',
        escalationTrigger:
          'Unresolved district delay, closure without reasons, or conflicting local instructions.',
        sourceId: 'india_gov_states',
      },
      {
        tier: 4,
        title: 'State Grievance Portal / RTI Record Request',
        action:
          'Escalate on the State Grievance Portal or CPGRAMS, or request the written survey/rejection note under RTI.',
        escalationTrigger:
          'No written decision or pending sanction list update after prior escalation.',
        sourceId: 'rti_online',
      },
    ],
    deadlineProfile: {
      kind: 'order_dependent',
      summary:
        'Objection and re-inspection deadlines for house damage vary by State/UT relief manual and event-specific district circular.',
      publishedWindowNote:
        'Confirm whether your district order counts days from the survey date, list publication date, or written rejection receipt date.',
      sourceId: 'mha_ndmindia',
      conflictingOptions: [],
    },
    sourceIds: ['mha_ndmindia', 'ndma_portal', 'india_gov_states', 'rti_online'],
  },
  {
    id: 'crop_input_subsidy',
    channelType: 'government_relief',
    name: 'State / SDRF Agricultural Crop-Loss Input Subsidy',
    shortLabel: 'Crop Input Subsidy',
    summary:
      'Government relief input subsidy for notified crop loss — a distinct channel from PMFBY commercial/subsidised crop insurance.',
    competentAuthorityBaseline:
      'Village Revenue / Agriculture Assistant → Tehsildar / District Agriculture Officer → District Collector',
    appealLadder: [
      {
        tier: 1,
        title: 'Joint Field Verification Check (Revenue & Agriculture)',
        action:
          'Check whether the plot, crop name, and recorded loss percentage appear accurately in the joint verification list.',
        escalationTrigger:
          'Plot omitted, wrong crop/area recorded, or mismatch between revenue and agriculture lists.',
        sourceId: 'mha_ndmindia',
      },
      {
        tier: 2,
        title: 'Written Objection to Tehsildar / District Agriculture Officer',
        action:
          'File a written correction or re-survey request with a stamped receipt; keep land/sowing documents outside this tool.',
        escalationTrigger:
          'Objection unacknowledged or joint survey conflict left unresolved.',
        sourceId: 'india_gov_states',
      },
      {
        tier: 3,
        title: 'District Collector / State Relief Commissioner',
        action:
          'Escalate unresolved exclusion or disbursement delay citing the State/UT input-subsidy order and prior receipt dates.',
        escalationTrigger:
          'Approved entry still unpaid without status update, or disputed rejection.',
        sourceId: 'dbt_bharat',
      },
      {
        tier: 4,
        title: 'State Grievance Portal / CPGRAMS / RTI',
        action:
          'Submit a procedural grievance or request sanction-list status and written reasons for exclusion.',
        escalationTrigger:
          'Persistent non-response after district-level escalation.',
        sourceId: 'cpgrams',
      },
    ],
    deadlineProfile: {
      kind: 'order_dependent',
      summary:
        'Input-subsidy objection deadlines vary by State/UT order and crop season. Do NOT apply PMFBY insurance timelines to SDRF input subsidy or vice versa.',
      publishedWindowNote:
        'Verify the active State/UT revenue circular and separately check whether a PMFBY policy also covers the same crop.',
      sourceId: 'mha_ndmindia',
      conflictingOptions: [],
    },
    sourceIds: ['mha_ndmindia', 'dbt_bharat', 'pfms_portal', 'cpgrams'],
  },
  {
    id: 'pmfby_insurance',
    channelType: 'insurance',
    name: 'PMFBY Crop Insurance Claim Grievance',
    shortLabel: 'PMFBY Insurance',
    summary:
      'Crop insurance delay, rejection, or record mismatch under Pradhan Mantri Fasal Bima Yojana — handled by empanelled insurers and grievance committees, separate from SDRF/NDRF relief.',
    competentAuthorityBaseline:
      'Empanelled Insurer / Block & District Agriculture Officer → DGRC (chaired by District Collector) → SLGRC (State Nodal Agriculture Dept.)',
    appealLadder: [
      {
        tier: 1,
        title: 'Block / District Agriculture Officer & Insurer Grievance',
        action:
          'Log the delay, rejection, or policy-record mismatch via the official PMFBY channel and obtain a ticket/intimation date (do not enter raw policy numbers here).',
        escalationTrigger:
          'No written resolution within the published 7-day officer review target, or unclear rejection reason.',
        sourceId: 'pmfby_portal',
      },
      {
        tier: 2,
        title: 'District Level Grievance Redressal Committee (DGRC / DLGRC)',
        action:
          'Escalate unresolved claim rejections, localized calamity disputes, or data mismatches to the DGRC chaired by the District Collector/DM.',
        escalationTrigger:
          'Insurer rejection stands, delay persists, or record discrepancy remains unresolved.',
        sourceId: 'pmfby_portal',
      },
      {
        tier: 3,
        title: 'State Level Grievance Redressal Committee (SLGRC / SGRC)',
        action:
          'File a written appeal against the DGRC decision within 15 days of receiving the decision, noting dates and masked reference labels.',
        escalationTrigger:
          'Disagreement with the DGRC ruling (published SLGRC disposal target is 15 days from appeal receipt).',
        sourceId: 'pmfby_portal',
      },
      {
        tier: 4,
        title: 'IRDAI Regulatory / Legal Aid Procedure Check',
        action:
          'Where general insurance service-standard issues persist, review published IRDAI grievance guidance or consult NALSA/DLSA regarding statutory options.',
        escalationTrigger:
          'Persistent non-compliance with published timelines or missing written committee order.',
        sourceId: 'irdai_portal',
      },
    ],
    deadlineProfile: {
      kind: 'published_tiered',
      summary:
        'Published PMFBY grievance tiers include a 7-day Block/District officer review target, a 15-day window to appeal a DGRC decision to SLGRC, and a 15-day SLGRC disposal target.',
      publishedWindowNote:
        'Confirm your specific Kharif/Rabi operational guidelines and State tender notification on pmfby.gov.in — policy cut-off and loss-intimation windows differ by season and state.',
      sourceId: 'pmfby_portal',
      initialTargetDays: 7,
      appealWindowDays: 15,
      appellateTargetDays: 15,
      triggerLabel: 'DGRC decision date',
      conflictingOptions: [],
    },
    sourceIds: ['pmfby_portal', 'irdai_portal', 'india_gov_states', 'nalsa'],
  },
  {
    id: 'dbt_bank_payment_failure',
    channelType: 'payment',
    name: 'Failed / Reversed Relief Payment (Bank / PFMS / DBT)',
    shortLabel: 'Failed Bank / DBT',
    summary:
      'Approved disaster-relief payment failed, bounced, reversed, or held due to bank/IFSC, inactive account, or Aadhaar/NPCI seeding mismatch.',
    competentAuthorityBaseline:
      'Sponsoring Relief Office (PFMS/DBT sanction) + Receiving Bank Grievance Officer → RBI Integrated Ombudsman (CMS)',
    appealLadder: [
      {
        tier: 1,
        title: 'Verify Reject Reason with Relief Office & Receiving Bank',
        action:
          'Request the written rejection code or credit-status memo from the disbursing office (PFMS/DBT side) and submit a dated written complaint to your bank.',
        escalationTrigger:
          'Payment shows failed/returned, account/IFSC mismatch recorded, or bank does not confirm credit status.',
        sourceId: 'pfms_portal',
      },
      {
        tier: 2,
        title: 'Bank Internal Grievance Escalation (Mandatory 30-Day Wait)',
        action:
          'Track the bank complaint date carefully. Under the RBI Integrated Ombudsman framework, approach the bank first and keep its ticket acknowledgment offline.',
        escalationTrigger:
          'Bank sends an unsatisfactory final reply, rejects liability, or 30 days pass without resolution.',
        sourceId: 'rbi_cms',
      },
      {
        tier: 3,
        title: 'RBI Integrated Ombudsman (CMS Portal)',
        action:
          'For bank/payment-entity failures only (not government eligibility decisions), file on cms.rbi.org.in within 90 days after the 30-day wait or unsatisfactory bank reply.',
        escalationTrigger:
          'Bank failed to resolve the DBT credit/reversal complaint within 30 days.',
        sourceId: 'rbi_cms',
      },
      {
        tier: 4,
        title: 'Re-Initiation Follow-Up with State Relief Office / CPGRAMS',
        action:
          'If the bank issue is corrected but the relief grant was not re-triggered, ask the disbursing department for re-initiation confirmation or escalate on CPGRAMS.',
        escalationTrigger:
          'Bank account is active/seeded yet sponsoring office has not re-sent the payment.',
        sourceId: 'dbt_bharat',
      },
    ],
    deadlineProfile: {
      kind: 'rbi_ombudsman',
      summary:
        'Under the RBI Integrated Ombudsman framework, submit a written complaint to the bank first, wait up to 30 days for a reply, then file on CMS within 90 days after the reply or 30-day expiry.',
      publishedWindowNote:
        'Separate bank-transfer failures (RBI CMS) from relief-eligibility rejections (Revenue/DDMA/CPGRAMS). Confirm active RBI Ombudsman rules on cms.rbi.org.in.',
      sourceId: 'rbi_cms',
      waitBeforeAppealDays: 30,
      appealWindowDays: 90,
      triggerLabel: 'written bank complaint or final reply date',
      conflictingOptions: [],
    },
    sourceIds: ['pfms_portal', 'dbt_bharat', 'rbi_cms', 'cpgrams'],
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    id: 'all_india',
    code: 'IN',
    name: 'All-India baseline / Other State or UT',
    department: 'State/UT Disaster Management Department & District Collectorate (DDMA)',
    isFallback: true,
    conflictNote: '',
    sourceIds: ['india_gov_states', 'mha_ndmindia', 'ndma_portal', 'cpgrams'],
    deadlineOverride: null,
  },
  {
    id: 'uttar_pradesh',
    code: 'UP',
    name: 'Uttar Pradesh',
    department: 'Office of the Relief Commissioner (UP) & Jansunwai (IGRS)',
    isFallback: false,
    conflictNote:
      'Conflicting official portal references exist across published records (rahat.up.gov.in and rahat.up.nic.in). Confirm which host currently serves your district disaster notice before submitting or trusting cached status.',
    sourceIds: ['up_rahat_gov', 'up_rahat_nic', 'up_jansunwai', 'cpgrams'],
    deadlineOverride: {
      kind: 'conflicting',
      summary:
        'CPGRAMS central guidance cites a 21-day resolution target while legacy circulars still cite 30 days, and UP district relief notices carry event-specific objection windows.',
      publishedWindowNote:
        'Verify your active district relief order on the live Relief Commissioner portal and check the exact Jansunwai / CPGRAMS ticket status.',
      sourceId: 'up_jansunwai',
      conflictingOptions: [
        {
          label: 'Legacy UP Relief Reference (.gov.in)',
          windowText: 'Event-specific — check active district notice',
          note: 'Historical circular host flagged for host discrepancy; verify live redirect.',
          sourceId: 'up_rahat_gov',
        },
        {
          label: 'UP Rahat Portal (.nic.in)',
          windowText: 'Event-specific — check beneficiary & disaster notice',
          note: 'Current Relief Commissioner portal host referenced for calamity tracking.',
          sourceId: 'up_rahat_nic',
        },
      ],
    },
  },
  {
    id: 'odisha',
    code: 'OD',
    name: 'Odisha',
    department: 'Revenue & Disaster Management Department / OSDMA & Jana Sunani',
    isFallback: false,
    conflictNote:
      'District-specific calamity notices and the Odisha Relief Code may list different re-verification or representation windows than older web references. Confirm both Revenue & DM Department orders and OSDMA notices.',
    sourceIds: ['odisha_rdm', 'odisha_osdma', 'odisha_janasunani'],
    deadlineOverride: {
      kind: 'conflicting',
      summary:
        'Conflicting guidance risk between the standing Odisha Relief Code and event-specific district calamity orders on re-survey/objection timelines.',
      publishedWindowNote:
        'Cross-check the latest Government Order issued for your specific cyclone, flood, or drought event on revenue.odisha.gov.in and www.osdma.org.',
      sourceId: 'odisha_rdm',
      conflictingOptions: [
        {
          label: 'Odisha Relief Code (Standing Manual)',
          windowText: 'Check current Relief Code chapter for event type',
          note: 'Standing administrative procedure hosted/referenced via OSDMA.',
          sourceId: 'odisha_osdma',
        },
        {
          label: 'Revenue & DM Event Notification',
          windowText: 'Event-specific notice window overrides generic summaries',
          note: 'District/State orders may modify survey objection dates after major events.',
          sourceId: 'odisha_rdm',
        },
      ],
    },
  },
  {
    id: 'kerala',
    code: 'KL',
    name: 'Kerala',
    department: 'Kerala State Disaster Management Authority (KSDMA) & District Collectorate',
    isFallback: false,
    conflictNote: '',
    sourceIds: ['kerala_sdma', 'mha_ndmindia', 'cpgrams'],
    deadlineOverride: null,
  },
  {
    id: 'assam',
    code: 'AS',
    name: 'Assam',
    department: 'Assam State Disaster Management Authority (ASDMA) & Revenue Circle Office',
    isFallback: false,
    conflictNote: '',
    sourceIds: ['assam_asdma_active', 'assam_asdma_legacy', 'mha_ndmindia'],
    deadlineOverride: null,
  },
  {
    id: 'maharashtra',
    code: 'MH',
    name: 'Maharashtra',
    department: 'Relief & Rehabilitation / Revenue Department & District Collectorate',
    isFallback: false,
    conflictNote: '',
    sourceIds: ['maharashtra_portal', 'mha_ndmindia', 'cpgrams'],
    deadlineOverride: {
      kind: 'incomplete',
      summary:
        'Consolidated Maharashtra disaster appeal deadlines are NOT bundled in this snapshot. Refer directly to your district Government Resolution (GR) and Tehsildar/Collector office notice.',
      publishedWindowNote:
        'Confirm event-specific GR timelines before assuming any fixed appeal cut-off.',
      sourceId: 'maharashtra_portal',
      conflictingOptions: [],
    },
  },
  {
    id: 'delhi',
    code: 'DL',
    name: 'NCT of Delhi',
    department: 'Revenue Department / Delhi Disaster Management Authority (DDMA)',
    isFallback: false,
    conflictNote: '',
    sourceIds: ['delhi_ddma', 'ndma_portal', 'cpgrams'],
    deadlineOverride: null,
  },
  {
    id: 'west_bengal',
    code: 'WB',
    name: 'West Bengal',
    department: 'Department of Disaster Management and Civil Defence (WBDMD)',
    isFallback: false,
    conflictNote: '',
    sourceIds: ['wb_dmd', 'mha_ndmindia', 'cpgrams'],
    deadlineOverride: null,
  },
]);

export const CPGRAMS_CONFLICT_NOTE = Object.freeze({
  title: 'Published CPGRAMS timeline variation (21 days vs 30 days)',
  summary:
    'DARPG updated the central CPGRAMS resolution target to 21 days, while some older circulars and web pages still mention 30 days. Both remain flagged here — check the active notice on pgportal.gov.in.',
  appealFilingWindowDays: 30,
  appellateTargetDays: 30,
  options: [
    {
      label: 'Updated DARPG CPGRAMS resolution target',
      days: 21,
      note: 'Maximum target for initial grievance disposal; interim reply expected if delayed.',
      sourceId: 'cpgrams',
    },
    {
      label: 'Legacy circular / older reference',
      days: 30,
      note: 'Still cited in older manuals and some state-routed notices.',
      sourceId: 'cpgrams',
    },
  ],
});

export const RTI_TIMELINE_REFERENCE = Object.freeze({
  pioResponseDays: 30,
  firstAppealFilingDays: 30,
  faaMinDays: 30,
  faaMaxDays: 45,
  secondAppealFilingDays: 90,
  sourceId: 'rti_online',
  note: 'Central RTI reference timelines under the RTI Act, 2005 (life-and-liberty requests have a 48-hour PIO window). State Information Commission rules apply to state authorities.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'mha_ndmindia',
    title: 'Disaster Management Division, MHA (NDM India)',
    authority: 'Ministry of Home Affairs, Government of India',
    url: 'https://ndmindia.mha.gov.in/',
    jurisdiction: 'All India',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Central SDRF/NDRF policy framework, norms, and recovery/reconstruction guidelines.',
  },
  {
    id: 'ndma_portal',
    title: 'National Disaster Management Authority (NDMA)',
    authority: 'NDMA, Government of India',
    url: 'https://ndma.gov.in/',
    jurisdiction: 'All India',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'National disaster management guidelines and statutory framework references.',
  },
  {
    id: 'india_gov_states',
    title: 'India.gov.in — States and Union Territories Directory',
    authority: 'National Portal of India',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    jurisdiction: 'All India',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Fallback directory to locate official State/UT disaster and revenue portals.',
  },
  {
    id: 'cpgrams',
    title: 'CPGRAMS (Centralised Public Grievance Redress & Monitoring System)',
    authority: 'DARPG, Government of India',
    url: 'https://pgportal.gov.in/',
    jurisdiction: 'All India (Central & Routed State Grievances)',
    lastVerifiedAt: '2026-12-30',
    status: 'conflicting',
    coverageNote: '21-day updated resolution target vs legacy 30-day references; 30-day appeal window after Poor rating.',
  },
  {
    id: 'pmfby_portal',
    title: 'PMFBY — National Crop Insurance Portal',
    authority: 'Ministry of Agriculture & Farmers Welfare',
    url: 'https://pmfby.gov.in/',
    jurisdiction: 'All India (Crop Insurance)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Crop insurance grievance framework (officer review, DGRC, SLGRC appeal tiers).',
  },
  {
    id: 'irdai_portal',
    title: 'Insurance Regulatory and Development Authority of India (IRDAI)',
    authority: 'IRDAI',
    url: 'https://irdai.gov.in/',
    jurisdiction: 'All India (Insurance Regulation)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Regulatory guidance on insurer grievance duties separate from government relief.',
  },
  {
    id: 'rbi_cms',
    title: 'RBI Complaint Management System (Integrated Ombudsman)',
    authority: 'Reserve Bank of India',
    url: 'https://cms.rbi.org.in/',
    jurisdiction: 'All India (Banks & Regulated Payment Entities)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Bank-transfer/DBT credit disputes after written bank complaint and 30-day wait (90-day filing window).',
  },
  {
    id: 'pfms_portal',
    title: 'Public Financial Management System (PFMS)',
    authority: 'Controller General of Accounts, Ministry of Finance',
    url: 'https://pfms.nic.in/',
    jurisdiction: 'All India',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Official government payment processing framework for relief DBT transfers.',
  },
  {
    id: 'dbt_bharat',
    title: 'DBT Bharat Portal',
    authority: 'Direct Benefit Transfer Mission, Government of India',
    url: 'https://dbtbharat.gov.in/',
    jurisdiction: 'All India',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Direct Benefit Transfer guidance and scheme transfer framework.',
  },
  {
    id: 'rti_online',
    title: 'RTI Online Portal',
    authority: 'DoPT, Government of India',
    url: 'https://rtionline.gov.in/',
    jurisdiction: 'All India (Central Public Authorities)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'RTI filing and First Appeal workflow (30-day PIO reply, 30-day First Appeal, 90-day Second Appeal).',
  },
  {
    id: 'nalsa',
    title: 'National Legal Services Authority (NALSA)',
    authority: 'NALSA',
    url: 'https://nalsa.gov.in/',
    jurisdiction: 'All India (Free Legal Aid)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Free legal aid guidance for residents needing procedural help beyond self-help checklists.',
  },
  {
    id: 'up_rahat_gov',
    title: 'UP Relief Commissioner Reference (.gov.in)',
    authority: 'Office of the Relief Commissioner, Uttar Pradesh',
    url: 'https://rahat.up.gov.in/',
    jurisdiction: 'Uttar Pradesh (UP)',
    lastVerifiedAt: '2026-12-30',
    status: 'conflicting',
    coverageNote: 'Listed alongside rahat.up.nic.in in public references; verify active host live.',
  },
  {
    id: 'up_rahat_nic',
    title: 'UP Rahat Portal (.nic.in)',
    authority: 'Office of the Relief Commissioner, Uttar Pradesh',
    url: 'https://rahat.up.nic.in/',
    jurisdiction: 'Uttar Pradesh (UP)',
    lastVerifiedAt: '2026-12-30',
    status: 'conflicting',
    coverageNote: 'Primary Relief Commissioner calamity tracking portal; verify alongside .gov.in references.',
  },
  {
    id: 'up_jansunwai',
    title: 'UP Jansunwai — Samadhan (IGRS)',
    authority: 'Government of Uttar Pradesh',
    url: 'https://jansunwai.up.nic.in/',
    jurisdiction: 'Uttar Pradesh (UP)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'State integrated grievance portal for delayed relief and local revenue escalations.',
  },
  {
    id: 'odisha_rdm',
    title: 'Revenue & Disaster Management Department, Odisha',
    authority: 'Government of Odisha',
    url: 'https://revenue.odisha.gov.in/',
    jurisdiction: 'Odisha (OD)',
    lastVerifiedAt: '2026-12-30',
    status: 'conflicting',
    coverageNote: 'Event-specific calamity orders may amend standing timelines; cross-check against Odisha Relief Code.',
  },
  {
    id: 'odisha_osdma',
    title: 'Odisha State Disaster Management Authority (OSDMA)',
    authority: 'OSDMA, Government of Odisha',
    url: 'https://www.osdma.org/',
    jurisdiction: 'Odisha (OD)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Odisha Relief Code reference and state disaster management information.',
  },
  {
    id: 'odisha_janasunani',
    title: 'Odisha Jana Sunani',
    authority: 'Government of Odisha',
    url: 'https://janasunani.odisha.gov.in/',
    jurisdiction: 'Odisha (OD)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'State public grievance portal for follow-up on delayed relief cases.',
  },
  {
    id: 'kerala_sdma',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    authority: 'Government of Kerala',
    url: 'https://sdma.kerala.gov.in/',
    jurisdiction: 'Kerala (KL)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'State disaster management orders and recovery references.',
  },
  {
    id: 'assam_asdma_active',
    title: 'Assam State Disaster Management Authority (Active Portal)',
    authority: 'Government of Assam',
    url: 'https://asdma.assam.gov.in/',
    jurisdiction: 'Assam (AS)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'Active ASDMA portal for Assam disaster management circulars and updates.',
  },
  {
    id: 'assam_asdma_legacy',
    title: 'ASDMA Legacy Host (Unconfirmed)',
    authority: 'Legacy Assam disaster reference',
    url: 'https://asdma.gov.in/',
    jurisdiction: 'Assam (AS)',
    lastVerifiedAt: '2026-04-20',
    status: 'unavailable',
    coverageNote: 'Legacy domain retained visibly as unavailable/unconfirmed; use asdma.assam.gov.in instead.',
  },
  {
    id: 'maharashtra_portal',
    title: 'Government of Maharashtra Portal',
    authority: 'Government of Maharashtra',
    url: 'https://maharashtra.gov.in/',
    jurisdiction: 'Maharashtra (MH)',
    lastVerifiedAt: '2026-12-30',
    status: 'incomplete',
    coverageNote: 'Consolidated district appeal deadlines are incomplete in this snapshot; check active district GR.',
  },
  {
    id: 'delhi_ddma',
    title: 'NCT of Delhi Disaster Management',
    authority: 'Government of NCT of Delhi',
    url: 'https://delhi.gov.in/disaster-management',
    jurisdiction: 'NCT of Delhi (DL)',
    lastVerifiedAt: '2026-04-15',
    status: 'verified',
    coverageNote: 'Reference last verified over 180 days ago — auto-flagged as stale until re-verified.',
  },
  {
    id: 'wb_dmd',
    title: 'West Bengal Disaster Management & Civil Defence',
    authority: 'Government of West Bengal',
    url: 'https://wbdmd.gov.in/',
    jurisdiction: 'West Bengal (WB)',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    coverageNote: 'State disaster management portal for notices and relief guidelines.',
  },
]);

export const EVIDENCE_ITEMS = Object.freeze([
  {
    id: 'ev_submission_proof',
    label: 'Copy/date of original application, survey entry, or inward diary slip (kept offline)',
    why: 'Establishes when the claim or grievance was received and anchors any deadline check.',
    schemes: 'all',
    issues: 'all',
    keepOfflineOnly: true,
    required: true,
  },
  {
    id: 'ev_missing_ref_note',
    label: 'Written request for a stamped diary/acknowledgment number (if none was issued)',
    why: 'If no reference number exists, create a dated written record proving you asked for one.',
    schemes: 'all',
    issues: ['delayed', 'rejected', 'recorded_incorrectly'],
    keepOfflineOnly: false,
    required: false,
  },
  {
    id: 'ev_written_rejection',
    label: 'Written rejection order, SMS text, or closure note (redact personal IDs before sharing)',
    why: 'Appeals must respond to the stated reason rather than assumptions; request written reasons if missing.',
    schemes: 'all',
    issues: ['rejected'],
    keepOfflineOnly: true,
    required: true,
  },
  {
    id: 'ev_follow_up_log',
    label: 'Chronological list of follow-up dates, office designations (no personal numbers), and outcomes',
    why: 'Shows prolonged delay or unreturned requests when escalating to SDM/Collector or CPGRAMS.',
    schemes: 'all',
    issues: ['delayed'],
    keepOfflineOnly: false,
    required: true,
  },
  {
    id: 'ev_correction_comparison',
    label: 'Side-by-side note comparing what is recorded vs. what should be corrected',
    why: 'Helps revenue/agriculture officers process clerical, unit, or damage-grade corrections quickly.',
    schemes: 'all',
    issues: ['recorded_incorrectly'],
    keepOfflineOnly: false,
    required: true,
  },
  {
    id: 'ev_survey_photos',
    label: 'Dated offline photographs/panchnama copy of dwelling or crop damage (do NOT upload here)',
    why: 'Supports re-inspection requests if damage grade or affected area was recorded incorrectly.',
    schemes: ['sdrf_ndrf_relief', 'housing_damage_relief', 'crop_input_subsidy', 'pmfby_insurance'],
    issues: ['rejected', 'recorded_incorrectly'],
    keepOfflineOnly: true,
    required: false,
  },
  {
    id: 'ev_land_crop_record',
    label: 'Relevant plot/sowing or occupancy record held securely offline',
    why: 'Confirms plot identity and crop season for crop-loss or dwelling disputes without exposing IDs.',
    schemes: ['housing_damage_relief', 'crop_input_subsidy', 'pmfby_insurance'],
    issues: 'all',
    keepOfflineOnly: true,
    required: false,
  },
  {
    id: 'ev_pmfby_intimation',
    label: 'PMFBY loss-intimation confirmation date and DGRC correspondence (keep raw policy ID offline)',
    why: 'Establishes the 15-day SLGRC appeal trigger after a DGRC decision.',
    schemes: ['pmfby_insurance'],
    issues: 'all',
    keepOfflineOnly: true,
    required: true,
  },
  {
    id: 'ev_bank_failure_code',
    label: 'Written PFMS/DBT failure reason or bank credit-status memo (never enter account/IFSC here)',
    why: 'Separates bank/seeding defects from government eligibility decisions.',
    schemes: ['dbt_bank_payment_failure'],
    issues: ['delayed', 'rejected'],
    keepOfflineOnly: true,
    required: true,
  },
  {
    id: 'ev_bank_complaint_receipt',
    label: 'Dated written bank complaint acknowledgment showing 30-day wait start date',
    why: 'Required before escalating a bank/DBT payment complaint to the RBI Integrated Ombudsman (CMS).',
    schemes: ['dbt_bank_payment_failure'],
    issues: 'all',
    keepOfflineOnly: true,
    required: true,
  },
]);

export const RELATED_TOOLS = Object.freeze([
  {
    label: 'District Disaster Relief Status Hub',
    to: '/learn/district-disaster-relief-status-hub',
    note: 'Track inspection notices and offline relief follow-up milestones.',
  },
  {
    label: 'Bank Rejection & Aadhaar Seeding Navigator',
    to: '/learn/disaster-compensation-bank-rejection-navigator',
    note: 'Troubleshoot failed PFMS/DBT credits and seeding rejections.',
  },
  {
    label: 'Household Damage Assessment & Claim Guide',
    to: '/learn/disaster-relief-household-damage-claim-guide',
    note: 'Prepare dwelling damage claims and understand field surveys.',
  },
  {
    label: 'State Disaster Compensation Rule Engine',
    to: '/learn/state-disaster-compensation-rule-engine',
    note: 'Compare versioned central/state relief rules and orders.',
  },
  {
    label: 'Disaster Compensation Government Orders',
    to: '/learn/disaster-compensation-orders',
    note: 'Inspect official central/state orders and amendment notes.',
  },
  {
    label: 'Disaster Relief Compensation Guide',
    to: '/disaster-relief-compensation',
    note: 'Checklist overview of disaster-relief compensation preparation.',
  },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'SDRF / NDRF',
    definition:
      'State and National Disaster Response Funds used for notified calamity relief norms. Distinct from commercial or subsidised insurance.',
  },
  {
    term: 'DDMA',
    definition:
      'District Disaster Management Authority, typically chaired by the District Collector / District Magistrate.',
  },
  {
    term: 'Panchnama / Field Survey',
    definition:
      'On-spot written damage record prepared by local revenue/agriculture officers with witnesses.',
  },
  {
    term: 'DGRC / SLGRC',
    definition:
      'District Level and State Level Grievance Redressal Committees that handle PMFBY crop insurance disputes.',
  },
  {
    term: 'PFMS / DBT',
    definition:
      'Public Financial Management System and Direct Benefit Transfer channels used to send approved government relief to bank accounts.',
  },
  {
    term: 'Masked Reference Label',
    definition:
      'A non-sensitive reminder such as "FL-****-42" or "Tehsil-Oct-Slip" that lets you organize follow-ups without storing raw official IDs.',
  },
  {
    term: 'Inward / Diary Number',
    definition:
      'A dated counter stamp or register number showing a government office received your written application or objection.',
  },
  {
    term: 'RTI First Appeal',
    definition:
      'A formal request under Section 19(1) of the RTI Act, 2005 when a Public Information Officer does not reply within 30 days or gives an incomplete reply.',
  },
]);
