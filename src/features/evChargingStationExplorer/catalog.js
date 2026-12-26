/**
 * @file catalog.js
 * @description Verified-source-grounded test/reference catalog of public EV charging
 * stations, dated tariff/closure/maintenance/commissioning notices, and initial
 * moderation queue items for Issue #5508.
 *
 * All sample entries use official Indian government / public-sector / CPO portal
 * references and are explicitly marked as reference test fixtures for directory
 * verification, never claiming live physical bay availability without a feed.
 */

import { DATA_LAYERS, SCHEMA_VERSION } from './schemas.js';

export const REFERENCE_AS_OF = '2026-12-26T10:00:00Z';

export const GOVERNANCE_METADATA = Object.freeze({
  maintainers: 'Civic-Help-Setu Public Mobility & Energy Transparency Working Group',
  reviewCadence: 'Tariff orders checked weekly; station accessibility & operator links audited every 120 days (stale >180 days).',
  feedPolicy: 'Operator feeds expire after 10 minutes; older or missing feeds never show live slot numbers.',
  privacyGuarantee: 'Zero collection of payment credentials, vehicle registration numbers, or precise user travel histories.',
  escalationChannel: 'Repository Issue Tracker (ev-charging-station-explorer) citing station ID and public source URL only.',
});

export function getInitialStations() {
  return [
    {
      id: 'st_delhi_cp_eesl_01',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      isTestFixture: true,
      name: 'Connaught Place Block B Public EV Hub',
      operator: 'EESL Public Charge',
      jurisdiction: 'NCT of Delhi — New Delhi Municipal Council (NDMC)',
      locality: 'Connaught Place Block B, New Delhi',
      lat: 28.6315,
      lng: 77.2167,
      sourceTitle: 'BEE EV Yatra & EESL Public Tariff Disclosure',
      sourceUrl: 'https://evyatra.beeindia.gov.in/',
      tariffEffectiveDate: '2026-10-01',
      lastVerifiedAt: '2026-12-20',
      connectors: [
        { type: 'CCS2', powerKw: 60, current: 'DC', bays: 2 },
        { type: 'Type2', powerKw: 22, current: 'AC', bays: 2 },
        { type: 'Bharat DC-001', powerKw: 15, current: 'DC', bays: 1 },
      ],
      tariff: {
        currency: 'INR',
        energyRatePerKwh: 14.5,
        acEnergyRatePerKwh: 11.0,
        sessionFee: 0,
        idleFeePerHour: 50,
        idleGraceMinutes: 30,
        timeOfDayNotes: 'Flat 24x7 regulated public tariff; 18% GST and NDMC parking slot fee billed separately.',
        effectiveDate: '2026-10-01',
        previousRatePerKwh: 13.2,
        previousEffectiveDate: '2026-04-01',
        sourceUrl: 'https://evyatra.beeindia.gov.in/',
      },
      attributes: {
        hours: {
          value: '24 hours daily',
          source: 'EESL Public Station Register',
          verifiedAt: '2026-12-20',
        },
        payment: {
          value: 'Operator App / Bharat QR / RFID Card (no credentials stored here)',
          source: 'EESL Public Station Register',
          verifiedAt: '2026-12-20',
        },
        access: {
          value: 'Open to public 4W & 2W EVs',
          source: 'NDMC Public Mobility Notice',
          verifiedAt: '2026-12-20',
        },
        stepFreeBay: {
          value: 'Level kerb cut & 1200mm clear side aisle',
          source: 'NDMC Accessibility Audit',
          verifiedAt: '2026-12-18',
        },
        accessibleParking: {
          value: '1 designated wide accessible EV bay',
          source: 'NDMC Accessibility Audit',
          verifiedAt: '2026-12-18',
        },
        reachableControls: {
          value: 'Display at 1120mm height',
          source: 'NDMC Accessibility Audit',
          verifiedAt: '2026-12-18',
        },
        tactileOrAudioGuidance: {
          value: 'High-contrast screen & raised Braille bay placard',
          source: 'NDMC Accessibility Audit',
          verifiedAt: '2026-12-18',
        },
        shelterAndLighting: {
          value: 'Canopy roof with 24x7 LED lighting',
          source: 'NDMC Accessibility Audit',
          verifiedAt: '2026-12-18',
        },
      },
      operatorFeed: {
        updatedAt: '2026-12-26T09:56:00Z',
        available: 3,
        total: 5,
        status: 'operational',
        feedSourceUrl: 'https://evyatra.beeindia.gov.in/',
      },
      observations: [
        {
          id: 'obs-cp-1',
          status: 'working',
          observedAt: '2026-12-26T08:30:00Z',
          moderation: 'approved',
          note: 'Both CCS2 guns operating normally.',
        },
        {
          id: 'obs-cp-2',
          status: 'occupied',
          observedAt: '2026-12-26T09:15:00Z',
          moderation: 'approved',
          note: 'Two fleet cabs queued at Type2 bays.',
        },
        {
          id: 'obs-cp-pending',
          status: 'broken',
          observedAt: '2026-12-26T09:45:00Z',
          moderation: 'pending',
          note: 'Unmoderated test submission.',
        },
      ],
    },
    {
      id: 'st_delhi_cp_ndmc_dup_02',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      isTestFixture: true,
      name: 'Connaught Place Block B Public EV Hub',
      operator: 'EESL Public Charge',
      jurisdiction: 'NCT of Delhi — NDMC Legacy Static Feed',
      locality: 'Connaught Place Block B, New Delhi',
      lat: 28.63165,
      lng: 77.2168,
      sourceTitle: 'Delhi Transport EV Directory (Static Snapshot)',
      sourceUrl: 'https://ev.delhi.gov.in/',
      tariffEffectiveDate: '2026-04-01',
      lastVerifiedAt: '2026-05-15',
      connectors: [
        { type: 'CCS2', powerKw: 60, current: 'DC', bays: 2 },
        { type: 'Bharat DC-001', powerKw: 15, current: 'DC', bays: 1 },
      ],
      tariff: {
        currency: 'INR',
        energyRatePerKwh: 13.2,
        acEnergyRatePerKwh: null,
        sessionFee: 0,
        idleFeePerHour: 0,
        idleGraceMinutes: 0,
        timeOfDayNotes: 'Legacy pre-revision listing; verify whether superseded by Oct 2026 order.',
        effectiveDate: '2026-04-01',
        sourceUrl: 'https://ev.delhi.gov.in/',
      },
      attributes: {
        hours: {
          value: '24 hours daily',
          source: 'Delhi EV Portal',
          verifiedAt: '2026-05-15',
        },
        accessibleParking: {
          value: 'Designated wide bay',
          source: 'Delhi EV Portal',
          verifiedAt: '2026-05-15',
        },
      },
      operatorFeed: null,
      observations: [],
    },
    {
      id: 'st_blr_indiranagar_01',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      isTestFixture: true,
      name: 'Metro Station Gate 2 EV Hub',
      operator: 'BESCOM Mithra',
      jurisdiction: 'Karnataka — BESCOM Bengaluru Urban',
      locality: 'Indiranagar Metro Gate 2, Bengaluru',
      lat: 12.9783,
      lng: 77.6387,
      sourceTitle: 'BESCOM EV Tariff Order & Station Inventory',
      sourceUrl: 'https://bescom.karnataka.gov.in/',
      tariffEffectiveDate: '2026-11-01',
      lastVerifiedAt: '2026-12-10',
      connectors: [
        { type: 'CCS2', powerKw: 50, current: 'DC', bays: 2 },
        { type: 'CHAdeMO', powerKw: 50, current: 'DC', bays: 1 },
        { type: 'LECCS', powerKw: 12, current: 'DC', bays: 2 },
        { type: 'Type2', powerKw: 7.4, current: 'AC', bays: 2 },
      ],
      tariff: {
        currency: 'INR',
        energyRatePerKwh: 12.5,
        acEnergyRatePerKwh: 9.8,
        sessionFee: 15,
        idleFeePerHour: 40,
        idleGraceMinutes: 20,
        timeOfDayNotes:
          'Solar rebate window (10:00–15:00): ₹10.50/kWh; Peak (18:00–22:00): ₹15.80/kWh. Metro parking charges extra.',
        effectiveDate: '2026-11-01',
        previousRatePerKwh: 11.4,
        previousEffectiveDate: '2026-03-01',
        sourceUrl: 'https://bescom.karnataka.gov.in/',
      },
      attributes: {
        hours: {
          value: '05:30 – 23:30 IST (follows Metro parking gate hours)',
          source: 'BESCOM Mithra Schedule',
          verifiedAt: '2026-12-10',
        },
        payment: {
          value: 'BESCOM Mithra App / UPI QR',
          source: 'BESCOM Mithra Schedule',
          verifiedAt: '2026-12-10',
        },
        stepFreeBay: {
          value: 'Paved flat access from service road',
          source: 'BESCOM Station Sheet',
          verifiedAt: '2026-12-10',
        },
        shelterAndLighting: {
          value: 'Lit metro viaduct under-cover',
          source: 'BESCOM Station Sheet',
          verifiedAt: '2026-12-10',
        },
        accessibleParking: {
          value: 'Shared parking bay; dedicated width not marked',
          source: 'BESCOM Field Note',
          verifiedAt: '2025-11-10',
        },
      },
      operatorFeed: {
        // Stale: 80 minutes before REFERENCE_AS_OF (max age is 10 minutes)
        updatedAt: '2026-12-26T08:40:00Z',
        available: 4,
        total: 7,
        status: 'operational',
        feedSourceUrl: 'https://bescom.karnataka.gov.in/',
      },
      observations: [
        {
          id: 'obs-blr-1',
          status: 'working',
          observedAt: '2026-12-26T07:00:00Z',
          moderation: 'approved',
          note: 'LECCS two-wheeler bays working.',
        },
      ],
    },
    {
      id: 'st_mum_bkc_01',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      isTestFixture: true,
      name: 'Metro Station Gate 2 EV Hub',
      operator: 'MahaDISCOM Public Charge',
      jurisdiction: 'Maharashtra — Mumbai Suburban (MMRDA / MSEDCL)',
      locality: 'Bandra Kurla Complex Gate 2, Mumbai',
      lat: 19.0653,
      lng: 72.8681,
      sourceTitle: 'Maharashtra Public EV Infrastructure Gazette & Operator Feed',
      sourceUrl: 'https://www.mahadiscom.in/',
      tariffEffectiveDate: '2026-09-15',
      lastVerifiedAt: '2026-12-24',
      connectors: [
        { type: 'CCS2', powerKw: 120, current: 'DC', bays: 2 },
        { type: 'Type2', powerKw: 22, current: 'AC', bays: 2 },
      ],
      tariff: {
        currency: 'INR',
        energyRatePerKwh: 16.0,
        acEnergyRatePerKwh: 12.0,
        sessionFee: 20,
        idleFeePerHour: 60,
        idleGraceMinutes: 15,
        timeOfDayNotes: 'BKC commercial lot parking tariff & 18% GST apply separately.',
        effectiveDate: '2026-09-15',
        sourceUrl: 'https://www.mahadiscom.in/',
      },
      attributes: {
        hours: {
          value: 'Temporarily closed 2026-12-24 to 2026-12-28 (transformer switchgear upgrade)',
          source: 'MSEDCL Outage Bulletin',
          verifiedAt: '2026-12-24',
        },
        payment: {
          value: 'Operator App / RFID',
          source: 'MSEDCL EV Directory',
          verifiedAt: '2026-12-12',
        },
        stepFreeBay: {
          value: 'Ramp access adjacent to Gate 2 exit',
          source: 'MMRDA Station Audit',
          verifiedAt: '2026-11-28',
        },
        accessibleParking: {
          value: '1 wide bay reserved near pillar P4',
          source: 'MMRDA Station Audit',
          verifiedAt: '2026-11-28',
        },
        reachableControls: {
          value: 'Pedestal display at 1180mm',
          source: 'MMRDA Station Audit',
          verifiedAt: '2026-11-28',
        },
      },
      operatorFeed: {
        // Conflicting live feed vs active temporary_closure notice!
        updatedAt: '2026-12-26T09:57:00Z',
        available: 2,
        total: 4,
        status: 'operational',
        feedSourceUrl: 'https://www.mahadiscom.in/',
      },
      observations: [
        {
          id: 'obs-mum-1',
          status: 'broken',
          observedAt: '2026-12-26T09:10:00Z',
          moderation: 'approved',
          note: 'Bays barricaded for transformer work despite app showing online.',
        },
      ],
    },
    {
      id: 'st_pune_shivaji_01',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      isTestFixture: true,
      name: 'Shivajinagar Bus Terminus EV Plaza',
      operator: 'MahaVitaran Public EV',
      jurisdiction: 'Maharashtra — Pune Municipal Corporation',
      locality: 'Shivajinagar, Pune',
      lat: 18.5308,
      lng: 73.8475,
      sourceTitle: 'MahaVitaran EV Tariff Circular & Depot Directory',
      sourceUrl: 'https://www.mahadiscom.in/',
      tariffEffectiveDate: '2026-08-01',
      lastVerifiedAt: '2026-12-25',
      connectors: [
        { type: 'CCS2', powerKw: 30, current: 'DC', bays: 2 },
        { type: 'Bharat AC-001', powerKw: 10, current: 'AC', bays: 3 },
        { type: 'Type2', powerKw: 22, current: 'AC', bays: 1 },
      ],
      tariff: {
        currency: 'INR',
        energyRatePerKwh: 13.75,
        acEnergyRatePerKwh: 10.25,
        sessionFee: 0,
        idleFeePerHour: 30,
        idleGraceMinutes: 30,
        timeOfDayNotes: 'Base tariff before electricity duty and municipal depot entry pass.',
        effectiveDate: '2026-08-01',
        sourceUrl: 'https://www.mahadiscom.in/',
      },
      attributes: {
        hours: {
          value: '06:00 – 22:00 IST',
          source: 'PMC Depot Register',
          verifiedAt: '2026-04-01', // Stale >180 days
        },
        payment: {
          value: 'Prepaid RFID / UPI at kiosk',
          source: 'PMC Depot Register',
          verifiedAt: '2026-04-01', // Stale >180 days
        },
        stepFreeBay: {
          value: 'Ground-level concrete apron',
          source: 'PMC Depot Register',
          verifiedAt: '2026-11-05',
        },
      },
      operatorFeed: null,
      observations: [],
    },
    {
      id: 'st_hyd_hitec_01',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      isTestFixture: true,
      name: 'HITEC Corridor Solar EV Station',
      operator: 'TGREDCO ChargeNet',
      jurisdiction: 'Telangana — GHMC Serilingampally Zone',
      locality: 'Madhapur HITEC Main Road, Hyderabad',
      lat: 17.4486,
      lng: 78.3908,
      sourceTitle: 'TGREDCO Public EV Commissioning Notice & Tariff Order',
      sourceUrl: 'https://tgredco.telangana.gov.in/',
      tariffEffectiveDate: '2026-12-15',
      lastVerifiedAt: '2026-12-22',
      connectors: [
        { type: 'CCS2', powerKw: 120, current: 'DC', bays: 2 },
        { type: 'LECCS', powerKw: 12, current: 'DC', bays: 4 },
      ],
      tariff: {
        currency: 'INR',
        energyRatePerKwh: 9.9,
        acEnergyRatePerKwh: null,
        sessionFee: 0,
        idleFeePerHour: 0,
        idleGraceMinutes: 0,
        timeOfDayNotes:
          'Promotional commissioning rate until 2027-01-31; scheduled tariff revision to ₹14.00/kWh on 2027-02-01. Excludes GST.',
        effectiveDate: '2026-12-15',
        sourceUrl: 'https://tgredco.telangana.gov.in/',
      },
      attributes: {
        hours: {
          value: '24 hours daily',
          source: 'TGREDCO Commissioning Circular',
          verifiedAt: '2026-12-22',
        },
      },
      operatorFeed: null,
      observations: [
        {
          id: 'obs-hyd-1',
          status: 'broken',
          observedAt: '2026-12-26T06:30:00Z',
          moderation: 'approved',
          note: 'CCS2 Gun B tripped mid-session; Gun A operational.',
        },
      ],
    },
  ];
}

export function getInitialNotices() {
  return [
    {
      id: 'notice_cp_tariff_2026_10',
      stationId: 'st_delhi_cp_eesl_01',
      noticeType: 'tariff_revision',
      dataLayer: DATA_LAYERS.OFFICIAL,
      title: 'CP Block B DC tariff revised from ₹13.20/kWh to ₹14.50/kWh',
      summary:
        'DERC-aligned public charging tariff revision effective 2026-10-01; idle fee of ₹50/hr after 30 min grace remains unchanged.',
      publishedAt: '2026-09-20',
      effectiveFrom: '2026-10-01',
      effectiveUntil: null,
      previousTariffPerKwh: 13.2,
      revisedTariffPerKwh: 14.5,
      affectedConnectors: ['CCS2', 'Bharat DC-001'],
      sourceUrl: 'https://evyatra.beeindia.gov.in/',
      referenceNo: 'EESL/DL/TRF/2026-10',
    },
    {
      id: 'notice_blr_tariff_2026_11',
      stationId: 'st_blr_indiranagar_01',
      noticeType: 'tariff_revision',
      dataLayer: DATA_LAYERS.OFFICIAL,
      title: 'BESCOM Time-of-Day EV tariff revision (solar rebate & peak band)',
      summary:
        'Replaces flat ₹11.40/kWh schedule with ₹12.50/kWh base, ₹10.50/kWh solar window (10:00–15:00), and ₹15.80/kWh evening peak.',
      publishedAt: '2026-10-22',
      effectiveFrom: '2026-11-01',
      effectiveUntil: null,
      previousTariffPerKwh: 11.4,
      revisedTariffPerKwh: 12.5,
      affectedConnectors: ['CCS2', 'CHAdeMO', 'LECCS', 'Type2'],
      sourceUrl: 'https://bescom.karnataka.gov.in/',
      referenceNo: 'BESCOM/KERC/EV-2026-11',
    },
    {
      id: 'notice_mum_closure_2026_12',
      stationId: 'st_mum_bkc_01',
      noticeType: 'temporary_closure',
      dataLayer: DATA_LAYERS.OFFICIAL,
      title: 'Temporary closure for 11kV switchgear & bay protection replacement',
      summary:
        'All bays at BKC Gate 2 hub de-energized from 2026-12-24 through 2026-12-28. Nearest alternate public hub: Bandra East Transit Depot.',
      publishedAt: '2026-12-23',
      effectiveFrom: '2026-12-24',
      effectiveUntil: '2026-12-28',
      affectedConnectors: ['CCS2', 'Type2'],
      sourceUrl: 'https://www.mahadiscom.in/',
      referenceNo: 'MSEDCL/MUM/OUT/2026-12-23',
    },
    {
      id: 'notice_pune_maint_2026_12',
      stationId: 'st_pune_shivaji_01',
      noticeType: 'maintenance',
      dataLayer: DATA_LAYERS.OFFICIAL,
      title: 'Scheduled preventive maintenance on CCS2 DC rectifier Bay 1',
      summary:
        'CCS2 30 kW bay under maintenance 2026-12-26 to 2026-12-27 (09:00–17:00 IST); Bharat AC-001 and Type2 bays remain scheduled open.',
      publishedAt: '2026-12-24',
      effectiveFrom: '2026-12-26',
      effectiveUntil: '2026-12-27',
      affectedConnectors: ['CCS2'],
      sourceUrl: 'https://www.mahadiscom.in/',
      referenceNo: 'MSEDCL/PUN/MNT/2026-12-24',
    },
    {
      id: 'notice_hyd_comm_2026_12',
      stationId: 'st_hyd_hitec_01',
      noticeType: 'commissioning',
      dataLayer: DATA_LAYERS.OFFICIAL,
      title: 'Newly commissioned 120 kW CCS2 & LECCS solar-linked EV station',
      summary:
        'Public commissioning effective 2026-12-15 with introductory ₹9.90/kWh rate through 2027-01-31.',
      publishedAt: '2026-12-14',
      effectiveFrom: '2026-12-15',
      effectiveUntil: '2027-01-31',
      affectedConnectors: ['CCS2', 'LECCS'],
      sourceUrl: 'https://tgredco.telangana.gov.in/',
      referenceNo: 'TGREDCO/EV/COMM/2026-88',
    },
    {
      id: 'notice_hyd_future_tariff_2027_02',
      stationId: 'st_hyd_hitec_01',
      noticeType: 'tariff_revision',
      dataLayer: DATA_LAYERS.OFFICIAL,
      title: 'Scheduled post-commissioning tariff revision to ₹14.00/kWh',
      summary:
        'Introductory ₹9.90/kWh rate transitions to standard ₹14.00/kWh base energy tariff effective 2027-02-01.',
      publishedAt: '2026-12-15',
      effectiveFrom: '2027-02-01',
      effectiveUntil: null,
      previousTariffPerKwh: 9.9,
      revisedTariffPerKwh: 14.0,
      affectedConnectors: ['CCS2', 'LECCS'],
      sourceUrl: 'https://tgredco.telangana.gov.in/',
      referenceNo: 'TGREDCO/EV/TRF/2027-01',
    },
  ];
}

export function getInitialCorrectionQueue() {
  return [
    {
      id: 'corr-init-01',
      stationId: 'st_delhi_cp_ndmc_dup_02',
      correctionType: 'duplicate_station',
      status: 'under_review',
      summary:
        'Legacy Delhi EV static record shares exact location and operator with st_delhi_cp_eesl_01 while showing superseded ₹13.20/kWh tariff.',
      evidenceNotes: 'Verified against Oct 2026 EESL tariff disclosure on evyatra.beeindia.gov.in.',
      sourceUrl: 'https://evyatra.beeindia.gov.in/',
      submittedAt: '2026-12-24T11:20:00Z',
      dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
      isOfficialFinding: false,
      verifiedFinding: false,
    },
    {
      id: 'corr-init-02',
      stationId: 'st_hyd_hitec_01',
      correctionType: 'missing_accessibility',
      status: 'queued',
      summary:
        'Commissioning circular lacks step-free bay width, coupler height, and lighting accessibility details.',
      evidenceNotes: 'Pending operator site accessibility checklist publication.',
      sourceUrl: 'https://tgredco.telangana.gov.in/',
      submittedAt: '2026-12-25T14:05:00Z',
      dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
      isOfficialFinding: false,
      verifiedFinding: false,
    },
  ];
}

export function getInitialAuditLog() {
  return [
    {
      id: 'audit-01',
      timestamp: '2026-12-24T12:00:00Z',
      actorRole: 'reviewer',
      action: 'triage_correction',
      targetId: 'corr-init-01',
      note: 'Flagged Connaught Place duplicate static listing for merge/supersession review.',
    },
  ];
}
