/**
 * Official Policy References, Plain-Language Glossary, and Reference Depot Dataset
 * for City Bus Depot Vehicle Fitness & Preventive Maintenance Disclosure Portal (#6232).
 *
 * Truthfulness & Non-Invention Notice:
 * - Official portal URLs and statutory provisions (Motor Vehicles Act Section 56, CMVR Rule 62,
 *   Form 38 / Form 38A, Automated Testing Station framework) are real published references.
 * - Grievance channels only include contact channels published by those authorities; no fake
 *   ticket portals, SLAs, or depot phone numbers are invented.
 * - Depot-level maintenance blocks, transfer notices, and disruption records marked
 *   `isReferenceFixture: true` are clearly labeled illustrative/reference records demonstrating
 *   status history, renaming, fleet transfer, amendment/supersession, conflict, and staleness
 *   handling — NOT live telemetry or certified government filings.
 */

import {
  SOURCE_RECORD_STATUSES,
  STATUS_HISTORY_ACTIONS,
  createDepotDisclosureModel,
  createDisruptionNotice,
  createFleetTransferRecord,
  createPolicyReference,
} from './busDepotFitnessModels.js';

export const PORTAL_REFERENCE_DATE_ISO = '2026-12-26';

export const FITNESS_POLICY_REFERENCES = Object.freeze([
  createPolicyReference({
    id: 'pol-cmvr-rule-62',
    title: 'Central Motor Vehicles Rules (CMVR), 1989 — Rule 62 (Certificate of Fitness)',
    jurisdiction: 'India (National)',
    authorityName: 'Ministry of Road Transport and Highways (MoRTH)',
    officialSourceUrl: 'https://morth.nic.in/',
    documentRef: 'MV Act 1988 Sec. 56 / CMVR Rule 62',
    publishedAt: '1989-07-01',
    effectiveDate: '1989-07-01',
    lastVerifiedAt: '2026-12-26',
    status: SOURCE_RECORD_STATUSES.CURRENT,
    plainSummary:
      'Every public transport bus must hold a valid Certificate of Fitness (Form 38) confirming it meets safety and roadworthiness standards before carrying passengers.',
    scopeNote:
      'National legal framework. Check your state transport department and Parivahan portal for current amendments and fee tables.',
    statusHistory: [
      {
        date: '1989-07-01',
        action: STATUS_HISTORY_ACTIONS.PUBLISHED,
        summary: 'CMVR Rule 62 established statutory transport-vehicle fitness certification norms.',
        documentRef: 'CMVR 1989 Rule 62',
        sourceUrl: 'https://morth.nic.in/',
      },
      {
        date: '2026-12-26',
        action: STATUS_HISTORY_ACTIONS.VERIFIED,
        summary: 'Portal entry verified against MoRTH national policy reference.',
        sourceUrl: 'https://morth.nic.in/',
      },
    ],
  }),
  createPolicyReference({
    id: 'pol-parivahan-form-38a',
    title: 'Parivahan Sewa — Vahan Fitness Certification (Form 38 / Form 38A)',
    jurisdiction: 'India (National)',
    authorityName: 'Ministry of Road Transport and Highways (MoRTH) / NIC',
    officialSourceUrl: 'https://parivahan.gov.in/',
    documentRef: 'Form 38 / Form 38A',
    publishedAt: '2018-01-01',
    effectiveDate: '2018-01-01',
    lastVerifiedAt: '2026-12-26',
    status: SOURCE_RECORD_STATUSES.CURRENT,
    plainSummary:
      'Form 38 is the Fitness Certificate; Form 38A is the standardized inspection report filled by an Inspecting Officer or Automated Testing Station (ATS).',
    scopeNote:
      'National online service gateway. Individual bus-level inspection filings are not scraped or exposed in this public portal.',
    statusHistory: [
      {
        date: '2026-12-26',
        action: STATUS_HISTORY_ACTIONS.VERIFIED,
        summary: 'Official Parivahan Sewa portal link checked.',
        sourceUrl: 'https://parivahan.gov.in/',
      },
    ],
  }),
  createPolicyReference({
    id: 'pol-dtc-public-charter',
    title: 'Delhi Transport Corporation (DTC) — Public Service & Grievance Information',
    jurisdiction: 'Delhi (NCT)',
    authorityName: 'Delhi Transport Corporation (DTC)',
    officialSourceUrl: 'https://dtc.delhi.gov.in/',
    documentRef: null,
    publishedAt: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-26',
    status: SOURCE_RECORD_STATUSES.CURRENT,
    plainSummary:
      'Official DTC portal for route information, announcements, and passenger feedback/grievance channels.',
    scopeNote:
      'Publication date of specific depot-level fitness schedules is not disclosed in a connected machine-readable feed; verify directly on the DTC portal.',
    statusHistory: [
      {
        date: '2026-12-26',
        action: STATUS_HISTORY_ACTIONS.VERIFIED,
        summary: 'Verified primary authority portal URL and feedback page.',
        sourceUrl: 'https://dtc.delhi.gov.in/',
      },
    ],
  }),
  createPolicyReference({
    id: 'pol-bmtc-public-info',
    title: 'BMTC Bengaluru — Official Notices & Passenger Support',
    jurisdiction: 'Karnataka',
    authorityName: 'Bangalore Metropolitan Transport Corporation (BMTC)',
    officialSourceUrl: 'https://mybmtc.karnataka.gov.in/',
    documentRef: null,
    publishedAt: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-26',
    status: SOURCE_RECORD_STATUSES.CURRENT,
    plainSummary:
      'Official BMTC website for route notices, accessibility updates, and public contact information.',
    scopeNote: 'Check the official BMTC website for current depot-wise disclosures and circulars.',
    statusHistory: [
      {
        date: '2026-12-26',
        action: STATUS_HISTORY_ACTIONS.VERIFIED,
        summary: 'Verified BMTC official government domain.',
        sourceUrl: 'https://mybmtc.karnataka.gov.in/',
      },
    ],
  }),
]);

export const FITNESS_GLOSSARY = Object.freeze([
  {
    term: 'Certificate of Fitness (Form 38)',
    plainDefinition:
      'An official document issued under the Motor Vehicles Act / CMVR confirming a transport bus passed roadworthiness and safety checks.',
  },
  {
    term: 'Inspection Report (Form 38A)',
    plainDefinition:
      'The checklist report filled during inspection (brakes, lights, tyres, steering, emissions, speed/tracking equipment) before a fitness certificate is granted or renewed.',
  },
  {
    term: 'Automated Testing Station (ATS)',
    plainDefinition:
      'A registered testing facility that uses computerized equipment to inspect vehicle safety and emission compliance under MoRTH rules.',
  },
  {
    term: 'Preventive Maintenance',
    plainDefinition:
      'Planned routine servicing (e.g., weekly safety checks, periodic brake and ramp inspections) done before breakdowns happen.',
  },
  {
    term: 'Aggregate Fleet Schedule',
    plainDefinition:
      'High-level summary showing maintenance programmes for a depot as a whole — without publishing individual bus locations or security-sensitive bay details.',
  },
  {
    term: 'Depot Renaming',
    plainDefinition:
      'When an authority updates a depot’s official name. Former names stay searchable so passengers can still find historical notices.',
  },
  {
    term: 'Fleet Transfer',
    plainDefinition:
      'When buses are moved from one depot to another. Transfer notices prevent double-counting vehicles across both depots.',
  },
  {
    term: 'Superseded Notice',
    plainDefinition:
      'An older official notice replaced by a newer circular. It is kept for history and marked clearly so readers follow the current version.',
  },
  {
    term: 'Stale Data',
    plainDefinition:
      'A record that has not been verified within the freshness window (180 days by default). Always double-check stale notices on the official site.',
  },
  {
    term: 'Conflicting Sources',
    plainDefinition:
      'Two official documents or circulars disagree about dates, schedules, or status. The portal flags both instead of guessing which one is right.',
  },
  {
    term: 'Accessible / Low-Floor Bus',
    plainDefinition:
      'A bus equipped with boarding ramps/kneeling systems and priority seating. Availability is only shown here when backed by current, non-stale official data.',
  },
]);

export const INITIAL_DEPOT_RECORDS = Object.freeze([
  createDepotDisclosureModel({
    id: 'depot-dtc-sarojini-south',
    depotCode: 'DTC-S-01',
    name: 'DTC South Region Maintenance Hub (Reference Entry)',
    formerNames: ['DTC South Depot Annex (Legacy Label)'],
    authorityId: 'auth-dtc',
    authorityName: 'Delhi Transport Corporation (DTC)',
    authorityShortCode: 'DTC',
    jurisdiction: 'Delhi (NCT)',
    serviceRegion: 'South Delhi',
    city: 'New Delhi',
    dataDisclosureStatus: SOURCE_RECORD_STATUSES.CURRENT,
    isReferenceFixture: true,
    officialPortalUrl: 'https://dtc.delhi.gov.in/',
    officialSourceUrl: 'https://dtc.delhi.gov.in/',
    publishedAt: '2026-10-15',
    effectiveDate: '2026-11-01',
    lastVerifiedAt: '2026-12-10',
    corridorsServed: ['Ring Road South Corridor', 'AIIMS – Mehrauli Corridor'],
    grievanceChannel: {
      authorityPortalUrl: 'https://dtc.delhi.gov.in/',
      grievancePortalUrl: 'https://dtc.delhi.gov.in/services/passenger-feedback',
      helpline: '1800-118-181',
      email: 'ccc@dtc.nic.in',
      channelLabel: 'DTC Passenger Feedback & Central Complaint Cell',
      responseTimelineNote:
        'Verify current escalation timelines directly on the official DTC portal.',
      lastVerifiedAt: '2026-12-26',
    },
    accessibleFleet: {
      supportedByCurrentOfficialData: false,
      disclosedLowFloorCount: null,
      disclosedAccessibleShareNote: null,
      officialSourceUrl: null,
      publishedAt: null,
      lastVerifiedAt: null,
      unavailableReason:
        'Depot-specific live low-floor / ramp-operational bus counts are not published by an official connected feed. Verify before travel.',
    },
    maintenanceSchedule: [
      {
        id: 'ms-dtc-s01-prev-v2',
        programName: 'Aggregate Preventive Safety & Brake Inspection Cycle',
        cadenceLabel: 'Recurring weekly fleet rotation (aggregate)',
        summary:
          'Reference aggregate cycle illustrating routine brake, door, lighting, and wheelchair-ramp inspection blocks without exposing individual bus IDs or bay security schedules.',
        windowLabel: 'Off-peak rotating window (verify official circular)',
        lastPublishedAt: '2026-10-15',
        effectiveDate: '2026-11-01',
        lastVerifiedAt: '2026-12-10',
        officialSourceUrl: 'https://dtc.delhi.gov.in/',
        status: SOURCE_RECORD_STATUSES.AMENDED,
        supersedesId: 'ms-dtc-s01-prev-v1',
        statusHistory: [
          {
            date: '2026-08-01',
            action: STATUS_HISTORY_ACTIONS.PUBLISHED,
            summary: 'Initial aggregate preventive inspection cycle recorded.',
            documentRef: 'REF-DTC-PM-01',
          },
          {
            date: '2026-10-15',
            action: STATUS_HISTORY_ACTIONS.AMENDED,
            summary: 'Updated cycle replaced legacy summer-only window (REF-DTC-PM-01).',
            documentRef: 'REF-DTC-PM-02',
            previousValue: 'REF-DTC-PM-01',
            newValue: 'REF-DTC-PM-02',
          },
        ],
      },
      {
        id: 'ms-dtc-s01-prev-v1',
        programName: 'Legacy Summer Preventive Check Cycle',
        cadenceLabel: 'Archived cycle',
        summary: 'Superseded by REF-DTC-PM-02. Retained strictly for audit history.',
        windowLabel: null,
        lastPublishedAt: '2026-08-01',
        effectiveDate: '2026-08-05',
        lastVerifiedAt: '2026-08-10',
        officialSourceUrl: 'https://dtc.delhi.gov.in/',
        status: SOURCE_RECORD_STATUSES.SUPERSEDED,
        supersededById: 'ms-dtc-s01-prev-v2',
        statusHistory: [
          {
            date: '2026-08-01',
            action: STATUS_HISTORY_ACTIONS.PUBLISHED,
            summary: 'Published summer preventive inspection block.',
            documentRef: 'REF-DTC-PM-01',
          },
          {
            date: '2026-10-15',
            action: STATUS_HISTORY_ACTIONS.SUPERSEDED,
            summary: 'Superseded by REF-DTC-PM-02.',
            documentRef: 'REF-DTC-PM-02',
          },
        ],
      },
    ],
    policyReferenceIds: ['pol-cmvr-rule-62', 'pol-parivahan-form-38a', 'pol-dtc-public-charter'],
    sourceNote:
      'Reference catalog entry using real DTC official links. Maintenance blocks are illustrative aggregate placeholders — not live government filings.',
    statusHistory: [
      {
        date: '2026-06-01',
        action: STATUS_HISTORY_ACTIONS.PUBLISHED,
        summary: 'Depot indexed under legacy reference label.',
        newValue: 'DTC South Depot Annex (Legacy Label)',
      },
      {
        date: '2026-10-15',
        action: STATUS_HISTORY_ACTIONS.RENAMED,
        summary: 'Depot display name updated; former name preserved for searchable continuity.',
        previousValue: 'DTC South Depot Annex (Legacy Label)',
        newValue: 'DTC South Region Maintenance Hub (Reference Entry)',
      },
      {
        date: '2026-12-10',
        action: STATUS_HISTORY_ACTIONS.VERIFIED,
        summary: 'Authority portal URL and grievance route verified.',
        sourceUrl: 'https://dtc.delhi.gov.in/',
      },
    ],
  }),

  createDepotDisclosureModel({
    id: 'depot-bmtc-central-west',
    depotCode: 'BMTC-CW-04',
    name: 'BMTC Central-West Operations Depot (Reference Entry)',
    formerNames: ['BMTC West Division Depot 4 (Old Name)'],
    authorityId: 'auth-bmtc',
    authorityName: 'Bangalore Metropolitan Transport Corporation (BMTC)',
    authorityShortCode: 'BMTC',
    jurisdiction: 'Karnataka',
    serviceRegion: 'Bengaluru West & Central',
    city: 'Bengaluru',
    dataDisclosureStatus: SOURCE_RECORD_STATUSES.CURRENT,
    isReferenceFixture: true,
    officialPortalUrl: 'https://mybmtc.karnataka.gov.in/',
    officialSourceUrl: 'https://mybmtc.karnataka.gov.in/',
    publishedAt: '2026-11-05',
    effectiveDate: '2026-11-15',
    lastVerifiedAt: '2026-12-18',
    corridorsServed: ['Majestic – West Ring Corridor', 'City Central Feeder Group'],
    grievanceChannel: {
      authorityPortalUrl: 'https://mybmtc.karnataka.gov.in/',
      grievancePortalUrl: 'http://crm.mybmtc.com/',
      helpline: '1800-425-9858',
      email: 'complaints@mybmtc.com',
      channelLabel: 'BMTC PCRMS Portal & Toll-Free Helpline',
      responseTimelineNote:
        'Check the BMTC official portal for current complaint handling timelines.',
      lastVerifiedAt: '2026-12-26',
    },
    accessibleFleet: {
      supportedByCurrentOfficialData: true,
      disclosedLowFloorCount: null,
      disclosedAccessibleShareNote:
        'Illustration only: official fleet-level low-floor policy note linked; exact depot-wise live bus count is not disclosed here.',
      officialSourceUrl: 'https://mybmtc.karnataka.gov.in/',
      publishedAt: '2026-11-05',
      lastVerifiedAt: '2026-12-18',
      unavailableReason: null,
    },
    maintenanceSchedule: [
      {
        id: 'ms-bmtc-cw04-ramp',
        programName: 'Aggregate Accessibility Ramp & Door Inspection Programme',
        cadenceLabel: 'Monthly fleet batch inspection',
        summary:
          'Reference aggregate notice tracking preventive door, ramp, and priority-seating readiness checks across rotating batches.',
        windowLabel: 'Scheduled monthly aggregate block',
        lastPublishedAt: '2026-11-05',
        effectiveDate: '2026-11-15',
        lastVerifiedAt: '2026-12-18',
        officialSourceUrl: 'https://mybmtc.karnataka.gov.in/',
        status: SOURCE_RECORD_STATUSES.CURRENT,
        statusHistory: [
          {
            date: '2026-11-05',
            action: STATUS_HISTORY_ACTIONS.PUBLISHED,
            summary: 'Published aggregate monthly ramp inspection disclosure (reference entry).',
          },
        ],
      },
    ],
    policyReferenceIds: ['pol-cmvr-rule-62', 'pol-parivahan-form-38a', 'pol-bmtc-public-info'],
    sourceNote:
      'Reference entry using real BMTC official links. Illustrates depot renaming and fleet transfer continuity without exposing vehicle-level identifiers.',
    statusHistory: [
      {
        date: '2026-04-02',
        action: STATUS_HISTORY_ACTIONS.RENAMED,
        summary: 'Renamed from BMTC West Division Depot 4 (Old Name) to current regional label.',
        previousValue: 'BMTC West Division Depot 4 (Old Name)',
        newValue: 'BMTC Central-West Operations Depot (Reference Entry)',
      },
      {
        date: '2026-11-15',
        action: STATUS_HISTORY_ACTIONS.FLEET_TRANSFERRED,
        summary: 'Aggregate fleet batch received from BMTC East Feeder Depot (see Fleet Transfers tab).',
        documentRef: 'REF-BMTC-FT-09',
      },
    ],
  }),

  createDepotDisclosureModel({
    id: 'depot-bmtc-east-feeder',
    depotCode: 'BMTC-EF-11',
    name: 'BMTC East Feeder Depot (Reference Entry)',
    formerNames: [],
    authorityId: 'auth-bmtc',
    authorityName: 'Bangalore Metropolitan Transport Corporation (BMTC)',
    authorityShortCode: 'BMTC',
    jurisdiction: 'Karnataka',
    serviceRegion: 'Bengaluru East',
    city: 'Bengaluru',
    dataDisclosureStatus: SOURCE_RECORD_STATUSES.CONFLICTING,
    isReferenceFixture: true,
    officialPortalUrl: 'https://mybmtc.karnataka.gov.in/',
    officialSourceUrl: 'https://mybmtc.karnataka.gov.in/',
    publishedAt: '2026-09-20',
    effectiveDate: '2026-10-01',
    lastVerifiedAt: '2026-12-01',
    corridorsServed: ['East Outer Ring Feeder Group'],
    grievanceChannel: {
      authorityPortalUrl: 'https://mybmtc.karnataka.gov.in/',
      grievancePortalUrl: 'http://crm.mybmtc.com/',
      helpline: '1800-425-9858',
      email: 'complaints@mybmtc.com',
      channelLabel: 'BMTC PCRMS Portal & Toll-Free Helpline',
      lastVerifiedAt: '2026-12-26',
    },
    accessibleFleet: {
      supportedByCurrentOfficialData: false,
      disclosedLowFloorCount: null,
      disclosedAccessibleShareNote: null,
      officialSourceUrl: null,
      publishedAt: null,
      lastVerifiedAt: null,
      unavailableReason:
        'Conflicting transfer notices mean accessible fleet allocation cannot be stated reliably. Verify with BMTC.',
    },
    maintenanceSchedule: [
      {
        id: 'ms-bmtc-ef11-conflict',
        programName: 'East Feeder Aggregate Servicing Window',
        cadenceLabel: 'Under reconciliation',
        summary:
          'Two reference circulars list different effective dates after fleet transfer. Neither is shown as definitive until verified.',
        windowLabel: null,
        lastPublishedAt: '2026-09-20',
        effectiveDate: '2026-10-01',
        lastVerifiedAt: '2026-12-01',
        officialSourceUrl: 'https://mybmtc.karnataka.gov.in/',
        status: SOURCE_RECORD_STATUSES.CONFLICTING,
        statusHistory: [
          {
            date: '2026-09-20',
            action: STATUS_HISTORY_ACTIONS.CONFLICT_FLAGGED,
            summary: 'Circular A and Circular B list differing post-transfer maintenance dates.',
          },
        ],
      },
    ],
    policyReferenceIds: ['pol-cmvr-rule-62', 'pol-bmtc-public-info'],
    conflictNote:
      'Two notices disagree on the post-transfer maintenance handover date. Readers should check the official BMTC website before assuming depot availability.',
    sourceNote: 'Reference entry demonstrating conflict detection and fleet-transfer non-double-counting.',
    statusHistory: [
      {
        date: '2026-11-15',
        action: STATUS_HISTORY_ACTIONS.FLEET_TRANSFERRED,
        summary: 'Aggregate fleet batch transferred out to BMTC Central-West Operations Depot.',
        documentRef: 'REF-BMTC-FT-09',
      },
      {
        date: '2026-12-01',
        action: STATUS_HISTORY_ACTIONS.CONFLICT_FLAGGED,
        summary: 'Handover date discrepancy flagged for editorial verification.',
      },
    ],
  }),

  createDepotDisclosureModel({
    id: 'depot-best-island-south',
    depotCode: 'BEST-IS-02',
    name: 'BEST South Island Depot (Reference Entry)',
    formerNames: [],
    authorityId: 'auth-best',
    authorityName: 'BEST Undertaking (Mumbai)',
    authorityShortCode: 'BEST',
    jurisdiction: 'Maharashtra',
    serviceRegion: 'South Mumbai',
    city: 'Mumbai',
    dataDisclosureStatus: SOURCE_RECORD_STATUSES.STALE,
    isReferenceFixture: true,
    officialPortalUrl: 'https://www.bestundertaking.com/',
    officialSourceUrl: 'https://www.bestundertaking.com/',
    publishedAt: '2026-03-10',
    effectiveDate: '2026-03-15',
    lastVerifiedAt: '2026-04-01',
    corridorsServed: ['South Island Trunk Group'],
    grievanceChannel: {
      authorityPortalUrl: 'https://www.bestundertaking.com/',
      grievancePortalUrl: 'https://customercare.bestundertaking.com',
      helpline: null,
      email: 'decgrf@bestundertaking.com',
      channelLabel: 'BEST Customer Care / ICRS & CGRF',
      responseTimelineNote: 'Check BEST official portal for current bus-service vs electricity grievance routing.',
      lastVerifiedAt: '2026-12-26',
    },
    accessibleFleet: {
      supportedByCurrentOfficialData: true,
      disclosedLowFloorCount: null,
      disclosedAccessibleShareNote: 'Stale source — last verified more than 180 days ago.',
      officialSourceUrl: 'https://www.bestundertaking.com/',
      publishedAt: '2026-03-10',
      lastVerifiedAt: '2026-04-01',
      unavailableReason: 'Source record exceeds the 180-day freshness threshold.',
    },
    maintenanceSchedule: [
      {
        id: 'ms-best-is02-stale',
        programName: 'Aggregate Monsoon-Prep Preventive Check',
        cadenceLabel: 'Stale schedule — re-verification required',
        summary: 'Entry has not been re-verified within 180 days. Confirm current schedule directly with BEST.',
        windowLabel: null,
        lastPublishedAt: '2026-03-10',
        effectiveDate: '2026-03-15',
        lastVerifiedAt: '2026-04-01',
        officialSourceUrl: 'https://www.bestundertaking.com/',
        status: SOURCE_RECORD_STATUSES.STALE,
      },
    ],
    policyReferenceIds: ['pol-cmvr-rule-62', 'pol-parivahan-form-38a'],
    sourceNote: 'Reference entry demonstrating automatic stale-data warning (>180 days since verification).',
    statusHistory: [
      {
        date: '2026-04-01',
        action: STATUS_HISTORY_ACTIONS.VERIFIED,
        summary: 'Last recorded verification date (now >180 days old).',
      },
    ],
  }),

  createDepotDisclosureModel({
    id: 'depot-mtc-north',
    depotCode: 'MTC-N-07',
    name: 'MTC North Zone Depot (Reference Entry)',
    formerNames: [],
    authorityId: 'auth-mtc',
    authorityName: 'Metropolitan Transport Corporation (MTC Chennai)',
    authorityShortCode: 'MTC',
    jurisdiction: 'Tamil Nadu',
    serviceRegion: 'Chennai North',
    city: 'Chennai',
    dataDisclosureStatus: SOURCE_RECORD_STATUSES.UNAVAILABLE,
    isReferenceFixture: true,
    officialPortalUrl: 'https://mtcbus.tn.gov.in/',
    officialSourceUrl: null,
    publishedAt: null,
    effectiveDate: null,
    lastVerifiedAt: null,
    corridorsServed: ['North Chennai Coastal Feeder'],
    grievanceChannel: {
      authorityPortalUrl: 'https://mtcbus.tn.gov.in/',
      grievancePortalUrl: null,
      helpline: '149',
      email: 'customercare.mtc@tn.gov.in',
      channelLabel: 'MTC Official Website, Helpline 149 & Customer Care Email',
      lastVerifiedAt: '2026-12-26',
    },
    accessibleFleet: {
      supportedByCurrentOfficialData: false,
      disclosedLowFloorCount: null,
      disclosedAccessibleShareNote: null,
      officialSourceUrl: null,
      publishedAt: null,
      lastVerifiedAt: null,
      unavailableReason: 'No current depot-level maintenance or accessible bus disclosure source is linked.',
    },
    maintenanceSchedule: [],
    policyReferenceIds: ['pol-cmvr-rule-62', 'pol-parivahan-form-38a'],
    sourceNote: 'Reference entry demonstrating an unavailable-source state without inventing schedules or dates.',
    statusHistory: [
      {
        date: '2026-12-26',
        action: STATUS_HISTORY_ACTIONS.MARKED_UNAVAILABLE,
        summary: 'Marked unavailable pending direct official depot-level disclosure.',
      },
    ],
  }),

  createDepotDisclosureModel({
    id: 'depot-pmpml-pune-central',
    depotCode: 'PMPML-PC-03',
    name: 'PMPML Central Corridor Depot (Reference Entry)',
    formerNames: ['PMT Central Yard (Historical Name)'],
    authorityId: 'auth-pmpml',
    authorityName: 'Pune Mahanagar Parivahan Mahamandal Limited (PMPML)',
    authorityShortCode: 'PMPML',
    jurisdiction: 'Maharashtra',
    serviceRegion: 'Pune Central',
    city: 'Pune',
    dataDisclosureStatus: SOURCE_RECORD_STATUSES.CURRENT,
    isReferenceFixture: true,
    officialPortalUrl: 'https://www.pmpml.org/',
    officialSourceUrl: 'https://www.pmpml.org/',
    publishedAt: '2026-11-20',
    effectiveDate: '2026-12-01',
    lastVerifiedAt: '2026-12-20',
    corridorsServed: ['Swargate – Shivajinagar Corridor'],
    grievanceChannel: {
      authorityPortalUrl: 'https://www.pmpml.org/',
      grievancePortalUrl: null,
      helpline: '020-24545454',
      email: null,
      channelLabel: 'PMPML Official Website & Helpline 020-24545454',
      lastVerifiedAt: '2026-12-26',
    },
    accessibleFleet: {
      supportedByCurrentOfficialData: false,
      disclosedLowFloorCount: null,
      disclosedAccessibleShareNote: null,
      officialSourceUrl: null,
      publishedAt: null,
      lastVerifiedAt: null,
      unavailableReason: 'Verify low-floor or accessible service availability directly with PMPML helpline.',
    },
    maintenanceSchedule: [
      {
        id: 'ms-pmpml-pc03-routine',
        programName: 'Aggregate Quarterly Safety & Fitness Readiness Review',
        cadenceLabel: 'Quarterly aggregate review',
        summary: 'Reference aggregate entry covering periodic Form 38 fitness renewal preparation batches.',
        windowLabel: 'Quarterly rotating review',
        lastPublishedAt: '2026-11-20',
        effectiveDate: '2026-12-01',
        lastVerifiedAt: '2026-12-20',
        officialSourceUrl: 'https://www.pmpml.org/',
        status: SOURCE_RECORD_STATUSES.CURRENT,
      },
    ],
    policyReferenceIds: ['pol-cmvr-rule-62', 'pol-parivahan-form-38a'],
    sourceNote: 'Reference entry linking PMPML official portal and helpline without inventing unverified sub-pages.',
    statusHistory: [
      {
        date: '2026-11-20',
        action: STATUS_HISTORY_ACTIONS.PUBLISHED,
        summary: 'Added as reference entry with verified PMPML official portal and helpline.',
        sourceUrl: 'https://www.pmpml.org/',
      },
    ],
  }),
]);

export const INITIAL_DISRUPTION_NOTICES = Object.freeze([
  createDisruptionNotice({
    id: 'dis-dtc-s01-2026-02',
    depotId: 'depot-dtc-sarojini-south',
    title: 'Amended Maintenance Window — Minor Off-Peak Frequency Adjustment',
    corridorSummary: 'Ring Road South Corridor (aggregate notice)',
    reasonSummary: 'Scheduled aggregate brake & door safety inspection rotation.',
    passengerImpact: 'Off-peak wait times may be slightly longer on select feeder runs; confirm timetable on DTC portal.',
    status: SOURCE_RECORD_STATUSES.AMENDED,
    jurisdiction: 'Delhi (NCT)',
    officialSourceUrl: 'https://dtc.delhi.gov.in/',
    documentRef: 'REF-DTC-DIS-02',
    publishedAt: '2026-12-02',
    effectiveDate: '2026-12-05',
    effectiveTo: '2027-01-15',
    lastVerifiedAt: '2026-12-10',
    supersedesNoticeId: 'dis-dtc-s01-2026-01',
    statusHistory: [
      {
        date: '2026-11-25',
        action: STATUS_HISTORY_ACTIONS.PUBLISHED,
        summary: 'Original disruption notice REF-DTC-DIS-01 issued.',
        documentRef: 'REF-DTC-DIS-01',
      },
      {
        date: '2026-12-02',
        action: STATUS_HISTORY_ACTIONS.AMENDED,
        summary: 'Extended end date and narrowed affected off-peak window via REF-DTC-DIS-02.',
        documentRef: 'REF-DTC-DIS-02',
        previousValue: 'dis-dtc-s01-2026-01',
        newValue: 'dis-dtc-s01-2026-02',
      },
    ],
  }),
  createDisruptionNotice({
    id: 'dis-dtc-s01-2026-01',
    depotId: 'depot-dtc-sarojini-south',
    title: 'Earlier Maintenance Notice (Superseded)',
    corridorSummary: 'Ring Road South Corridor',
    reasonSummary: 'Initial preventive inspection notice.',
    passengerImpact: 'Do not rely on this superseded notice — see REF-DTC-DIS-02.',
    status: SOURCE_RECORD_STATUSES.SUPERSEDED,
    jurisdiction: 'Delhi (NCT)',
    officialSourceUrl: 'https://dtc.delhi.gov.in/',
    documentRef: 'REF-DTC-DIS-01',
    publishedAt: '2026-11-25',
    effectiveDate: '2026-11-28',
    effectiveTo: '2026-12-20',
    lastVerifiedAt: '2026-11-26',
    supersededByNoticeId: 'dis-dtc-s01-2026-02',
    statusHistory: [
      {
        date: '2026-11-25',
        action: STATUS_HISTORY_ACTIONS.PUBLISHED,
        summary: 'Initial disruption notice published.',
        documentRef: 'REF-DTC-DIS-01',
      },
      {
        date: '2026-12-02',
        action: STATUS_HISTORY_ACTIONS.SUPERSEDED,
        summary: 'Superseded by REF-DTC-DIS-02.',
        documentRef: 'REF-DTC-DIS-02',
        newValue: 'dis-dtc-s01-2026-02',
      },
    ],
  }),
  createDisruptionNotice({
    id: 'dis-bmtc-ef11-conflict',
    depotId: 'depot-bmtc-east-feeder',
    title: 'Post-Transfer Feeder Re-allocation Notice (Conflicting Dates)',
    corridorSummary: 'East Outer Ring Feeder Group',
    reasonSummary: 'Preventive inspection handover following aggregate fleet transfer.',
    passengerImpact: 'Two notices give conflicting dates. Check BMTC official announcements before travel.',
    status: SOURCE_RECORD_STATUSES.CONFLICTING,
    jurisdiction: 'Karnataka',
    officialSourceUrl: 'https://mybmtc.karnataka.gov.in/',
    documentRef: 'REF-BMTC-DIS-CONFLICT',
    publishedAt: '2026-11-18',
    effectiveDate: '2026-11-25',
    effectiveTo: null,
    lastVerifiedAt: '2026-12-01',
    conflictNote: 'Circular 1 cites 25 Nov handover; Circular 2 cites 02 Dec handover.',
    statusHistory: [
      {
        date: '2026-11-18',
        action: STATUS_HISTORY_ACTIONS.PUBLISHED,
        summary: 'Published feeder maintenance handover notice.',
      },
      {
        date: '2026-12-01',
        action: STATUS_HISTORY_ACTIONS.CONFLICT_FLAGGED,
        summary: 'Date conflict identified against second circular.',
      },
    ],
  }),
  createDisruptionNotice({
    id: 'dis-best-is02-stale',
    depotId: 'depot-best-island-south',
    title: 'Older Scheduled Maintenance Advisory (Stale)',
    corridorSummary: 'South Island Trunk Group',
    reasonSummary: 'Archived pre-monsoon inspection block.',
    passengerImpact: 'Last verified >180 days ago. Verify directly with BEST before assuming current impact.',
    status: SOURCE_RECORD_STATUSES.STALE,
    jurisdiction: 'Maharashtra',
    officialSourceUrl: 'https://www.bestundertaking.com/',
    documentRef: 'REF-BEST-DIS-OLD',
    publishedAt: '2026-03-10',
    effectiveDate: '2026-03-15',
    effectiveTo: '2026-04-30',
    lastVerifiedAt: '2026-04-01',
    statusHistory: [
      {
        date: '2026-03-10',
        action: STATUS_HISTORY_ACTIONS.PUBLISHED,
        summary: 'Advisory recorded for reference.',
      },
    ],
  }),
]);

export const INITIAL_FLEET_TRANSFERS = Object.freeze([
  createFleetTransferRecord({
    id: 'ft-bmtc-ef11-to-cw04',
    fromDepotId: 'depot-bmtc-east-feeder',
    fromDepotLabel: 'BMTC East Feeder Depot (BMTC-EF-11)',
    toDepotId: 'depot-bmtc-central-west',
    toDepotLabel: 'BMTC Central-West Operations Depot (BMTC-CW-04)',
    effectiveDate: '2026-11-15',
    publishedAt: '2026-11-05',
    lastVerifiedAt: '2026-12-01',
    vehicleBandSummary: 'Aggregate city-feeder batch (no individual registration or chassis IDs published)',
    disclosedBatchCount: null,
    officialSourceUrl: 'https://mybmtc.karnataka.gov.in/',
    documentRef: 'REF-BMTC-FT-09',
    status: SOURCE_RECORD_STATUSES.CURRENT,
    statusHistory: [
      {
        date: '2026-11-05',
        action: STATUS_HISTORY_ACTIONS.PUBLISHED,
        summary: 'Reference transfer notice recorded prior to effective handover date.',
        documentRef: 'REF-BMTC-FT-09',
      },
      {
        date: '2026-11-15',
        action: STATUS_HISTORY_ACTIONS.FLEET_TRANSFERRED,
        summary: 'Effective date reached; both depot histories link to REF-BMTC-FT-09 to prevent double-counting.',
        documentRef: 'REF-BMTC-FT-09',
      },
    ],
  }),
]);
