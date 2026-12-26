import { describe, it, expect } from 'vitest';
import {
  DEFAULT_STALENESS_THRESHOLD_DAYS,
  SOURCE_FEED_STATES,
  SOURCE_RECORD_STATUSES,
  createDepotDisclosureModel,
  createDisruptionNotice,
  createFleetTransferRecord,
} from '../data/busDepotFitnessModels.js';
import {
  INITIAL_DEPOT_RECORDS,
  INITIAL_DISRUPTION_NOTICES,
  INITIAL_FLEET_TRANSFERS,
  PORTAL_REFERENCE_DATE_ISO,
} from '../data/busDepotFitnessData.js';
import {
  buildPrintableDepotSummary,
  createDefectReportRecord,
  daysBetweenIso,
  detectProhibitedDepotPortalData,
  evaluateRecordFreshness,
  filterDepots,
  getFleetTransfersForDepot,
  getNoticeLineage,
  getVerifiedAccessibleBusAvailability,
  indexDepotsByAuthorityAndRegion,
  parseIsoDate,
  resolveDepotByAliasOrId,
  resolveSourceFeedState,
  routeReportToGrievanceChannel,
} from './busDepotFitnessService.js';
import {
  BUS_DEPOT_FITNESS_STORAGE_KEY,
  exportSanitizedDepotReportsJson,
  grantDepotFitnessStorageConsent,
  loadDepotFitnessEnvelope,
  saveDepotFitnessReports,
  withdrawDepotFitnessStorageConsent,
} from './busDepotFitnessStorage.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('busDepotFitnessService (#6232)', () => {
  describe('date parsing and staleness boundaries', () => {
    it('parses valid ISO dates and rejects invalid calendar dates', () => {
      expect(parseIsoDate('2026-12-26')).toBeInstanceOf(Date);
      expect(parseIsoDate('2024-02-29')).toBeInstanceOf(Date); // leap year
      expect(parseIsoDate('2026-02-29')).toBeNull(); // non-leap year
      expect(parseIsoDate('2026-02-30')).toBeNull();
      expect(parseIsoDate('2026-13-01')).toBeNull();
      expect(parseIsoDate('26-12-2026')).toBeNull();
      expect(parseIsoDate(null)).toBeNull();
    });

    it('calculates day differences accurately and enforces 180-day boundary', () => {
      expect(daysBetweenIso('2026-06-29', '2026-12-26')).toBe(180);
      expect(daysBetweenIso('2026-06-28', '2026-12-26')).toBe(181);
      expect(daysBetweenIso('bad', '2026-12-26')).toBeNull();

      const freshBoundary = createDepotDisclosureModel({
        id: 'd-boundary-fresh',
        depotCode: 'BF-1',
        name: 'Boundary Fresh',
        authorityId: 'a',
        authorityName: 'A',
        authorityShortCode: 'A',
        jurisdiction: 'State',
        serviceRegion: 'Region',
        city: 'City',
        dataDisclosureStatus: SOURCE_RECORD_STATUSES.CURRENT,
        officialSourceUrl: 'https://morth.nic.in/',
        publishedAt: '2026-06-20',
        effectiveDate: '2026-06-25',
        lastVerifiedAt: '2026-06-29',
        stalenessThresholdDays: DEFAULT_STALENESS_THRESHOLD_DAYS,
      });
      expect(evaluateRecordFreshness(freshBoundary, '2026-12-26').isStale).toBe(false);
      expect(evaluateRecordFreshness(freshBoundary, '2026-12-26').hasCompleteProvenance).toBe(true);

      const staleBoundary = createDepotDisclosureModel({
        ...freshBoundary,
        id: 'd-boundary-stale',
        lastVerifiedAt: '2026-06-28',
      });
      expect(evaluateRecordFreshness(staleBoundary, '2026-12-26').isStale).toBe(true);
      expect(evaluateRecordFreshness(staleBoundary, '2026-12-26').effectiveStatus).toBe(
        SOURCE_RECORD_STATUSES.STALE
      );

      const futureVerified = createDepotDisclosureModel({
        ...freshBoundary,
        id: 'd-future',
        lastVerifiedAt: '2026-12-28',
      });
      expect(evaluateRecordFreshness(futureVerified, '2026-12-26').isFutureVerified).toBe(true);
      expect(evaluateRecordFreshness(futureVerified, '2026-12-26').effectiveStatus).toBe(
        SOURCE_RECORD_STATUSES.CONFLICTING
      );
    });
  });

  describe('indexing, filtering, depot renaming, and fleet transfers', () => {
    it('indexes depots by transport authority and service region', () => {
      const idx = indexDepotsByAuthorityAndRegion(INITIAL_DEPOT_RECORDS);
      expect(idx.authorityOptions.length).toBeGreaterThanOrEqual(4);
      expect(idx.regionOptions).toContain('South Delhi');
      expect(idx.byAuthority['auth-bmtc'].length).toBe(2);
    });

    it('resolves renamed depots via formerNames and surfaces alias matches in search', () => {
      const resolved = resolveDepotByAliasOrId(
        'DTC South Depot Annex (Legacy Label)',
        INITIAL_DEPOT_RECORDS
      );
      expect(resolved?.depot.id).toBe('depot-dtc-sarojini-south');
      expect(resolved?.matchedViaAlias).toBe(true);

      const matches = filterDepots(
        INITIAL_DEPOT_RECORDS,
        { searchQuery: 'Legacy Label' },
        PORTAL_REFERENCE_DATE_ISO
      );
      expect(matches).toHaveLength(1);
      expect(matches[0].matchedFormerName).toContain('Legacy Label');
    });

    it('tracks incoming, outgoing, and scheduled fleet transfers without double counting', () => {
      const outgoing = getFleetTransfersForDepot(
        'depot-bmtc-east-feeder',
        INITIAL_FLEET_TRANSFERS,
        PORTAL_REFERENCE_DATE_ISO
      );
      expect(outgoing[0].direction).toBe('outgoing');
      expect(outgoing[0].timing).toBe('effective');
      expect(outgoing[0].doubleCountWarning).toContain('do not add');

      const incoming = getFleetTransfersForDepot(
        'depot-bmtc-central-west',
        INITIAL_FLEET_TRANSFERS,
        PORTAL_REFERENCE_DATE_ISO
      );
      expect(incoming[0].direction).toBe('incoming');

      const futureTransfer = createFleetTransferRecord({
        id: 'ft-future',
        fromDepotId: 'a',
        fromDepotLabel: 'A',
        toDepotId: 'b',
        toDepotLabel: 'B',
        effectiveDate: '2027-01-10',
        vehicleBandSummary: 'Planned batch',
      });
      expect(getFleetTransfersForDepot('a', [futureTransfer], '2026-12-26')[0].timing).toBe(
        'scheduled'
      );
    });
  });

  describe('notice revision / supersession lineage', () => {
    it('follows superseded-by and supersedes chains and guards cycles', () => {
      const oldLineage = getNoticeLineage('dis-dtc-s01-2026-01', INITIAL_DISRUPTION_NOTICES);
      expect(oldLineage.replacedBy?.id).toBe('dis-dtc-s01-2026-02');
      expect(oldLineage.hasCycle).toBe(false);

      const currentLineage = getNoticeLineage('dis-dtc-s01-2026-02', INITIAL_DISRUPTION_NOTICES);
      expect(currentLineage.supersedes.map((n) => n.id)).toContain('dis-dtc-s01-2026-01');

      const n1 = createDisruptionNotice({
        id: 'cyc-1',
        depotId: 'd',
        title: '1',
        corridorSummary: 'c',
        reasonSummary: 'r',
        passengerImpact: 'p',
        jurisdiction: 'j',
        supersedesNoticeId: 'cyc-2',
      });
      const n2 = createDisruptionNotice({
        id: 'cyc-2',
        depotId: 'd',
        title: '2',
        corridorSummary: 'c',
        reasonSummary: 'r',
        passengerImpact: 'p',
        jurisdiction: 'j',
        supersedesNoticeId: 'cyc-1',
      });
      expect(getNoticeLineage('cyc-1', [n1, n2]).hasCycle).toBe(true);
    });
  });

  describe('accessible bus availability gating', () => {
    it('shows accessible availability only for current, non-stale, non-conflicting official data', () => {
      const bmtc = INITIAL_DEPOT_RECORDS.find((d) => d.id === 'depot-bmtc-central-west');
      expect(getVerifiedAccessibleBusAvailability(bmtc, PORTAL_REFERENCE_DATE_ISO).isSupported).toBe(
        true
      );

      const bestStale = INITIAL_DEPOT_RECORDS.find((d) => d.id === 'depot-best-island-south');
      expect(
        getVerifiedAccessibleBusAvailability(bestStale, PORTAL_REFERENCE_DATE_ISO).status
      ).toBe('stale');

      const conflict = INITIAL_DEPOT_RECORDS.find((d) => d.id === 'depot-bmtc-east-feeder');
      expect(
        getVerifiedAccessibleBusAvailability(conflict, PORTAL_REFERENCE_DATE_ISO).isSupported
      ).toBe(false);

      const unavailable = INITIAL_DEPOT_RECORDS.find((d) => d.id === 'depot-mtc-north');
      expect(
        getVerifiedAccessibleBusAvailability(unavailable, PORTAL_REFERENCE_DATE_ISO).isSupported
      ).toBe(false);
    });
  });

  describe('privacy, credential, and security vulnerability scanner', () => {
    it('blocks PII, credentials, and operational security disclosures', () => {
      expect(detectProhibitedDepotPortalData('Call me at 9876543210').hasPii).toBe(true);
      expect(detectProhibitedDepotPortalData('email test@example.org').hasPii).toBe(true);
      expect(detectProhibitedDepotPortalData('My OTP is 123456').hasCredential).toBe(true);
      expect(
        detectProhibitedDepotPortalData('CCTV blind spot near unmonitored gate').hasSecurityVulnerability
      ).toBe(true);
      expect(
        detectProhibitedDepotPortalData('Exact GPS 12.97159, 77.59456').hasSecurityVulnerability
      ).toBe(true);
      expect(
        detectProhibitedDepotPortalData('VIN: 1HGCM82633A123456').hasSecurityVulnerability
      ).toBe(true);
      expect(
        detectProhibitedDepotPortalData('Wheelchair ramp jammed repeatedly on evening corridor.')
          .hasProhibited
      ).toBe(false);
    });
  });

  describe('grievance routing, defect report validation, and printable summary', () => {
    it('routes jurisdiction-specific channels and uses honest fallback notice when portal URL absent', () => {
      const dtc = INITIAL_DEPOT_RECORDS.find((d) => d.id === 'depot-dtc-sarojini-south');
      const dtcRoute = routeReportToGrievanceChannel(dtc);
      expect(dtcRoute.grievancePortalUrl).toBe('https://dtc.delhi.gov.in/services/passenger-feedback');
      expect(dtcRoute.helplineHref).toBe('tel:1800118181');
      expect(dtcRoute.fallbackNotice).toBeNull();

      const mtc = INITIAL_DEPOT_RECORDS.find((d) => d.id === 'depot-mtc-north');
      const mtcRoute = routeReportToGrievanceChannel(mtc);
      expect(mtcRoute.grievancePortalUrl).toBeNull();
      expect(mtcRoute.authorityPortalUrl).toBe('https://mtcbus.tn.gov.in/');
      expect(mtcRoute.fallbackNotice).toContain('No dedicated depot-level grievance URL');

      expect(routeReportToGrievanceChannel(null).routed).toBe(false);
    });

    it('validates citizen defect reports and keeps them separate from official records', () => {
      const bad = createDefectReportRecord(
        {
          depotId: 'depot-dtc-sarojini-south',
          categoryId: 'accessibility_ramp_lift',
          frequencyId: 'multiple_this_week',
          observedDate: '2027-05-01',
          description: 'short',
        },
        INITIAL_DEPOT_RECORDS,
        PORTAL_REFERENCE_DATE_ISO
      );
      expect(bad.ok).toBe(false);
      expect(bad.errors.length).toBeGreaterThanOrEqual(2);

      const unsafe = createDefectReportRecord(
        {
          depotId: 'depot-dtc-sarojini-south',
          categoryId: 'recurring_safety',
          frequencyId: 'recurring_this_month',
          observedDate: '2026-12-20',
          description: 'Gate code shared near CCTV blind spot and call 9876543210.',
        },
        INITIAL_DEPOT_RECORDS,
        PORTAL_REFERENCE_DATE_ISO
      );
      expect(unsafe.ok).toBe(false);
      expect(unsafe.scan.hasSecurityVulnerability).toBe(true);
      expect(unsafe.scan.hasPii).toBe(true);

      const good = createDefectReportRecord(
        {
          depotId: 'depot-dtc-sarojini-south',
          categoryId: 'accessibility_ramp_lift',
          frequencyId: 'multiple_this_week',
          routeLabel: 'Ring Road South Corridor',
          observedDate: '2026-12-22',
          description: 'Low-floor boarding ramp failed to deploy smoothly during repeated trips.',
        },
        INITIAL_DEPOT_RECORDS,
        PORTAL_REFERENCE_DATE_ISO
      );
      expect(good.ok).toBe(true);
      expect(good.report.verificationStatus).toBe('unverified_citizen_report');

      const summary = buildPrintableDepotSummary(
        INITIAL_DEPOT_RECORDS[0],
        good.report,
        PORTAL_REFERENCE_DATE_ISO
      );
      expect(summary).toContain('CITY BUS DEPOT CONTACT & COMPLAINT PREPARATION SUMMARY');
      expect(summary).toContain('UNVERIFIED');
      expect(summary).toContain('https://dtc.delhi.gov.in/');
    });

    it('returns explicit loading, empty, error, and unavailable feed states', () => {
      expect(resolveSourceFeedState({ mode: SOURCE_FEED_STATES.LOADING }).state).toBe('loading');
      expect(resolveSourceFeedState({ mode: SOURCE_FEED_STATES.ERROR }).errorCode).toBe(
        'SOURCE_RETRIEVAL_FAILED'
      );
      expect(resolveSourceFeedState({ mode: SOURCE_FEED_STATES.UNAVAILABLE }).errorCode).toBe(
        'LIVE_FEED_UNAVAILABLE'
      );
      expect(resolveSourceFeedState({ mode: SOURCE_FEED_STATES.READY, depots: [] }).state).toBe(
        'empty'
      );
    });
  });

  describe('consent-gated storage', () => {
    it('registers key with consentRequired=true and enforces consent, screening, and purge', () => {
      expect(STORAGE_INVENTORY_ALLOWLIST[BUS_DEPOT_FITNESS_STORAGE_KEY]).toMatchObject({
        consentRequired: true,
        storageType: 'localStorage',
      });

      const storage = createMemoryStorage();
      expect(saveDepotFitnessReports([], storage).ok).toBe(false);
      expect(storage.getItem(BUS_DEPOT_FITNESS_STORAGE_KEY)).toBeNull();

      const blocked = grantDepotFitnessStorageConsent(
        [{ routeLabel: 'r', description: 'Call 9876543210 immediately' }],
        storage
      );
      expect(blocked.ok).toBe(false);

      const safeDraft = {
        id: 'rpt-1',
        routeLabel: 'Corridor A',
        description: 'Recurring broken priority-seat handrail observed this week.',
      };
      expect(grantDepotFitnessStorageConsent([safeDraft], storage).ok).toBe(true);
      expect(loadDepotFitnessEnvelope(storage).citizenReports).toHaveLength(1);

      const exported = JSON.parse(exportSanitizedDepotReportsJson([safeDraft]));
      expect(exported.recordKind).toBe('unverified_citizen_defect_report_drafts');
      expect(exported.reports).toHaveLength(1);

      withdrawDepotFitnessStorageConsent(storage);
      expect(storage.getItem(BUS_DEPOT_FITNESS_STORAGE_KEY)).toBeNull();
    });
  });
});
