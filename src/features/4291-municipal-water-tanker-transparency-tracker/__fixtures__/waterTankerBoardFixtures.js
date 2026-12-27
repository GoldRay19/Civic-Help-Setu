/**
 * Synthetic + curated official-source fixtures for Issue #4291:
 * Municipal Water Tanker Allocation and Delivery Transparency Tracker.
 *
 * Covers:
 *  - Active jurisdiction-aware authorities, booking rules, tariffs, procedures, and effective years
 *  - Changed / corrected outage notice chain (revision 1 -> revision 2 via `corrects`)
 *  - Expired notice / expired tariff window
 *  - Stale verification timestamp & stale/broken source link
 *  - Conflicting outage vs restoration notices & conflicting tariff circulars
 *  - Duplicate records (exact & conflicting)
 *  - Missing data & unavailable municipal service
 *  - Privacy-safe service gap aggregates (counts < 5 suppressed vs >= 5 visible)
 *  - multilingual terminology support
 */

import { FIXTURE_REFERENCE_NOW } from './waterTankerBoardFixtures.js';

export const FIXTURE_REFERENCE_NOW = Date.parse('2026-12-23T09:00:00+05:30');

// === Services (Authority Rule Records) ===

export const BOARD_SERVICES = [
  {
    id: 'djb-central-emergency-tanker-2026',
    authorityId: 'delhi-djb-central',
    authorityName: 'Delhi Jal Board (DJB) - Central Division',
    authorityLevel: 'municipal',
    serviceType: 'emergency_tanker',
    dataStatus: 'supported',
    tariffYear: '2026-27',
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    jurisdiction: {
      level: 'local',
      states: ['Delhi'],
      districts: ['Central Delhi'],
      localBody: 'Delhi Jal Board',
    },
    wards: ['Ward 78 - Karol Bagh', 'Ward 79 - Pahar Ganj', 'Ward 80 - Daryaganj'],
    feeRule: {
      rateInr: 650,
      capacityLitres: 6000,
      freeQuotaRule:
        'Free emergency water supply applies only to notified pipeline shutdowns, contamination incidents, or scheduled JJ cluster rosters.',
      source: {
        sourceTitle: 'DJB Tanker Tariff Schedule Order (2026-27)',
        issuingAuthority: 'Delhi Jal Board, Govt. of NCT of Delhi',
        sourceUrl: 'https://delhijalboard.delhi.gov.in/tanker-tariff-order',
        publishedAt: '2026-04-01T10:00:00+05:30',
        verifiedAt: '2026-12-20T09:30:00+05:30',
        linkStatus: 'active',
        freshnessDays: 90,
      },
    },
    bookingRule: {
      summary:
        'Consumers with a 10-digit DJB K-No book on the RMS portal or 1916 helpline. Unpiped colonies under notified outages request emergency quota without K-No.',
      consumerIdRequired: false,
      helpline: '1916',
      portalUrl: 'https://delhijalboard.delhi.gov.in/water-tanker-booking',
      source: {
        sourceTitle: 'DJB Water Supply Citizen Charter',
        issuingAuthority: 'Delhi Jal Board, Govt. of NCT of Delhi',
        sourceUrl: 'https://delhijalboard.delhi.gov.in/water-supply-citizen-charter',
        publishedAt: '2026-04-01T10:00:00+05:30',
        verifiedAt: '2026-12-20T09:30:00+05:30',
        linkStatus: 'active',
        freshnessDays: 90,
      },
    },
    procedures: [
      {
        id: 'djb-doc-notice',
        title: 'Confirm active ward interruption notice ID or shutdown circular',
        plainTitle: 'Check if your ward has an official water cut notice',
        required: true,
        source: {
          sourceTitle: 'DJB Shutdown & Tanker Roster Advisory',
          issuingAuthority: 'Delhi Jal Board, Govt. of NCT of Delhi',
          sourceUrl: 'https://delhijalboard.delhi.gov.in/water-supply-citizen-charter',
          verifiedAt: '2026-12-20T09:30:00+05:30',
          linkStatus: 'active',
        },
      },
      {
        id: 'djb-doc-kno',
        title: 'Keep 10-digit DJB Consumer K-No (or RWA cluster token for non-piped streets)',
        plainTitle: 'Keep your 10-digit water bill K-Number ready (if you have a piped meter)',
        required: false,
        source: {
          sourceTitle: 'DJB RMS Tanker Booking Portal Guide',
          issuingAuthority: 'Delhi Jal Board, Govt. of NCT of Delhi',
          sourceUrl: 'https://delhijalboard.delhi.gov.in/water-tanker-booking',
          verifiedAt: '2026-12-20T09:30:00+05:30',
          linkStatus: 'active',
        },
      },
      {
        id: 'djb-doc-access',
        title: 'Keep sump unlocked and 10-ft road clearance; never share OTP before water discharge',
        plainTitle: 'Unlock your water tank lid and only share any delivery code after water fills your tank',
        required: true,
        source: {
          sourceTitle: 'DJB Consumer Tanker Delivery Guidelines',
          issuingAuthority: 'Delhi Jal Board, Govt. of NCT of Delhi',
          sourceUrl: 'https://delhijalboard.delhi.gov.in/water-supply-citizen-charter',
          verifiedAt: '2026-12-20T09:30:00+05:30',
          linkStatus: 'active',
        },
      },
    ],
    source: {
      sourceTitle: 'DJB Water Supply Citizen Charter & Tanker Tariff Order',
      issuingAuthority: 'Delhi Jal Board, Govt. of NCT of Delhi',
      sourceUrl: 'https://delhijalboard.delhi.gov.in/water-supply-citizen-charter',
      publishedAt: '2026-04-01T10:00:00+05:30',
      verifiedAt: '2026-12-20T09:30:00+05:30',
      linkStatus: 'active',
      freshnessDays: 90,
    },
    correctionHistory: [
      {
        revision: 1,
        timestamp: '2026-04-01T10:00:00+05:30',
        actor: 'Water Audit Desk',
        action: 'published',
        targetId: 'djb-central-emergency-tanker-2026',
        previousSummary: 'FY 2025-26 baseline',
        newSummary: 'FY 2026-27 tariff & booking charter verified',
        reason: 'Updated for 2026-27 financial year.',
        sourceUrl: 'https://delhijalboard.delhi.gov.in/water-supply-citizen-charter',
      },
    ],
  },
  {
    id: 'bwssb-south-paid-tanker-2026',
    authorityId: 'bengaluru-bwssb-south',
    authorityName: 'Bangalore Water Supply and Sewerage Board (BWSSB) - South Division',
    authorityLevel: 'municipal',
    serviceType: 'paid_tanker',
    dataStatus: 'supported',
    tariffYear: '2026-27',
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    jurisdiction: {
      level: 'local',
      states: ['Karnataka'],
      districts: ['Bengaluru Urban'],
      localBody: 'Bangalore Water Supply and Sewerage Board',
    },
    wards: ['Ward 145 - Jayanagar', 'Ward 176 - BTM Layout', 'Ward 177 - JP Nagar'],
    feeRule: {
      rateInr: 600,
      capacityLitres: 6000,
      freeQuotaRule:
        'Free tanker supply applies only during Cauvery maintenance cuts exceeding 24 hours or to notified urban slum syntex tanks.',
      source: {
        sourceTitle: 'BBMP / BWSSB Tanker Tariff Ceiling Order',
        issuingAuthority: 'Urban Development Dept, Govt. of Karnataka',
        sourceUrl: 'https://bwssb.karnataka.gov.in/tariff-notification',
        publishedAt: '2026-03-15T11:00:00+05:30',
        verifiedAt: '2026-12-19T14:00:00+05:30',
        linkStatus: 'active',
        freshnessDays: 90,
      },
    },
    bookingRule: {
      summary:
        'Requires 10-digit BWSSB RR Number on the Mitra portal (or dry-borewell registration for unpiped wards).',
      consumerIdRequired: true,
      helpline: '1916',
      portalUrl: 'https://bwssb.karnataka.gov.in/water-tanker-booking',
      source: {
        sourceTitle: 'BWSSB Mitra Tanker Booking Rules',
        issuingAuthority: 'Bangalore Water Supply and Sewerage Board, Govt. of Karnataka',
        sourceUrl: 'https://bwssb.karnataka.gov.in/water-tanker-booking',
        publishedAt: '2026-03-15T11:00:00+05:30',
        verifiedAt: '2026-12-19T14:00:00+05:30',
        linkStatus: 'active',
        freshnessDays: 90,
      },
    },
    procedures: [
      {
        id: 'bwssb-doc-rr',
        title: 'Keep 10-digit BWSSB RR Number (or nodal society ID)',
        plainTitle: 'Keep your 10-digit BWSSB water bill RR Number ready',
        required: true,
        source: {
          sourceTitle: 'BWSSB Mitra Booking Guide',
          issuingAuthority: 'BWSSB',
          sourceUrl: 'https://bwssb.karnataka.gov.in/water-tanker-booking',
          verifiedAt: '2026-12-19T14:00:00+05:30',
          linkStatus: 'active',
        },
      },
      {
        id: 'bwssb-doc-tariff',
        title: 'Confirm statutory ceiling receipt (₹600 for 6kL up to 5 km; no cash surcharge)',
        plainTitle: 'Check the official ₹600 limit for a 6,000-litre tanker before paying',
        required: true,
        source: {
          sourceTitle: 'BWSSB Tanker Tariff Notification',
          issuingAuthority: 'Govt. of Karnataka',
          sourceUrl: 'https://bwssb.karnataka.gov.in/tariff-notification',
          verifiedAt: '2026-12-19T14:00:00+05:30',
          linkStatus: 'active',
        },
      },
    ],
    source: {
      sourceTitle: 'BWSSB Citizen Charter & Tariff Notification',
      issuingAuthority: 'Bangalore Water Supply and Sewerage Board, Govt. of Karnataka',
      sourceUrl: 'https://bwssb.karnataka.gov.in/citizen-charter',
      publishedAt: '2026-03-15T11:00:00+05:30',
      verifiedAt: '2026-12-19T14:00:00+05:30',
      linkStatus: 'active',
      freshnessDays: 90,
    },
    correctionHistory: [
      {
        revision: 1,
        timestamp: '2026-12-19T14:00:00+05:30',
        actor: 'Water Audit Desk',
        action: 'verified',
        targetId: 'bwssb-south-paid-tanker-2026',
        previousSummary: '2025 circular',
        newSummary: 'Verified 2026-27 tariff ceiling ₹600 / 6,000L',
        reason: 'Confirmed active Mitra portal tariff rules.',
        sourceUrl: 'https://bwssb.karnataka.gov.in/tariff-notification',
      },
    ],
  },
  {
    id: 'lucknow-jal-sansthan-unavailable-2026',
    authorityId: 'lucknow-jal-sansthan',
    authorityName: 'Lucknow Jal Sansthan - Zone 3',
    authorityLevel: 'municipal',
    serviceType: 'emergency_tanker',
    dataStatus: 'unavailable',
    tariffYear: '2026-27',
    effectiveFrom: '2026-04-01',
    effectiveTo: null,
    jurisdiction: {
      level: 'local',
      states: ['Uttar Pradesh'],
      districts: ['Lucknow'],
      localBody: 'Lucknow Municipal Corporation',
    },
    wards: ['Ward 21 - Alambagh', 'Ward 24 - Rajajipuram'],
    feeRule: {
      rateInr: 0,
      capacityLitres: 5000,
      freeQuotaRule:
        'Published online tanker tariff and ward roster are currently unavailable from the official portal. Confirm directly at the zonal Jal Sansthan office before paying any fee.',
      source: {
        sourceTitle: 'Lucknow Municipal Water Portal Notice',
        issuingAuthority: 'Lucknow Nagar Nigam / Jal Sansthan',
        sourceUrl: 'https://lmc.up.nic.in/water-supply',
        publishedAt: '2026-02-01T10:00:00+05:30',
        verifiedAt: '2026-05-01T10:00:00+05:30',
        linkStatus: 'stale',
        freshnessDays: 60,
      },
    },
    bookingRule: {
      summary:
        'Online booking portal did not respond during verification. Contact the zonal office directly.',
      consumerIdRequired: false,
      helpline: 'Unavailable online',
      portalUrl: 'https://lmc.up.nic.in/water-supply',
      source: {
        sourceTitle: 'Lucknow Jal Sansthan Directory Page',
        issuingAuthority: 'Lucknow Municipal Corporation',
        sourceUrl: 'https://lmc.up.nic.in/water-supply',
        publishedAt: '2026-02-01T10:00:00+05:30',
        verifiedAt: '2026-05-01T10:00:00+05:30',
        linkStatus: 'broken',
        freshnessDays: 60,
      },
    },
    procedures: [
      {
        id: 'lko-doc-office',
        title: 'Visit Zonal Jal Sansthan counter to confirm active tanker booking fee and slip',
        plainTitle: 'Ask at your local Jal Sansthan office because the website link is unavailable',
        required: true,
        source: {
          sourceTitle: 'Lucknow Jal Sansthan Notice',
          issuingAuthority: 'Lucknow Nagar Nigam',
          sourceUrl: 'https://lmc.up.nic.in/water-supply',
          verifiedAt: '2026-05-01T10:00:00+05:30',
          linkStatus: 'broken',
        },
      },
    ],
    source: {
      sourceTitle: 'Lucknow Nagar Nigam Water Supply Page',
      issuingAuthority: 'Lucknow Municipal Corporation',
      sourceUrl: 'https://lmc.up.nic.in/water-supply',
      publishedAt: '2026-02-01T10:00:00+05:30',
      verifiedAt: '2026-05-01T10:00:00+05:30',
      linkStatus: 'broken',
      freshnessDays: 60,
    },
    correctionHistory: [
      {
        revision: 1,
        timestamp: '2026-05-01T10:00:00+05:30',
        actor: 'Water Audit Desk',
        action: 'flagged_unavailable',
        targetId: 'lucknow-jal-sansthan-unavailable-2026',
        previousSummary: 'Portal check pending',
        newSummary: 'Marked source link broken and portal unavailable',
        reason: 'Online tanker schedule page returned 404 during scheduled audit.',
        sourceUrl: 'https://lmc.up.nic.in/water-supply',
      },
    ],
  },
];

// === Interruption Notices ===

export const BOARD_NOTICES = [
  {
    id: 'djb-karolbagh-outage-2026-v1',
    authorityId: 'delhi-djb-central',
    serviceId: 'djb-central-emergency-tanker-2026',
    kind: 'outage',
    noticeYear: '2026-27',
    dataStatus: 'supported',
    revision: 1,
    corrects: null,
    changeSummary: null,
    jurisdiction: {
      level: 'local',
      states: ['Delhi'],
      districts: ['Central Delhi'],
      localBody: 'Delhi Jal Board',
    },
    affectedWards: ['Ward 78 - Karol Bagh', 'Ward 79 - Pahar Ganj'],
    issuedAt: '2026-12-22T08:00:00+05:30',
    effectiveFrom: '2026-12-22T10:00:00+05:30',
    effectiveTo: '2026-12-23T18:00:00+05:30',
    message:
      'Original Notice: Supply shutdown in Karol Bagh and Pahar Ganj for 600mm rising main repair until 18:00 IST on 23 Dec 2026.',
    tankerAllocationNote:
      'Emergency water tankers stationed via Jhandewalan Booster Depot (1916 helpline).',
    source: {
      sourceTitle: 'DJB Maintenance Shutdown Press Note #118',
      issuingAuthority: 'Delhi Jal Board, Govt. of NCT of Delhi',
      sourceUrl: 'https://delhijalboard.delhi.gov.in/water-tanker-booking',
      publishedAt: '2026-12-22T08:00:00+05:30',
      verifiedAt: '2026-12-22T08:30:00+05:30',
      linkStatus: 'active',
      freshnessDays: 3,
    },
    correctionHistory: [
      {
        revision: 1,
        timestamp: '2026-12-22T08:30:00+05:30',
        actor: 'Water Audit Desk',
        action: 'published',
        targetId: 'djb-karolbagh-outage-2026-v1',
        previousSummary: 'None',
        newSummary: 'Initial shutdown window logged through 23 Dec 18:00 IST',
        reason: 'Logged verbatim from DJB press note #118.',
        sourceUrl: 'https://delhijalboard.delhi.gov.in/water-tanker-booking',
      },
    ],
  },
  {
    id: 'djb-karolbagh-outage-2026-v2',
    authorityId: 'delhi-djb-central',
    serviceId: 'djb-central-emergency-tanker-2026',
    kind: 'outage',
    noticeYear: '2026-27',
    dataStatus: 'supported',
    revision: 2,
    corrects: 'djb-karolbagh-outage-2026-v1',
    changeSummary:
      'Restoration extended by 18 hours (from 23 Dec 18:00 IST to 24 Dec 12:00 IST) and Ward 80 added to tanker standby roster.',
    jurisdiction: {
      level: 'local',
      states: ['Delhi'],
      districts: ['Central Delhi'],
      localBody: 'Delhi Jal Board',
    },
    affectedWards: ['Ward 78 - Karol Bagh', 'Ward 79 - Pahar Ganj', 'Ward 80 - Daryaganj'],
    issuedAt: '2026-12-23T07:30:00+05:30',
    effectiveFrom: '2026-12-22T10:00:00+05:30',
    effectiveTo: '2026-12-24T12:00:00+05:30',
    message:
      'Updated Notice: Rising main valve work extended; low-pressure interruption continues across Karol Bagh, Pahar Ganj, and Daryaganj until 12:00 IST on 24 Dec 2026.',
    tankerAllocationNote:
      'Free emergency tankers allocated at Jhandewalan Depot; confirm token via 1916.',
    source: {
      sourceTitle: 'DJB Revised Shutdown Addendum #118-A',
      issuingAuthority: 'Delhi Jal Board, Govt. of NCT of Delhi',
      sourceUrl: 'https://delhijalboard.delhi.gov.in/water-tanker-booking',
      publishedAt: '2026-12-23T07:30:00+05:30',
      verifiedAt: '2026-12-23T08:00:00+05:30',
      linkStatus: 'active',
      freshnessDays: 3,
    },
    correctionHistory: [
      {
        revision: 2,
        timestamp: '2026-12-23T08:00:00+05:30',
        actor: 'Water Audit Desk',
        action: 'corrected_notice',
        targetId: 'djb-karolbagh-outage-2026-v2',
        previousSummary: 'Shutdown until 23 Dec 18:00 IST (Wards 78, 79)',
        newSummary: 'Extended to 24 Dec 12:00 IST; added Ward 80 - Daryaganj',
        reason: 'Issued addendum #118-A superseded #118.',
        sourceUrl: 'https://delhijalboard.delhi.gov.in/water-tanker-booking',
      },
    ],
  },
  {
    id: 'bwssb-btm-outage-conflict-a',
    authorityId: 'bengaluru-bwssb-south',
    serviceId: 'bwssb-south-paid-tanker-2026',
    kind: 'outage',
    noticeYear: '2026-27',
    dataStatus: 'conflicting',
    revision: 1,
    corrects: null,
    changeSummary: null,
    jurisdiction: {
      level: 'local',
      states: ['Karnataka'],
      districts: ['Bengaluru Urban'],
      localBody: 'Bangalore Water Supply and Sewerage Board',
    },
    affectedWards: ['Ward 176 - BTM Layout'],
    issuedAt: '2026-12-23T06:00:00+05:30',
    effectiveFrom: '2026-12-23T06:00:00+05:30',
    effectiveTo: '2026-12-24T20:00:00+05:30',
    message:
      'BWSSB Feeder Shutdown Bulletin: Cauvery Stage IV pumping maintenance stops supply in Ward 176 BTM Layout until 20:00 IST on 24 Dec 2026.',
    tankerAllocationNote:
      'Emergency tankers subject to depot dispatch availability; confirm via 1916.',
    source: {
      sourceTitle: 'BWSSB Shutdown Bulletin',
      issuingAuthority: 'BWSSB Maintenance Wing',
      sourceUrl: 'https://bwssb.karnataka.gov.in/citizen-charter',
      publishedAt: '2026-12-23T06:00:00+05:30',
      verifiedAt: '2026-12-23T07:00:00+05:30',
      linkStatus: 'active',
      freshnessDays: 3,
    },
    correctionHistory: [],
  },
  {
    id: 'bwssb-btm-restoration-conflict-b',
    authorityId: 'bengaluru-bwssb-south',
    serviceId: 'bwssb-south-paid-tanker-2026',
    kind: 'restoration',
    noticeYear: '2026-27',
    dataStatus: 'conflicting',
    revision: 1,
    corrects: null,
    changeSummary: null,
    jurisdiction: {
      level: 'local',
      states: ['Karnataka'],
      districts: ['Bengaluru Urban'],
      localBody: 'Bangalore Water Supply and Sewerage Board',
    },
    affectedWards: ['Ward 176 - BTM Layout'],
    issuedAt: '2026-12-23T07:00:00+05:30',
    effectiveFrom: '2026-12-23T07:00:00+05:30',
    effectiveTo: '2026-12-24T20:00:00+05:30',
    message:
      'Karnataka IPGRS Ward Update: Pumping restored for Ward 176 BTM Layout; normal pressure expected by afternoon.',
    tankerAllocationNote: 'Check local valve status before booking a paid tanker.',
    source: {
      sourceTitle: 'Karnataka IPGRS Ward Supply Note',
      issuingAuthority: 'Bengaluru District Grievance Cell',
      sourceUrl: 'https://ipgrs.karnataka.gov.in',
      publishedAt: '2026-12-23T07:00:00+05:30',
      verifiedAt: '2026-12-23T07:30:00+05:30',
      linkStatus: 'active',
      freshnessDays: 3,
    },
    correctionHistory: [],
  },
  {
    id: 'djb-karolbagh-expired-nov-2026',
    authorityId: 'delhi-djb-central',
    serviceId: 'djb-central-emergency-tanker-2026',
    kind: 'restoration',
    noticeYear: '2026-27',
    dataStatus: 'supported',
    revision: 1,
    corrects: null,
    changeSummary: null,
    jurisdiction: {
      level: 'local',
      states: ['Delhi'],
      districts: ['Central Delhi'],
      localBody: 'Delhi Jal Board',
    },
    affectedWards: ['Ward 78 - Karol Bagh'],
    issuedAt: '2026-11-10T08:00:00+05:30',
    effectiveFrom: '2026-11-10T08:00:00+05:30',
    effectiveTo: '2026-11-12T18:00:00+05:30',
    message: 'November 2026 pipeline flushing completed; supply normalized.',
    tankerAllocationNote: 'Archived historical notice.',
    source: {
      sourceTitle: 'DJB November Flushing Completion Note',
      issuingAuthority: 'Delhi Jal Board',
      sourceUrl: 'https://delhijalboard.delhi.gov.in/water-supply-citizen-charter',
      publishedAt: '2026-11-10T08:00:00+05:30',
      verifiedAt: '2026-11-10T09:00:00+05:30',
      linkStatus: 'active',
      freshnessDays: 3,
    },
    correctionHistory: [],
  },
];

// === Edge-case synthetic fixtures exported directly for automated boundary, conflict,
// duplicate, expired, stale-link, and unavailable-service test suites. ===

export const EDGE_CASE_FIXTURES = {
  expiredNotice: {
    ...BOARD_NOTICES[4],
    id: 'edge-expired-notice',
    effectiveFrom: '2026-12-20T00:00:00+05:30',
    effectiveTo: '2026-12-23T09:00:00+05:30',
  },
  staleLinkService: BOARD_SERVICES[2],
  duplicateNotices: [BOARD_NOTICES[0], { ...BOARD_NOTICES[0] }],
  conflictingServices: [
    BOARD_SERVICES[1],
    {
      ...BOARD_SERVICES[1],
      id: 'bwssb-south-paid-tanker-2026-amendment',
      tariffYear: '2026',
      feeRule: {
        ...BOARD_SERVICES[1].feeRule,
        rateInr: 850,
      },
    },
  ],
};

// === Gap Aggregates (citizen observations) ===

export const BOARD_GAP_AGGREGATES = [
  {
    authorityId: 'delhi-djb-central',
    ward: 'Ward 78 - Karol Bagh',
    category: 'missed_delivery',
    jurisdictionLabel: 'Delhi Jal Board, Central Delhi, Delhi',
    tariffYear: '2026-27',
    count: 7,
  },
  {
    authorityId: 'bengaluru-bwssb-south',
    ward: 'Ward 176 - BTM Layout',
    category: 'tariff_overcharge',
    jurisdictionLabel: 'BWSSB, Bengaluru Urban, Karnataka',
    tariffYear: '2026-27',
    count: 3,
  },
];

// === Contextual Terminology (multilingual) ===

export const CONTEXTUAL_TERMINOLOGY = Object.freeze([
  {
    id: 'statutory_tariff_ceiling',
    term: {
      en: 'Statutory Tariff Ceiling',
      hi: 'वैधानिक टैंकर दर सीमा',
      bn: 'আইনসম্মত ট্যাঙ্কার ভাড়ার সীমা',
      ta: 'சட்டப்பூர்வ டேங்கர் கட்டண உச்சவரம்பு',
    },
    standard:
      'Maximum government-notified charge for a municipal or nodal tanker of a stated litre capacity within defined distance limits.',
    plain:
      'The highest legal price a registered tanker can charge you for a fixed size (for example 6,000 litres).',
  },
  {
    id: 'free_rationed_quota',
    term: {
      en: 'Free Emergency / Rationed Quota',
      hi: 'निःशुल्क आपातकालीन / राशन कोटा',
      bn: 'বিনামূল্যে জরুরি / রেশন কোটা',
      ta: 'இலவச அவசர / ரேஷன் ஒதுக்கீடு',
    },
    standard:
      'Zero-fee tanker supply authorized only during officially notified pipeline outages, contamination events, or mapped unpiped clusters.',
    plain:
      'Free tanker water given only when the water board officially announces a pipe cut or lists your area for free supply.',
  },
  {
    id: 'consumer_id',
    term: {
      en: 'Consumer ID (K-No / RR No / CAN)',
      hi: 'उपभोक्ता संख्या (K-No / RR No / CAN)',
      bn: 'গ্রাহক নম্বর (K-No / RR No / CAN)',
      ta: 'நுகர்வோர் எண் (K-No / RR No / CAN)',
    },
    standard:
      'Board-specific piped water connection number printed on official municipal water bills.',
    plain:
      'Your water meter bill number. Some boards ask for it when booking online; never enter OTPs or passwords here.',
  },
  {
    id: 'observed_vs_verified',
    term: {
      en: 'Reported Observation vs Verified Finding',
      hi: 'नागरिक सूचना बनाम सत्यापित निष्कर्ष',
      bn: 'নাগরিক পর্যবেক্ষণ বনাম যাচাইকৃত তথ্য',
      ta: 'குடிமக்கள் பதிவு vs சரிபார்க்கப்பட்ட முடிவு',
    },
    standard:
      'Citizen-submitted missed-delivery or fee reports remain unverified observations until reviewed against official records by moderators.',
    plain:
      'Reports from residents are notes to check, not official proof. Counts under 5 in a ward stay hidden to protect privacy.',
  },
  {
    id: 'stale_or_conflicting',
    term: {
      en: 'Stale, Expired, or Conflicting Source',
      hi: 'पुरानी, समाप्त या परस्पर विरोधी सूचना',
      bn: 'পুরনো, মেয়াদোত্তীর্ণ বা পরস্পরবিরোধী সূত্র',
      ta: 'பழைய, காலாவதியன அல்லது முரண்பட்ட தகவல்',
    },
    standard:
      'A source whose check timestamp exceeds its freshness window, whose validity period ended, or that disagrees with another official office.',
    plain:
      'When a notice is old, expired, broken, or two offices say different things, confirm by phone or at the ward office first.',
  },
]);