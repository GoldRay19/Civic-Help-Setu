/**
 * @file catalog.js
 * @description Official sourced catalog and clearly marked illustrative offline
 * disruption scenarios for the Emergency Electricity & Water Outage Impact
 * Reporting Hub (#8041).
 *
 * All official source URLs, helplines, and verification dates reuse existing
 * verified repository registries (utilityOutageAssistanceService,
 * upElectricityOutageService, waterMeterDisputeService, emergencyRestorationDashboard).
 *
 * IMPORTANT: Entries in SAMPLE_DISRUPTION_NOTICES and SAMPLE_DATA_FEEDS are
 * illustrative offline test scenarios only — NOT live government outage feeds,
 * real-time utility status, or confirmed dispatch notices.
 */

import { EMERGENCY_SAFETY_GUIDANCE } from '../../services/utilityOutageAssistanceService.js';
import { UPPCL_DISCOMS } from '../../services/upElectricityOutageService.js';
import { WATER_BOARD_AUTHORITIES } from '../../services/waterMeterDisputeService.js';

export const HUB_META = {
  issueNumber: 8041,
  referenceIso: '2026-12-30T11:00:00Z',
  noticeStaleAfterHours: 24,
  sourceStaleAfterDays: 90,
  etaConflictThresholdHours: 2,
  duplicateWindowHours: 6,
  title: 'Emergency Electricity & Water Outage Impact Reporting Hub',
  eyebrow: 'Multi-Utility Public Information Tool',
  badgeText: 'Information Aid Only',
  subtitle:
    'Find official outage notices, utility complaint channels, emergency supply announcements, and restoration updates across electricity and water disruptions — separating confirmed estimates from unverified observations.',
  disclaimer:
    'Civic Help Setu is NOT a government service, live outage telemetry feed, or emergency dispatch desk. For immediate electrical or water-main hazards call 112 or the relevant utility helpline directly. Sample incident records below are illustrative offline scenarios for review and testing.',
  privacyNotice:
    'Do NOT enter sensitive health details (such as medical devices, conditions, pregnancy, or disability), household vulnerability details (such as income, BPL/ration card, elderly living alone), or personal identifiers (Aadhaar, PAN, phone, email, meter/account ID, exact house number).',
};

export const UTILITIES = [
  {
    id: 'electricity',
    label: 'Electricity',
    emergencyNumber: EMERGENCY_SAFETY_GUIDANCE.electricity.emergencyNumber,
    safetyNotices: EMERGENCY_SAFETY_GUIDANCE.electricity.safetyNotices,
  },
  {
    id: 'water',
    label: 'Water Supply',
    emergencyNumber: EMERGENCY_SAFETY_GUIDANCE.water.emergencyNumber,
    safetyNotices: EMERGENCY_SAFETY_GUIDANCE.water.safetyNotices,
  },
];

export const RECORD_CLASSES = {
  CONFIRMED_OFFICIAL: 'confirmed_official',
  UNVERIFIED_OBSERVATION: 'unverified_observation',
};

export const NOTICE_CATEGORIES = [
  { id: 'outage_notice', label: 'Outage notice' },
  { id: 'emergency_supply', label: 'Emergency supply / tanker' },
  { id: 'restoration_update', label: 'Restoration update' },
  { id: 'resident_observation', label: 'Resident observation' },
];

export const IMPACT_CATEGORIES = [
  { id: 'complete_outage', label: 'Complete outage (no supply)' },
  { id: 'low_voltage_or_pressure', label: 'Low voltage or low water pressure' },
  { id: 'water_contamination_alert', label: 'Discoloured or suspected contaminated water' },
  { id: 'tanker_or_alternate_delay', label: 'Missed emergency tanker or alternate supply' },
  { id: 'feeder_or_main_hazard', label: 'Feeder trip or burst pipe (call 112 for danger)' },
];

export const SCOPE_OPTIONS = [
  { id: 'single_block', label: 'Single street or block' },
  { id: 'neighbourhood', label: 'Multiple streets / neighbourhood' },
  { id: 'ward_wide', label: 'Wide ward or locality area' },
  { id: 'unknown', label: 'Scope unknown / unverified' },
];

/**
 * Authoritative official sources and utility complaint channels.
 * No contacts, timelines, or URLs are invented.
 */
export const OFFICIAL_SOURCES = [
  {
    id: 'src-ndma',
    authority: 'National Disaster Management Authority (NDMA)',
    jurisdiction: 'All India',
    utilityScope: ['electricity', 'water'],
    channelType: 'Safety advisories',
    sourceUrl: 'https://ndma.gov.in',
    complaintChannel: 'Emergency safety guidance and national disaster advisories',
    helpline: '112 / 1078',
    lastVerifiedDate: '2026-11-25',
    availability: 'available',
  },
  {
    id: 'src-sachet',
    authority: 'SACHET — National Disaster Alert Portal (NDMA)',
    jurisdiction: 'All India',
    utilityScope: ['electricity', 'water'],
    channelType: 'Emergency alerts',
    sourceUrl: 'https://sachet.ndma.gov.in/',
    complaintChannel: 'Official national public alert portal (not a local utility ticket desk)',
    helpline: '112',
    lastVerifiedDate: '2026-12-28',
    availability: 'available',
  },
  {
    id: 'src-powermin',
    authority: 'Ministry of Power — Consumer Rights Framework',
    jurisdiction: 'All India (model framework)',
    utilityScope: ['electricity'],
    channelType: 'Standards & rights',
    sourceUrl: 'https://powermin.gov.in',
    complaintChannel: 'National power reliability baseline; state SERCs enforce binding SLAs',
    helpline: '1912',
    lastVerifiedDate: '2026-11-10',
    availability: 'available',
  },
  {
    id: 'src-delhi-power',
    authority: 'Delhi Power Department & DISCOMs (BSES / TPDDL)',
    jurisdiction: 'Delhi (IN-DL)',
    utilityScope: ['electricity'],
    channelType: 'Outage complaints',
    sourceUrl: 'https://power.delhi.gov.in',
    complaintChannel: 'Official Delhi power portal and BSES outage portal (https://www.bsesdelhi.com)',
    helpline: '19122 / 19123 / 19124',
    lastVerifiedDate: '2026-11-20',
    availability: 'available',
  },
  {
    id: 'src-up-uppcl',
    authority: UPPCL_DISCOMS.MVVNL.name + ' (UPPCL)',
    jurisdiction: 'Uttar Pradesh (IN-UP)',
    utilityScope: ['electricity'],
    channelType: 'Outage complaints',
    sourceUrl: 'https://uppcl.org',
    complaintChannel: 'UPPCL official portal and 1912 helpline (record last verified Feb 2025 — re-verify before quoting)',
    helpline: UPPCL_DISCOMS.MVVNL.helpline,
    lastVerifiedDate: '2025-02-01',
    availability: 'available',
  },
  {
    id: 'src-dl-djb',
    authority: WATER_BOARD_AUTHORITIES.DJB_DELHI.boardName,
    jurisdiction: 'Delhi (IN-DL)',
    utilityScope: ['water'],
    channelType: 'Water complaints & tankers',
    sourceUrl: WATER_BOARD_AUTHORITIES.DJB_DELHI.sourceUrl,
    complaintChannel: WATER_BOARD_AUTHORITIES.DJB_DELHI.grievanceChannel,
    helpline: '1916',
    lastVerifiedDate: '2026-11-18',
    availability: 'available',
  },
  {
    id: 'src-ka-bwssb',
    authority: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.boardName,
    jurisdiction: 'Bengaluru, Karnataka (IN-KA)',
    utilityScope: ['water'],
    channelType: 'Water complaints & supply',
    sourceUrl: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.sourceUrl,
    complaintChannel: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.grievanceChannel,
    helpline: '1916',
    lastVerifiedDate: '2026-11-15',
    availability: 'available',
  },
  {
    id: 'src-mh-pmc',
    authority: WATER_BOARD_AUTHORITIES.PMC_PUNE.boardName,
    jurisdiction: 'Pune, Maharashtra (IN-MH)',
    utilityScope: ['water'],
    channelType: 'Water complaints & supply',
    sourceUrl: WATER_BOARD_AUTHORITIES.PMC_PUNE.sourceUrl,
    complaintChannel: WATER_BOARD_AUTHORITIES.PMC_PUNE.grievanceChannel,
    helpline: 'Not listed in verified repo record — check official portal',
    lastVerifiedDate: WATER_BOARD_AUTHORITIES.PMC_PUNE.lastVerifiedDate,
    availability: 'available',
  },
  {
    id: 'src-igod',
    authority: 'Integrated Government Online Directory — Districts (NIC)',
    jurisdiction: 'All India',
    utilityScope: ['electricity', 'water'],
    channelType: 'District directory',
    sourceUrl: 'https://igod.gov.in/districts',
    complaintChannel: 'Locate official district administration portals when local utility feed is unavailable',
    helpline: 'Not listed — check district site',
    lastVerifiedDate: '2026-12-28',
    availability: 'available',
  },
];

/**
 * Sample feed status descriptors demonstrating healthy, stale, and missing
 * upstream feeds without inventing live API data.
 */
export const SAMPLE_DATA_FEEDS = [
  {
    id: 'feed-dl-elec',
    label: 'Delhi electricity outage notice snapshot (sample)',
    jurisdiction: 'Delhi (IN-DL)',
    utility: 'electricity',
    sourceId: 'src-delhi-power',
    sourceUrl: 'https://power.delhi.gov.in',
    lastFetchedAt: '2026-12-30T10:15:00Z',
    status: 'available',
  },
  {
    id: 'feed-dl-water',
    label: 'Delhi water supply & tanker bulletin snapshot (sample)',
    jurisdiction: 'Delhi (IN-DL)',
    utility: 'water',
    sourceId: 'src-dl-djb',
    sourceUrl: WATER_BOARD_AUTHORITIES.DJB_DELHI.sourceUrl,
    lastFetchedAt: '2026-12-30T09:45:00Z',
    status: 'available',
  },
  {
    id: 'feed-up-elec',
    label: 'Uttar Pradesh feeder restoration feed (sample — stale)',
    jurisdiction: 'Uttar Pradesh (IN-UP)',
    utility: 'electricity',
    sourceId: 'src-up-uppcl',
    sourceUrl: 'https://uppcl.org',
    lastFetchedAt: '2026-12-28T06:00:00Z',
    status: 'available',
  },
  {
    id: 'feed-ka-water',
    label: 'Bengaluru water outage feed (sample — unavailable)',
    jurisdiction: 'Bengaluru, Karnataka (IN-KA)',
    utility: 'water',
    sourceId: 'src-ka-bwssb',
    sourceUrl: WATER_BOARD_AUTHORITIES.BWSSB_BENGALURU.sourceUrl,
    lastFetchedAt: null,
    status: 'unavailable',
  },
  {
    id: 'feed-mh-water',
    label: 'Pune water tanker schedule feed (sample — missing URL)',
    jurisdiction: 'Pune, Maharashtra (IN-MH)',
    utility: 'water',
    sourceId: 'src-mh-pmc',
    sourceUrl: '',
    lastFetchedAt: null,
    status: 'missing',
  },
];

/**
 * Illustrative offline scenarios exercising:
 * - Confirmed official estimates vs unverified resident observations
 * - Duplicate incidents (same locality, utility, overlapping time window)
 * - Conflicting ETAs (disagreeing restoration windows / status mismatch)
 * - Emergency supply / tanker announcement
 * - Stale notice (> 24 hours old)
 * - Downstream cascade (electricity outage affecting water pumping)
 */
export const SAMPLE_DISRUPTION_NOTICES = [
  {
    id: 'ntc-dl-elec-101',
    utility: 'electricity',
    recordClass: RECORD_CLASSES.CONFIRMED_OFFICIAL,
    category: 'outage_notice',
    jurisdiction: 'Delhi (IN-DL)',
    locality: 'East Zone — Mayur Vihar Phase 1',
    corridorKey: 'mayur-vihar-feeder-11kv',
    title: '11 kV Feeder Maintenance & Fault Isolation',
    summary:
      'Sample official notice: Temporary supply isolation on feeder section affecting local distribution blocks. Water booster pumping may operate on reduced schedule until supply stabilizes.',
    status: 'active',
    issuedAt: '2026-12-30T08:00:00Z',
    lastVerifiedAt: '2026-12-30T10:15:00Z',
    etaAt: '2026-12-30T14:00:00Z',
    etaConfirmed: true,
    authority: 'Delhi Power Department & DISCOMs (BSES / TPDDL)',
    sourceId: 'src-delhi-power',
    sourceUrl: 'https://power.delhi.gov.in',
    cascadeImpact: 'May reduce electric water-booster pumping hours nearby.',
    isSynthetic: true,
  },
  {
    id: 'ntc-dl-elec-102',
    utility: 'electricity',
    recordClass: RECORD_CLASSES.CONFIRMED_OFFICIAL,
    category: 'restoration_update',
    jurisdiction: 'Delhi (IN-DL)',
    locality: 'East Zone — Mayur Vihar Phase 1',
    corridorKey: 'mayur-vihar-feeder-11kv',
    title: '11 kV Feeder Fault Isolation — Duplicate Re-posted Bulletin',
    summary:
      'Sample duplicate bulletin referencing the same feeder fault with a revised restoration estimate. Kept visible so reviewers can reconcile overlapping ETAs.',
    status: 'active',
    issuedAt: '2026-12-30T09:30:00Z',
    lastVerifiedAt: '2026-12-30T10:20:00Z',
    etaAt: '2026-12-30T18:30:00Z',
    etaConfirmed: true,
    authority: 'Delhi Power Department & DISCOMs (BSES / TPDDL)',
    sourceId: 'src-delhi-power',
    sourceUrl: 'https://power.delhi.gov.in',
    cascadeImpact: '',
    isSynthetic: true,
  },
  {
    id: 'ntc-dl-elec-103',
    utility: 'electricity',
    recordClass: RECORD_CLASSES.UNVERIFIED_OBSERVATION,
    category: 'resident_observation',
    jurisdiction: 'Delhi (IN-DL)',
    locality: 'East Zone — Mayur Vihar Phase 1',
    corridorKey: 'mayur-vihar-feeder-11kv',
    title: 'Resident observation: brief flicker then supply still off near market road',
    summary:
      'Unverified community report noting supply remained off after a brief flicker. Does NOT override official restoration notice.',
    status: 'active',
    issuedAt: '2026-12-30T10:25:00Z',
    lastVerifiedAt: '2026-12-30T10:25:00Z',
    etaAt: null,
    etaConfirmed: false,
    authority: 'Unverified resident observation',
    sourceId: null,
    sourceUrl: '',
    cascadeImpact: '',
    isSynthetic: true,
  },
  {
    id: 'ntc-dl-water-201',
    utility: 'water',
    recordClass: RECORD_CLASSES.CONFIRMED_OFFICIAL,
    category: 'emergency_supply',
    jurisdiction: 'Delhi (IN-DL)',
    locality: 'South Zone — Okhla Ward',
    corridorKey: 'okhla-wtp-trunk',
    title: 'Reduced Pressure Advisory & Emergency Water Tanker Point Notice',
    summary:
      'Sample official advisory: Trunk main valve repair lowers evening supply pressure. Confirm active tanker stand locations and timings directly with the 1916 helpline before travel.',
    status: 'partial',
    issuedAt: '2026-12-30T07:00:00Z',
    lastVerifiedAt: '2026-12-30T09:45:00Z',
    etaAt: '2026-12-30T20:00:00Z',
    etaConfirmed: true,
    authority: WATER_BOARD_AUTHORITIES.DJB_DELHI.boardName,
    sourceId: 'src-dl-djb',
    sourceUrl: WATER_BOARD_AUTHORITIES.DJB_DELHI.sourceUrl,
    cascadeImpact: '',
    isSynthetic: true,
  },
  {
    id: 'ntc-dl-water-202',
    utility: 'water',
    recordClass: RECORD_CLASSES.UNVERIFIED_OBSERVATION,
    category: 'resident_observation',
    jurisdiction: 'Delhi (IN-DL)',
    locality: 'South Zone — Okhla Ward',
    corridorKey: 'okhla-wtp-trunk',
    title: 'Resident observation: normal tap flow reported on east lane',
    summary:
      'Unverified observation reporting supply resumed earlier than the official estimate. Conflicts with active official reduced-pressure advisory until confirmed.',
    status: 'restored',
    issuedAt: '2026-12-30T10:10:00Z',
    lastVerifiedAt: '2026-12-30T10:10:00Z',
    etaAt: null,
    etaConfirmed: false,
    authority: 'Unverified resident observation',
    sourceId: null,
    sourceUrl: '',
    cascadeImpact: '',
    isSynthetic: true,
  },
  {
    id: 'ntc-up-elec-301',
    utility: 'electricity',
    recordClass: RECORD_CLASSES.CONFIRMED_OFFICIAL,
    category: 'outage_notice',
    jurisdiction: 'Uttar Pradesh (IN-UP)',
    locality: 'Lucknow — Gomti Nagar Sector C',
    corridorKey: 'gomti-nagar-dt-repair',
    title: 'Distribution Transformer Replacement Update (Stale Notice)',
    summary:
      'Sample stale notice (> 24 hours old) showing why outdated ETAs must be flagged before residents rely on them. Verify current status on 1912 or official portal.',
    status: 'active',
    issuedAt: '2026-12-28T05:00:00Z',
    lastVerifiedAt: '2026-12-28T06:00:00Z',
    etaAt: '2026-12-29T06:00:00Z',
    etaConfirmed: true,
    authority: UPPCL_DISCOMS.MVVNL.name + ' (UPPCL)',
    sourceId: 'src-up-uppcl',
    sourceUrl: 'https://uppcl.org',
    cascadeImpact: 'Verify local overhead tank pumping schedule separately.',
    isSynthetic: true,
  },
];
