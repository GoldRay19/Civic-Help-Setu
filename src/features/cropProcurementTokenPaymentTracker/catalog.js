/**
 * @file catalog.js
 * @description Reference catalog for Crop Procurement Centre Token & Payment Delay Tracker (Issue #7815).
 *
 * IMPORTANT: No live government portal integration is available in this app.
 * Every official portal entry is marked liveIntegration: false and is strictly for
 * manual citizen verification and workflow preparation.
 */

export const CATALOG_METADATA = {
  issueRef: 'Issue #7815',
  toolId: 'crop-procurement-token-payment-tracker',
  version: '1.0.0',
  lastReviewedDate: '2026-12-30',
  liveIntegrationAvailable: false,
  claimsRealTimeStatus: false,
  statusLabel: 'Reference workflow only — no real-time procurement status',
  nonLiveDisclosure:
    'This tracker does not connect to live mandi, e-procurement, bank, or PFMS APIs and cannot verify real-time token or payment status. Always verify notified MSP rates, slot rules, and payment credit directly through official state procurement portals, your bank passbook/SMS, or procurement centre receipts.',
};

export const WORKFLOW_STAGES = [
  {
    id: 'registration',
    step: 1,
    title: 'Official Procurement Centre Registration',
    summary:
      'Confirm farmer profile, land/sowing verification, active bank account seeding (DBT), and notified procurement centre mapping before the season cutoff.',
    keyChecks: [
      'Confirm farmer ID and sowing record match the notified crop and season.',
      'Verify bank account number, IFSC, and Aadhaar/DBT seeding status at your bank branch.',
      'Keep a printed or timestamped screenshot of your registration acknowledgement slip.',
    ],
  },
  {
    id: 'token',
    step: 2,
    title: 'Token or Appointment Scheduling',
    summary:
      'Track your official slot date, procurement centre name, time window, and cancellation or reschedule notices issued by the portal or society.',
    keyChecks: [
      'Record the token/appointment number (save masked last 4 digits locally), centre, and slot date.',
      'Check SMS or official portal notices the day before travel to spot rescheduled or cancelled tokens.',
      'If a token is cancelled without farmer request, preserve the SMS/notice and request written re-allotment.',
    ],
  },
  {
    id: 'quality',
    step: 3,
    title: 'Quality Assessment & Weighment Records',
    summary:
      'Document moisture reading, Fair Average Quality (FAQ) checks, electronic weighment, authorized deductions (if any), and signed procurement bill/J-Form.',
    keyChecks: [
      'Request electronic weighment slip (kanta parchi) showing gross, tare, and net weight.',
      'Ensure moisture reading and FAQ grade/rejection reasons are recorded in writing.',
      'Do not sign a blank receipt; verify accepted quintals match the weighed quantity.',
    ],
  },
  {
    id: 'payment',
    step: 4,
    title: 'Payment Status Channels & Reconciliation',
    summary:
      'Compare net expected value from your signed procurement receipt against actual bank credit and check official DBT/PFMS or state portal channels.',
    keyChecks: [
      'Calculate expected payout: (accepted quintals × notified MSP rate) − written authorized deductions.',
      'Cross-check bank passbook/UPI/SMS and state e-procurement payment ledger or PFMS status page.',
      'Flag any short payment, failed DBT, account mismatch, or delay beyond the state indicative window.',
    ],
  },
  {
    id: 'grievance',
    step: 5,
    title: 'Grievance Escalation & Evidence Pack',
    summary:
      'Follow the tiered escalation ladder with masked reference numbers, receipts, quality slips, and portal outage screenshots when delays or disputes occur.',
    keyChecks: [
      'Start at the procurement centre/society desk and obtain a dated diary or acknowledgement number.',
      'Escalate unresolved cancellations, quality disputes, or payment mismatches to the district nodal officer.',
      'If state portals are unavailable, submit a written grievance and keep stamped receipt copies.',
    ],
  },
];

export const SEASONS = [
  {
    id: 'kharif',
    label: 'Kharif (Monsoon)',
    typicalWindow: 'Procurement generally follows monsoon harvest (Oct–Jan, varies by state circular).',
    notes: 'Verify exact centre opening and token window dates on your state food/procurement portal.',
  },
  {
    id: 'rabi',
    label: 'Rabi (Winter)',
    typicalWindow: 'Procurement generally follows winter harvest (Mar–Jun, varies by state circular).',
    notes: 'Wheat, mustard, and chana registration often closes weeks before arrival starts.',
  },
  {
    id: 'zaid',
    label: 'Zaid / Summer',
    typicalWindow: 'Limited state-notified procurement windows (May–Aug, crop and state specific).',
    notes: 'Confirm whether your district has notified centres for summer crops before transporting produce.',
  },
];

export const CROPS = [
  {
    id: 'paddy',
    label: 'Paddy (Common / Grade A)',
    seasons: ['kharif', 'zaid'],
    qualityFocus: 'Moisture reading, damaged/discoloured grains, admixture, and variety classification.',
    unitLabel: 'quintals',
    mspNote: 'Verify current season MSP for Common vs Grade A paddy via CACP or official state circular.',
  },
  {
    id: 'wheat',
    label: 'Wheat',
    seasons: ['rabi'],
    qualityFocus: 'Moisture %, shrivelled/broken grains, foreign matter, and lustre check.',
    unitLabel: 'quintals',
    mspNote: 'Verify current season notified wheat MSP via CACP or official state circular.',
  },
  {
    id: 'chana',
    label: 'Gram (Chana)',
    seasons: ['rabi'],
    qualityFocus: 'Moisture %, foreign matter, damaged/weevilled pulses, and admixture %.',
    unitLabel: 'quintals',
    mspNote: 'Verify current PSS/state agency notified MSP for chana before procurement.',
  },
  {
    id: 'arhar',
    label: 'Tur / Arhar (Pigeon Pea)',
    seasons: ['kharif'],
    qualityFocus: 'Moisture %, broken/immature pulses, weevilled grains, and foreign matter.',
    unitLabel: 'quintals',
    mspNote: 'Verify current PSS/NAFED or state agency procurement circular for Tur/Arhar.',
  },
  {
    id: 'mustard',
    label: 'Mustard / Rapeseed',
    seasons: ['rabi'],
    qualityFocus: 'Moisture %, oilseed admixture, damaged seeds, and cleanliness.',
    unitLabel: 'quintals',
    mspNote: 'Verify current season notified mustard MSP and per-acre procurement ceiling.',
  },
  {
    id: 'soybean',
    label: 'Soybean',
    seasons: ['kharif'],
    qualityFocus: 'Moisture %, mechanically damaged seeds, foreign matter, and staining.',
    unitLabel: 'quintals',
    mspNote: 'Verify current season notified soybean MSP and designated PSS/state agency.',
  },
  {
    id: 'maize',
    label: 'Maize',
    seasons: ['kharif', 'zaid'],
    qualityFocus: 'Moisture %, fungus/discolouration, broken kernels, and admixture.',
    unitLabel: 'quintals',
    mspNote: 'Verify whether maize MSP procurement centres are active in your district this season.',
  },
  {
    id: 'cotton',
    label: 'Cotton (Kapas)',
    seasons: ['kharif'],
    qualityFocus: 'Staple length grade, moisture reading, trash content, and CCI moisture bands.',
    unitLabel: 'quintals',
    mspNote: 'Verify current medium vs long staple cotton MSP via CCI / CACP circulars.',
  },
];

export const NATIONAL_FALLBACK_CHANNELS = [
  {
    id: 'dfpd',
    label: 'Dept. of Food & Public Distribution (DFPD)',
    url: 'https://dfpd.gov.in',
    purpose: 'Central procurement policy, MSP circulars, and national foodgrain guidelines.',
    liveIntegration: false,
    manualVerificationOnly: true,
  },
  {
    id: 'cacp',
    label: 'Commission for Agricultural Costs & Prices (CACP)',
    url: 'https://cacp.da.gov.in',
    purpose: 'Official notified Minimum Support Price (MSP) reference reports by crop season.',
    liveIntegration: false,
    manualVerificationOnly: true,
  },
  {
    id: 'pfms',
    label: 'Public Financial Management System (PFMS)',
    url: 'https://pfms.nic.in',
    purpose: 'Check DBT payment credit status manually when state agency routes payments via PFMS.',
    liveIntegration: false,
    manualVerificationOnly: true,
  },
  {
    id: 'cpgrams',
    label: 'CPGRAMS (Central Public Grievance Portal)',
    url: 'https://pgportal.gov.in',
    purpose: 'Formal escalation if state/central procurement grievances remain unresolved.',
    liveIntegration: false,
    manualVerificationOnly: true,
  },
  {
    id: 'kcc',
    label: 'Kisan Call Centre (Toll-Free Helpline)',
    phone: '1800-180-1551',
    purpose: 'Voice guidance in regional languages when portals are unavailable or offline.',
    liveIntegration: false,
    manualVerificationOnly: true,
  },
];

export const STATE_CONFIGS = [
  {
    code: 'IN',
    name: 'All-India Baseline (MSP / PSS)',
    portalName: 'State Food & Civil Supplies / NAFED / FCI Portal',
    portalUrl: 'https://dfpd.gov.in',
    liveIntegration: false,
    manualVerificationOnly: true,
    registrationLeadNotes:
      'Register through your state procurement portal, PACS/cooperative society, or designated agency desk before the season deadline.',
    tokenRules:
      'Token/slot scheduling varies by state. Always confirm centre allotment, date window, and cancellation/re-booking rules from your official state circular.',
    paymentChannelName: 'Direct Benefit Transfer (DBT) / PFMS / Bank Passbook',
    paymentChannelUrl: 'https://pfms.nic.in',
    indicativeSlaDays: 7,
    slaNote: 'Indicative planning threshold only; verify official payment timeline in your state season circular.',
    receiptName: 'Signed Procurement Receipt / J-Form / Purchase Bill',
    offlineFallbackDesk: 'Designated Procurement Centre Desk, PACS/Society Office, or District Food & Civil Supplies Office',
    escalationTiers: [
      {
        tier: 1,
        authority: 'Procurement Centre In-Charge / PACS / Cooperative Secretary',
        channel: 'In-person written complaint with stamped copy',
        targetWindow: 'Same day to 2 working days',
      },
      {
        tier: 2,
        authority: 'District Food & Civil Supplies Officer / Mandi Secretary / Nodal Officer',
        channel: 'District office diary receipt or official state grievance desk',
        targetWindow: '3 to 7 working days',
      },
      {
        tier: 3,
        authority: 'State Food Commissioner / Procurement Directorate / CPGRAMS',
        channel: 'State grievance portal or https://pgportal.gov.in',
        targetWindow: 'Escalate if unresolved after Tier 2',
      },
    ],
  },
  {
    code: 'MP',
    name: 'Madhya Pradesh',
    portalName: 'MP e-Uparjan',
    portalUrl: 'https://mpeuparjan.nic.in',
    liveIntegration: false,
    manualVerificationOnly: true,
    registrationLeadNotes:
      'Farmer registration and slot booking occur via e-Uparjan centres, MP Online kiosks, or society desks; confirm land/sowing verification status.',
    tokenRules:
      'Slot booking assigns centre and date window. If a slot expires or is cancelled due to centre outage/weather, capture screenshot/SMS and check re-slot rules.',
    paymentChannelName: 'e-Uparjan DBT / Aadhaar-linked Bank Account / PFMS',
    paymentChannelUrl: 'https://mpeuparjan.nic.in',
    indicativeSlaDays: 7,
    slaNote: 'Verify current Rabi/Kharif e-Uparjan circular for exact payment cycle and bonus rules.',
    receiptName: 'e-Uparjan Purchase Receipt (Kharidi Receipt) & Weighment Slip',
    offlineFallbackDesk: 'Primary Cooperative Society (Samiti), Krishi Upaj Mandi desk, or District Supply Officer',
    escalationTiers: [
      {
        tier: 1,
        authority: 'Samiti Prabandhak / Procurement Centre Operator',
        channel: 'Written objection with purchase/slot slip copy',
        targetWindow: 'Same day to 2 working days',
      },
      {
        tier: 2,
        authority: 'District Supply Officer (DSO) / Sub-Divisional Magistrate (Revenue)',
        channel: 'District collectorate/DSO grievance counter',
        targetWindow: '3 to 7 working days',
      },
      {
        tier: 3,
        authority: 'State Food & Civil Supplies Directorate / CM Helpline / CPGRAMS',
        channel: 'Official state grievance desk or https://pgportal.gov.in',
        targetWindow: 'Escalate if unresolved after Tier 2',
      },
    ],
  },
  {
    code: 'HR',
    name: 'Haryana',
    portalName: 'e-Kharid Haryana',
    portalUrl: 'https://ekharid.haryana.gov.in',
    liveIntegration: false,
    manualVerificationOnly: true,
    registrationLeadNotes:
      'Verify crop sowing details on Meri Fasal Mera Byora before expecting mandi gate pass generation on e-Kharid.',
    tokenRules:
      'Gate passes / tokens depend on verified land and schedule quotas. Preserve expired or cancelled gate pass notices before re-scheduling.',
    paymentChannelName: 'e-Kharid DBT (Direct Bank Transfer) & Bank Passbook',
    paymentChannelUrl: 'https://ekharid.haryana.gov.in',
    indicativeSlaDays: 3,
    slaNote: 'Indicative reference threshold; verify current season e-Kharid payment circular for exact timeline.',
    receiptName: 'J-Form (Sale Form) & I-Form / Gate Pass Receipt',
    offlineFallbackDesk: 'Market Committee Secretary Office (Mandi Board) or DFSC Office',
    escalationTiers: [
      {
        tier: 1,
        authority: 'Mandi Auction Supervisor / Arhtiya / Agency Inspector',
        channel: 'Written note with gate pass and J-Form copy',
        targetWindow: 'Same day to 1 working day',
      },
      {
        tier: 2,
        authority: 'Market Committee Secretary / District Food & Supplies Controller (DFSC)',
        channel: 'Mandi office diary submission',
        targetWindow: '2 to 5 working days',
      },
      {
        tier: 3,
        authority: 'Haryana State Agricultural Marketing Board / State Grievance Portal',
        channel: 'Official state grievance desk or https://pgportal.gov.in',
        targetWindow: 'Escalate if unresolved after Tier 2',
      },
    ],
  },
  {
    code: 'PB',
    name: 'Punjab',
    portalName: 'Anaaj Kharid Portal',
    portalUrl: 'https://anaajkharid.in',
    liveIntegration: false,
    manualVerificationOnly: true,
    registrationLeadNotes:
      'Verify farmer registration, land records mapping, and bank account details through the official portal or procurement desk prior to arrival.',
    tokenRules:
      'Check mandi pass/slot notices directly on the portal or from the Market Committee; retain any cancellation SMS before travelling.',
    paymentChannelName: 'Anaaj Kharid DBT / PFMS / Bank Credit Verification',
    paymentChannelUrl: 'https://anaajkharid.in',
    indicativeSlaDays: 3,
    slaNote: 'Indicative reference threshold; verify active season Punjab procurement circulars.',
    receiptName: 'J-Form & Electronic Weighment Slip',
    offlineFallbackDesk: 'Market Committee Office (Mandi) or District Food & Civil Supplies Controller',
    escalationTiers: [
      {
        tier: 1,
        authority: 'Mandi Inspector / Procurement Agency Supervisor',
        channel: 'In-person written complaint with J-Form copy',
        targetWindow: 'Same day to 1 working day',
      },
      {
        tier: 2,
        authority: 'Market Committee Secretary / DFSC',
        channel: 'Stamped written representation at district office',
        targetWindow: '2 to 5 working days',
      },
      {
        tier: 3,
        authority: 'Food, Civil Supplies & Consumer Affairs Dept. / CPGRAMS',
        channel: 'Official state grievance portal or https://pgportal.gov.in',
        targetWindow: 'Escalate if unresolved after Tier 2',
      },
    ],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    portalName: 'UP Food & Civil Supplies (FCS)',
    portalUrl: 'https://fcs.up.gov.in',
    liveIntegration: false,
    manualVerificationOnly: true,
    registrationLeadNotes:
      'Complete farmer registration and revenue/land verification on the official UP FCS portal and carry verified printout/SMS to the centre.',
    tokenRules:
      'Token/slot validity is governed by season procurement guidelines; confirm centre opening status before hiring transport.',
    paymentChannelName: 'PFMS / Aadhaar-seeded DBT Bank Transfer',
    paymentChannelUrl: 'https://pfms.nic.in',
    indicativeSlaDays: 7,
    slaNote: 'Indicative planning window; check official UP FCS season circular for current timeline.',
    receiptName: 'Signed Purchase Receipt, Moisture Note & Weighment Slip',
    offlineFallbackDesk: 'Regional Food Controller / District Food Marketing Officer (DFMO) office',
    escalationTiers: [
      {
        tier: 1,
        authority: 'Kendra Prabhari (Procurement Centre In-Charge)',
        channel: 'Written request with receipt and token details',
        targetWindow: 'Same day to 2 working days',
      },
      {
        tier: 2,
        authority: 'District Food Marketing Officer (DFMO) / Tehsil Nodal',
        channel: 'District office diary receipt',
        targetWindow: '3 to 7 working days',
      },
      {
        tier: 3,
        authority: 'Food Commissioner UP / State Grievance Portal / CPGRAMS',
        channel: 'Official state grievance portal or https://pgportal.gov.in',
        targetWindow: 'Escalate if unresolved after Tier 2',
      },
    ],
  },
  {
    code: 'OD',
    name: 'Odisha',
    portalName: 'Odisha Food & Civil Supplies (P-PAS)',
    portalUrl: 'https://foododisha.in',
    liveIntegration: false,
    manualVerificationOnly: true,
    registrationLeadNotes:
      'Confirm PACS/LAMPCS farmer registration and Aadhaar-seeded bank verification prior to token issuance.',
    tokenRules:
      'Tokens carry expiry dates and mandi allotments; if cancelled or lapsed due to portal/mill outage, request written PACS log and fresh token.',
    paymentChannelName: 'P-PAS Online DBT / Bank Passbook Verification',
    paymentChannelUrl: 'https://foododisha.in',
    indicativeSlaDays: 3,
    slaNote: 'Indicative reference threshold; verify active KMS/RMS Odisha procurement circulars.',
    receiptName: 'Vendor Receipt (TP / Procurement Slip) & Weighment Record',
    offlineFallbackDesk: 'PACS / LAMPCS Secretary or District Civil Supplies Officer (CSO)',
    escalationTiers: [
      {
        tier: 1,
        authority: 'PACS / LAMPCS Secretary & Mandi Analyst',
        channel: 'Written record with token and vendor receipt copy',
        targetWindow: 'Same day to 2 working days',
      },
      {
        tier: 2,
        authority: 'District Civil Supplies Officer (CSO) / District Collectorate',
        channel: 'Stamped grievance petition at CSO desk',
        targetWindow: '3 to 7 working days',
      },
      {
        tier: 3,
        authority: 'Dept. of Food Supplies & Consumer Welfare / CPGRAMS',
        channel: 'Official state grievance portal or https://pgportal.gov.in',
        targetWindow: 'Escalate if unresolved after Tier 2',
      },
    ],
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    portalName: 'State Marketing / NAFED / PSS Procurement Desk',
    portalUrl: 'https://dfpd.gov.in',
    liveIntegration: false,
    manualVerificationOnly: true,
    registrationLeadNotes:
      'Confirm state agency/APMC online registration window, 7/12 crop entry (Pik Pahani), and bank passbook verification before arrival.',
    tokenRules:
      'SMS/token calls depend on warehouse and moisture-grade intake schedules; preserve all SMS notices and printed lists.',
    paymentChannelName: 'Agency DBT / PFMS / NEFT Bank Credit',
    paymentChannelUrl: 'https://pfms.nic.in',
    indicativeSlaDays: 7,
    slaNote: 'Verify active state marketing federation or NAFED/CCI season circular for exact SLA.',
    receiptName: 'APMC/Agency Purchase Receipt, Moisture Slip & Kanta Parchi',
    offlineFallbackDesk: 'APMC Secretary Desk, Taluka Marketing Officer, or District Supply Officer',
    escalationTiers: [
      {
        tier: 1,
        authority: 'Procurement Centre Manager / Sub-Agent',
        channel: 'Written note with weight & moisture slip copies',
        targetWindow: 'Same day to 2 working days',
      },
      {
        tier: 2,
        authority: 'District Marketing Officer / District Supply Officer / APMC Secretary',
        channel: 'District office stamped receipt',
        targetWindow: '3 to 7 working days',
      },
      {
        tier: 3,
        authority: 'State Co-operation & Marketing Dept. / CPGRAMS',
        channel: 'Official state grievance portal or https://pgportal.gov.in',
        targetWindow: 'Escalate if unresolved after Tier 2',
      },
    ],
  },
  {
    code: 'TG',
    name: 'Telangana',
    portalName: 'Telangana Civil Supplies / IKP-PACS Procurement',
    portalUrl: 'https://dfpd.gov.in',
    liveIntegration: false,
    manualVerificationOnly: true,
    registrationLeadNotes:
      'Confirm rythu registration, Aadhaar/bank details, and notified IKP/PACS procurement centre mapping locally.',
    tokenRules:
      'Centre token queues govern paddy/crop arrival. Record token issue date and moisture test outcome before unloading.',
    paymentChannelName: 'State DBT / Bank Account Credit Verification',
    paymentChannelUrl: 'https://pfms.nic.in',
    indicativeSlaDays: 7,
    slaNote: 'Verify current Vanakalam / Yasangi season circular from Civil Supplies department.',
    receiptName: 'Truck Sheet / Procurement Acknowledgement Slip & Weighment Note',
    offlineFallbackDesk: 'IKP/PACS Centre Office, Mandal Tahsildar, or District Civil Supplies Officer',
    escalationTiers: [
      {
        tier: 1,
        authority: 'Procurement Centre Organizer (IKP / PACS)',
        channel: 'Written complaint with token and weighment slip',
        targetWindow: 'Same day to 2 working days',
      },
      {
        tier: 2,
        authority: 'District Civil Supplies Officer / Additional Collector',
        channel: 'District grievance counter acknowledgement',
        targetWindow: '3 to 7 working days',
      },
      {
        tier: 3,
        authority: 'Commissioner of Civil Supplies / CPGRAMS',
        channel: 'Official state grievance portal or https://pgportal.gov.in',
        targetWindow: 'Escalate if unresolved after Tier 2',
      },
    ],
  },
  {
    code: 'CG',
    name: 'Chhattisgarh',
    portalName: 'Chhattisgarh Paddy/Crop Procurement Portal (Verify Official Link)',
    portalUrl: 'https://dfpd.gov.in',
    liveIntegration: false,
    manualVerificationOnly: true,
    registrationLeadNotes:
      'Confirm cooperative society (Samiti) registration, land verification, and active season token quota before travel.',
    tokenRules:
      'Tokens have strict validity dates and per-day centre capacity. If a token is cancelled or fails to generate, retain the error screen and visit the Samiti desk.',
    paymentChannelName: 'Direct Bank Transfer / Cooperative Bank Ledger',
    paymentChannelUrl: 'https://pfms.nic.in',
    indicativeSlaDays: 7,
    slaNote: 'Verify current season Chhattisgarh circular for MSP credit and separate instalment rules.',
    receiptName: 'Society Purchase Slip (Kharidi Patrak) & Electronic Weight Slip',
    offlineFallbackDesk: 'Primary Cooperative Society (Samiti), District Nodal Bank, or Food Officer',
    escalationTiers: [
      {
        tier: 1,
        authority: 'Society Manager (Samiti Prabandhak)',
        channel: 'Written complaint with token & purchase slip copy',
        targetWindow: 'Same day to 2 working days',
      },
      {
        tier: 2,
        authority: 'District Food Officer / District Marketing Officer',
        channel: 'District collectorate/food office receipt',
        targetWindow: '3 to 7 working days',
      },
      {
        tier: 3,
        authority: 'State Food & Civil Supplies Dept. / CPGRAMS',
        channel: 'Official state grievance portal or https://pgportal.gov.in',
        targetWindow: 'Escalate if unresolved after Tier 2',
      },
    ],
  },
];

export const RECEIPT_CHECKLIST_ITEMS = [
  {
    id: 'registration_slip',
    stage: 'registration',
    title: 'Registration acknowledgement slip',
    detail: 'Printed copy or timestamped screenshot showing notified season, crop, and centre mapping (mask Aadhaar/bank before sharing).',
  },
  {
    id: 'bank_seeding_proof',
    stage: 'registration',
    title: 'Active bank & DBT seeding confirmation',
    detail: 'Passbook front page note or bank SMS confirming account is active and seeded for DBT.',
  },
  {
    id: 'token_notice',
    stage: 'token',
    title: 'Token / appointment pass or cancellation notice',
    detail: 'SMS, printed token, or timestamped portal screenshot showing date, slot window, or cancellation reason.',
  },
  {
    id: 'gate_entry_slip',
    stage: 'token',
    title: 'Mandi gate-entry or queue log',
    detail: 'Arrival date/time record or supervisor entry proving timely arrival at the centre.',
  },
  {
    id: 'quality_moisture_slip',
    stage: 'quality',
    title: 'Moisture & quality assessment record (FAQ)',
    detail: 'Written moisture reading, grade/rejection note, and reason for any deduction or re-cleaning demand.',
  },
  {
    id: 'weighment_slip',
    stage: 'quality',
    title: 'Electronic weighment slip (kanta parchi)',
    detail: 'Shows gross weight, tare weight, net accepted weight, and bag count.',
  },
  {
    id: 'procurement_bill',
    stage: 'payment',
    title: 'Signed procurement bill / J-Form / purchase receipt',
    detail: 'Signed receipt stating accepted quintals, notified MSP rate, written deductions, and net payable amount.',
  },
  {
    id: 'payment_trace',
    stage: 'payment',
    title: 'Bank passbook update / PFMS status screenshot',
    detail: 'Dated passbook line, SMS credit alert, or failed/rejected DBT reference (never paste full account numbers).',
  },
  {
    id: 'grievance_docket',
    stage: 'grievance',
    title: 'Grievance diary receipt / portal outage proof',
    detail: 'Stamped complaint copy, docket ID, or dated outage screenshot if the official portal was unavailable.',
  },
];

export const PORTAL_STATUS_OPTIONS = [
  { id: 'unknown', label: 'Not checked today (reference mode)' },
  { id: 'reachable_unverified', label: 'Portal opens, status unverified locally' },
  { id: 'degraded', label: 'Slow / intermittent / partial errors' },
  { id: 'maintenance', label: 'Scheduled maintenance banner shown' },
  { id: 'unavailable', label: 'Portal unavailable / down / unreachable' },
];

export const TOKEN_STATUS_OPTIONS = [
  { id: 'not_issued', label: 'Not yet issued / waiting for slot' },
  { id: 'active', label: 'Active scheduled token' },
  { id: 'rescheduled', label: 'Rescheduled by centre or portal' },
  { id: 'expired', label: 'Slot date passed / expired' },
  { id: 'cancelled_by_centre', label: 'Cancelled by procurement centre' },
  { id: 'cancelled_by_portal', label: 'Cancelled by portal / system error' },
  { id: 'cancelled_by_farmer', label: 'Cancelled by farmer (voluntary)' },
  { id: 'completed', label: 'Completed (produce weighed & received)' },
];

export const PAYMENT_STATUS_OPTIONS = [
  { id: 'not_started', label: 'Procurement not completed yet' },
  { id: 'pending_processing', label: 'Pending / awaiting bank credit' },
  { id: 'partially_paid', label: 'Partially paid / less than receipt' },
  { id: 'paid_in_full', label: 'Credit received (verify amount)' },
  { id: 'dbt_failed_bounced', label: 'DBT failed / returned / bounced' },
  { id: 'account_mismatch', label: 'Wrong bank / account-seeding mismatch' },
];

export const QUALITY_ASSESSMENT_OPTIONS = [
  { id: 'pending', label: 'Not yet assessed' },
  { id: 'accepted_faq', label: 'Accepted under FAQ standard' },
  { id: 'deduction_recorded', label: 'Accepted with written deduction' },
  { id: 'deduction_verbal_only', label: 'Verbal deduction / no written slip' },
  { id: 'rejected_moisture', label: 'Rejected / held for moisture or quality' },
];
