/**
 * Synthetic demonstration disclosures for Local Market Fire Safety Inspection
 * and Corrective Action Transparency Tracker (#4335).
 *
 * All market names, docket references, dates, and corrective notices below are
 * synthetic demonstration fixtures carrying `isSyntheticDemo: true`. They are
 * NEVER real inspection findings and must NEVER be relied on as official records.
 */

export const MARKET_FIRE_FIXTURE_WATERMARK = 'SYNTH-CIVIC-SETU-v1';

export const SYNTHETIC_MARKET_DISCLOSURES = Object.freeze([
  {
    id: 'MKT-DEMO-DL-001',
    isSyntheticDemo: true,
    watermark: MARKET_FIRE_FIXTURE_WATERMARK,
    recordTier: 'inspection_disclosure',
    marketName: 'Model Town Retail Arcade Block C (Synthetic Demo)',
    locality: 'Ward Demo 12, Delhi',
    state: 'Delhi',
    marketType: 'municipal_enclosed_market',
    authorityName: 'Delhi Fire Service (DFS) & MCD Market Wing',
    referenceDocket: 'SYNTH/DFS/MKT/2026/014',
    lastInspectionDate: '2026-12-05',
    disclosureStatus: 'notice_issued',
    verificationStateLabel: 'Synthetic Demo Fixture — Not an Official Building Record',
    hazardFlags: ['blocked_exits', 'extinguisher_access'],
    summary:
      'Demonstration fixture showing a corridor exit obstruction notice alongside pending extinguisher refill verification.',
    correctiveMilestones: [
      { date: '2026-12-05', stage: 'inspection_scheduled', note: 'Site walkthrough logged (synthetic demo).' },
      { date: '2026-12-10', stage: 'notice_issued', note: 'Exit clearance & aisle widening rectification cited (synthetic demo).' },
    ],
    sourceRecordId: 'MFS-DL-DFSP-005',
  },
  {
    id: 'MKT-DEMO-MH-002',
    isSyntheticDemo: true,
    watermark: MARKET_FIRE_FIXTURE_WATERMARK,
    recordTier: 'inspection_disclosure',
    marketName: 'Central Wholesale Grain & Spice Yard (Synthetic Demo)',
    locality: 'Market Yard Sector B, Maharashtra',
    state: 'Maharashtra',
    marketType: 'wholesale_mandi_yard',
    authorityName: 'Maharashtra Fire Services / District Electrical Inspector',
    referenceDocket: 'SYNTH/MFB/FORMB/2026/208',
    lastInspectionDate: '2026-11-18',
    disclosureStatus: 'corrective_action_in_progress',
    verificationStateLabel: 'Synthetic Demo Fixture — Conflicting Portal Demo',
    hazardFlags: ['unsafe_wiring', 'corrective_followup'],
    summary:
      'Demonstration fixture where municipal market stall licence shows active while bi-annual Form-B & overhead feeder rewiring remain under corrective follow-up.',
    correctiveMilestones: [
      { date: '2026-11-18', stage: 'notice_issued', note: 'Exposed overhead feeder conduit flagged (synthetic demo).' },
      { date: '2026-12-14', stage: 'corrective_action_in_progress', note: 'Main panel enclosure replacement underway (synthetic demo).' },
    ],
    sourceRecordId: 'MFS-MH-BMCE-008',
  },
  {
    id: 'MKT-DEMO-KA-003',
    isSyntheticDemo: true,
    watermark: MARKET_FIRE_FIXTURE_WATERMARK,
    recordTier: 'inspection_disclosure',
    marketName: 'East Civic Municipal Market Shed (Synthetic Demo)',
    locality: 'Civic Market Zone, Bengaluru',
    state: 'Karnataka',
    marketType: 'municipal_enclosed_market',
    authorityName: 'KSFES & BBMP Market Wing',
    referenceDocket: 'SYNTH/KSFES/FCC/2026/077',
    lastInspectionDate: '2026-12-12',
    disclosureStatus: 'reinspection_pending',
    verificationStateLabel: 'Synthetic Demo Fixture — Re-Inspection Pending',
    hazardFlags: ['extinguisher_access', 'hydrant_or_alarm'],
    summary:
      'Demonstration fixture tracking hydrant valve clearance and extinguisher re-mounting awaiting verification re-inspection.',
    correctiveMilestones: [
      { date: '2026-12-12', stage: 'notice_issued', note: 'Blocked hydrant & missing tag cited (synthetic demo).' },
      { date: '2026-12-22', stage: 'reinspection_pending', note: 'Custodian logged replacement; official re-inspection pending (synthetic demo).' },
    ],
    sourceRecordId: 'MFS-KA-KSFE-009',
  },
  {
    id: 'MKT-DEMO-TN-004',
    isSyntheticDemo: true,
    watermark: MARKET_FIRE_FIXTURE_WATERMARK,
    recordTier: 'inspection_disclosure',
    marketName: 'Harbour Road Mixed-Use Commercial Plaza (Synthetic Demo)',
    locality: 'Mixed Commercial Precinct, Tamil Nadu',
    state: 'Tamil Nadu',
    marketType: 'commercial_arcade_mixed_use',
    authorityName: 'TNFRS & Local Municipal Authority',
    referenceDocket: 'SYNTH/TNFRS/MIX/2026/319',
    lastInspectionDate: '2026-10-01',
    disclosureStatus: 'rectification_recorded',
    verificationStateLabel: 'Synthetic Demo Fixture — Date-Scoped Rectification',
    hazardFlags: ['mixed_occupancy', 'blocked_exits'],
    summary:
      'Demonstration fixture showing a date-scoped rectification record for ground-floor mercantile exits; subsequent alterations require fresh inspection.',
    correctiveMilestones: [
      { date: '2026-10-01', stage: 'rectification_recorded', note: 'Ground exit shutter cleared as of 2026-10-01 (synthetic demo).' },
    ],
    sourceRecordId: 'MFS-TN-TNFR-011',
  },
  {
    id: 'MKT-DEMO-UP-005',
    isSyntheticDemo: true,
    watermark: MARKET_FIRE_FIXTURE_WATERMARK,
    recordTier: 'inspection_disclosure',
    marketName: 'District Haat & Weekly Bazaar Enclosure (Synthetic Demo)',
    locality: 'Unlisted Block Market, Uttar Pradesh',
    state: 'Uttar Pradesh',
    marketType: 'weekly_or_street_bazaar',
    authorityName: 'District Fire Officer / ULB / UP Mandi Parishad',
    referenceDocket: 'UNAVAILABLE',
    lastInspectionDate: null,
    disclosureStatus: 'observed_unverified',
    verificationStateLabel: 'Synthetic Demo Fixture — Unavailable Online Register',
    hazardFlags: ['unsafe_wiring', 'blocked_exits'],
    summary:
      'Demonstration fixture illustrating an unlisted market where no online fire inspection ledger exists centrally; uncertainty is shown explicitly.',
    correctiveMilestones: [],
    sourceRecordId: 'MFS-UP-UPFS-012',
  },
]);
