import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_NOW,
  INITIAL_TANKER_SCHEDULES,
} from './catalog.js';
import {
  applyScheduleUpdate,
  buildComplaintFingerprint,
  detectScheduleConflicts,
  diffScheduleChanges,
  evaluateScheduleFreshness,
  filterSchedules,
  getTrackingStatus,
  groupSchedulesByLocality,
  lookupComplaintByReference,
  routeWaterQualityComplaint,
  sanitizeScheduleRecord,
  submitComplaintReport,
  transitionComplaintStatus,
} from './model.js';

describe('communityWaterTankerWorkflow model (#7811)', () => {
  describe('scheduled vs real-time vehicle tracking boundary', () => {
    it('never implies live tracking without a verified HTTPS feed and fresh timestamp', () => {
      const spoofed = {
        ...INITIAL_TANKER_SCHEDULES[0],
        liveStatus: 'En route — 4 min away',
        etaMinutes: 4,
        gpsCoordinates: { lat: 28.65, lng: 77.19 },
        liveTelemetryFeedVerified: false,
        liveFeedUrl: 'https://delhijalboard.delhi.gov.in/live-feed',
        lastTelemetryAt: CATALOG_REFERENCE_NOW,
      };
      const tracking = getTrackingStatus(spoofed, CATALOG_REFERENCE_NOW);
      expect(tracking.isLive).toBe(false);
      expect(tracking.mode).toBe('scheduled-only');
      expect(tracking.label).toMatch(/no live vehicle tracking/i);

      const cleaned = sanitizeScheduleRecord(spoofed);
      expect(cleaned).not.toHaveProperty('liveStatus');
      expect(cleaned).not.toHaveProperty('etaMinutes');
      expect(cleaned).not.toHaveProperty('gpsCoordinates');
    });

    it('rejects non-HTTPS feeds and stale telemetry timestamps', () => {
      const httpFeed = {
        ...INITIAL_TANKER_SCHEDULES[0],
        liveTelemetryFeedVerified: true,
        liveFeedUrl: 'http://example.gov.in/telemetry',
        lastTelemetryAt: CATALOG_REFERENCE_NOW,
      };
      expect(getTrackingStatus(httpFeed, CATALOG_REFERENCE_NOW).isLive).toBe(false);

      const staleFeed = {
        ...INITIAL_TANKER_SCHEDULES[0],
        liveTelemetryFeedVerified: true,
        liveFeedUrl: 'https://delhijalboard.delhi.gov.in/telemetry',
        lastTelemetryAt: '2026-12-30T08:00:00Z',
      };
      const status = getTrackingStatus(staleFeed, CATALOG_REFERENCE_NOW);
      expect(status.isLive).toBe(false);
      expect(status.label).toMatch(/feed stale/i);
    });

    it('enables live-verified mode only when HTTPS feed is verified and fresh', () => {
      const verified = {
        ...INITIAL_TANKER_SCHEDULES[0],
        liveTelemetryFeedVerified: true,
        liveFeedUrl: 'https://delhijalboard.delhi.gov.in/telemetry',
        lastTelemetryAt: '2026-12-30T08:52:00Z',
      };
      const status = getTrackingStatus(verified, CATALOG_REFERENCE_NOW);
      expect(status.isLive).toBe(true);
      expect(status.mode).toBe('live-verified');
      expect(status.feedUrl).toBe('https://delhijalboard.delhi.gov.in/telemetry');
    });
  });

  describe('ward/village grouping and source freshness', () => {
    it('groups schedules cleanly by urban ward and rural village', () => {
      const wards = filterSchedules(INITIAL_TANKER_SCHEDULES, { localityType: 'ward' });
      const villages = filterSchedules(INITIAL_TANKER_SCHEDULES, { localityType: 'village' });
      expect(wards.length).toBeGreaterThan(0);
      expect(villages.length).toBeGreaterThan(0);
      expect(wards.every((s) => s.localityType === 'ward')).toBe(true);
      expect(villages.every((s) => s.localityType === 'village')).toBe(true);

      const groups = groupSchedulesByLocality(INITIAL_TANKER_SCHEDULES);
      expect(groups.some((g) => g.localityType === 'ward' && g.localityCode === 'Ward 78')).toBe(true);
      expect(groups.some((g) => g.localityType === 'village' && g.localityCode === 'GP-Dholi-01')).toBe(true);
    });

    it('classifies current, stale, cancelled, and unverified source timestamps', () => {
      const byId = Object.fromEntries(INITIAL_TANKER_SCHEDULES.map((s) => [s.id, s]));
      expect(evaluateScheduleFreshness(byId['sch-djb-w78-am'], CATALOG_REFERENCE_NOW).status).toBe('current');
      expect(evaluateScheduleFreshness(byId['sch-djb-w81-pm'], CATALOG_REFERENCE_NOW).status).toBe('stale');
      expect(evaluateScheduleFreshness(byId['sch-pmc-w14-pm'], CATALOG_REFERENCE_NOW).status).toBe('cancelled');
      expect(evaluateScheduleFreshness(byId['sch-jjm-v02-pm'], CATALOG_REFERENCE_NOW).status).toBe('unverified');

      const futureTimestamp = { ...byId['sch-djb-w78-am'], sourceCheckedAt: '2027-02-01T00:00:00Z' };
      expect(evaluateScheduleFreshness(futureTimestamp, CATALOG_REFERENCE_NOW).status).toBe('unverified');
    });
  });

  describe('schedule changes and conflicts', () => {
    it('tracks time-window, filling-point, and day changes with version bumps and history', () => {
      const result = applyScheduleUpdate(INITIAL_TANKER_SCHEDULES, {
        id: 'sch-djb-w78-am',
        scheduleWindow: '07:00–09:00 IST',
        fillingPoint: 'Karol Bagh Secondary Reservoir',
        days: ['Mon', 'Thu'],
        sourcePublishedAt: '2026-12-30T07:00:00Z',
        sourceUrl: 'https://delhijalboard.delhi.gov.in/water-tanker-booking',
      });

      expect(result.ok).toBe(true);
      expect(result.code).toBe('updated');
      expect(result.updatedRecord.version).toBe(3);
      expect(result.updatedRecord.previousVersionId).toBe('sch-djb-w78-am@v2');
      expect(result.updatedRecord.changeHistory).toHaveLength(3);
      expect(result.changes.map((c) => c.field)).toEqual([
        'scheduleWindow',
        'fillingPoint',
        'days',
      ]);
      // Updating a schedule must never implicitly activate live telemetry
      expect(result.updatedRecord.liveTelemetryFeedVerified).toBe(false);
    });

    it('handles cancellation and subsequent restoration revisions', () => {
      const cancelled = applyScheduleUpdate(INITIAL_TANKER_SCHEDULES, {
        id: 'sch-bwssb-w150-am',
        status: 'cancelled',
        sourcePublishedAt: '2026-12-29T10:00:00Z',
        changeSummary: 'Cancelled due to power shutdown at HSR station.',
      });
      expect(cancelled.ok).toBe(true);
      expect(cancelled.updatedRecord.status).toBe('cancelled');
      expect(cancelled.updatedRecord.version).toBe(2);

      const restored = applyScheduleUpdate(cancelled.schedules, {
        id: 'sch-bwssb-w150-am',
        status: 'scheduled',
        sourcePublishedAt: '2026-12-30T06:00:00Z',
        changeSummary: 'Restored after feeder line repair.',
      });
      expect(restored.ok).toBe(true);
      expect(restored.updatedRecord.status).toBe('scheduled');
      expect(restored.updatedRecord.version).toBe(3);
      expect(restored.updatedRecord.changeHistory).toHaveLength(3);
    });

    it('ignores stale out-of-order updates, unsafe URLs, and unchanged no-ops', () => {
      const stale = applyScheduleUpdate(INITIAL_TANKER_SCHEDULES, {
        id: 'sch-djb-w78-am',
        scheduleWindow: '05:00–06:00 IST',
        sourcePublishedAt: '2026-12-01T00:00:00Z',
      });
      expect(stale.ok).toBe(false);
      expect(stale.code).toBe('stale-update-ignored');

      const unsafe = applyScheduleUpdate(INITIAL_TANKER_SCHEDULES, {
        id: 'sch-djb-w78-am',
        scheduleWindow: '08:00–09:00 IST',
        sourcePublishedAt: '2026-12-30T08:00:00Z',
        sourceUrl: 'javascript:alert(1)',
      });
      expect(unsafe.ok).toBe(false);
      expect(unsafe.code).toBe('unsafe-source-url');

      const noop = applyScheduleUpdate(INITIAL_TANKER_SCHEDULES, {
        id: 'sch-djb-w78-am',
        scheduleWindow: '06:30–08:30 IST',
        sourcePublishedAt: '2026-12-30T08:00:00Z',
      });
      expect(noop.ok).toBe(true);
      expect(noop.code).toBe('unchanged');
      expect(noop.schedules).toBe(INITIAL_TANKER_SCHEDULES);
      expect(diffScheduleChanges(INITIAL_TANKER_SCHEDULES[0], INITIAL_TANKER_SCHEDULES[0])).toEqual([]);
    });

    it('detects overlapping active schedules for the same locality and window', () => {
      const duplicate = {
        ...INITIAL_TANKER_SCHEDULES[0],
        id: 'sch-djb-w78-am-dup',
        days: ['Fri', 'Mon', 'Wed'],
      };
      const conflicts = detectScheduleConflicts([...INITIAL_TANKER_SCHEDULES, duplicate]);
      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].scheduleIds).toEqual(['sch-djb-w78-am', 'sch-djb-w78-am-dup']);
    });
  });

  describe('water-quality authority routing', () => {
    it('routes urban, rural, urgent contamination, and unverified vendor complaints accurately', () => {
      expect(
        routeWaterQualityComplaint({ localityType: 'ward', issueCategory: 'odour_taste', severity: 'standard' }).primary.id,
      ).toBe('municipal-water-lab');

      expect(
        routeWaterQualityComplaint({ localityType: 'ward', issueCategory: 'suspected_contamination', severity: 'standard' }).primary.id,
      ).toBe('municipal-emergency-health');

      expect(
        routeWaterQualityComplaint({ localityType: 'village', issueCategory: 'turbidity_colour', severity: 'standard' }).primary.id,
      ).toBe('rural-phed-jjm');

      expect(
        routeWaterQualityComplaint({ localityType: 'village', issueCategory: 'suspected_contamination', severity: 'urgent' }).primary.id,
      ).toBe('municipal-emergency-health');

      expect(
        routeWaterQualityComplaint({ localityType: 'ward', issueCategory: 'seal_hygiene', waterSource: 'unknown_vendor' }).primary.id,
      ).toBe('tanker-licensing-desk');
    });
  });

  describe('duplicate report prevention and reference tracking', () => {
    it('blocks exact and normalized duplicate missed-delivery reports and returns existing ref', () => {
      const first = submitComplaintReport(
        [],
        {
          kind: 'missed_delivery',
          localityType: 'ward',
          localityCode: 'Ward 78',
          localityName: 'Karol Bagh East',
          scheduleId: 'sch-djb-w78-am',
          scheduleWindow: '06:30–08:30 IST',
          incidentDate: '2026-12-30',
          summary: 'Tanker did not reach the standpost. Contact 9876543210 or <script>x</script>',
        },
        { now: CATALOG_REFERENCE_NOW },
      );

      expect(first.ok).toBe(true);
      expect(first.record.referenceId).toMatch(/^CWT-20261230-[A-Z0-9]{6}$/);
      // PII redacted & HTML stripped
      expect(first.record.summary).not.toContain('9876543210');
      expect(first.record.summary).toContain('[REDACTED_PHONE]');
      expect(first.record.summary).not.toContain('<script>');

      const dup = submitComplaintReport(
        first.reports,
        {
          kind: 'missed_delivery',
          localityType: 'ward',
          localityCode: '  ward-78  ',
          scheduleId: 'SCH-DJB-W78-AM',
          incidentDate: '2026-12-30',
          summary: 'Second copy submitted with different casing and extra spaces.',
        },
        { now: CATALOG_REFERENCE_NOW },
      );

      expect(dup.ok).toBe(false);
      expect(dup.duplicate).toBe(true);
      expect(dup.existingReferenceId).toBe(first.record.referenceId);
      expect(dup.reports).toHaveLength(1);
    });

    it('blocks duplicate water-quality reports for same locality/date/category but allows distinct ones', () => {
      const fp1 = buildComplaintFingerprint({
        kind: 'water_quality',
        localityCode: 'GP-Dholi-01',
        incidentDate: '2026-12-29',
        issueCategory: 'turbidity_colour',
      });
      const fp2 = buildComplaintFingerprint({
        kind: 'water_quality',
        localityCode: 'gp dholi 01',
        incidentDate: '2026-12-29',
        issueCategory: 'TURBIDITY COLOUR',
      });
      expect(fp1).toBe(fp2);

      const first = submitComplaintReport(
        [],
        {
          kind: 'water_quality',
          localityType: 'village',
          localityCode: 'GP-Dholi-01',
          issueCategory: 'turbidity_colour',
          incidentDate: '2026-12-29',
          summary: 'Muddy brown water observed in common tank after delivery.',
        },
        { now: CATALOG_REFERENCE_NOW },
      );
      expect(first.ok).toBe(true);

      const duplicate = submitComplaintReport(
        first.reports,
        {
          kind: 'water_quality',
          localityType: 'village',
          localityCode: 'gp dholi 01',
          issueCategory: 'turbidity_colour',
          incidentDate: '2026-12-29',
          summary: 'Another household reporting the exact same muddy water.',
        },
        { now: CATALOG_REFERENCE_NOW },
      );
      expect(duplicate.duplicate).toBe(true);
      expect(duplicate.existingReferenceId).toBe(first.record.referenceId);

      const differentCategory = submitComplaintReport(
        first.reports,
        {
          kind: 'water_quality',
          localityType: 'village',
          localityCode: 'GP-Dholi-01',
          issueCategory: 'odour_taste',
          incidentDate: '2026-12-29',
          summary: 'Strong chemical odour noticed at the same village standpost.',
        },
        { now: CATALOG_REFERENCE_NOW },
      );
      expect(differentCategory.ok).toBe(true);
      expect(differentCategory.reports).toHaveLength(2);

      const differentDate = submitComplaintReport(
        differentCategory.reports,
        {
          kind: 'water_quality',
          localityType: 'village',
          localityCode: 'GP-Dholi-01',
          issueCategory: 'turbidity_colour',
          incidentDate: '2026-12-30',
          summary: 'Turbid water observed again on the following day.',
        },
        { now: CATALOG_REFERENCE_NOW },
      );
      expect(differentDate.ok).toBe(true);
      expect(differentDate.reports).toHaveLength(3);
    });

    it('supports reference lookup, lifecycle transitions, and re-reporting after local resolution', () => {
      const created = submitComplaintReport(
        [],
        {
          kind: 'missed_delivery',
          localityType: 'ward',
          localityCode: 'Ward 78',
          scheduleId: 'sch-djb-w78-am',
          incidentDate: '2026-12-28',
          summary: 'Morning tanker skipped the scheduled distribution point.',
        },
        { now: CATALOG_REFERENCE_NOW },
      );
      const refId = created.record.referenceId;
      expect(lookupComplaintByReference(created.reports, refId.toLowerCase())?.referenceId).toBe(refId);

      const invalidJump = transitionComplaintStatus(created.reports, refId, 'reopened', 'Invalid jump', CATALOG_REFERENCE_NOW);
      expect(invalidJump.ok).toBe(false);

      const filed = transitionComplaintStatus(
        created.reports,
        refId,
        'submitted_externally',
        'Filed on DJB portal.',
        CATALOG_REFERENCE_NOW,
      );
      expect(filed.ok).toBe(true);
      expect(filed.record.history).toHaveLength(2);

      const resolved = transitionComplaintStatus(
        filed.reports,
        refId,
        'resolved_locally',
        'Replacement tanker arrived.',
        CATALOG_REFERENCE_NOW,
      );
      expect(resolved.ok).toBe(true);

      // After local resolution, a new report for the same slot/date is permitted
      const reopenedReport = submitComplaintReport(
        resolved.reports,
        {
          kind: 'missed_delivery',
          localityType: 'ward',
          localityCode: 'Ward 78',
          scheduleId: 'sch-djb-w78-am',
          incidentDate: '2026-12-28',
          summary: 'Issue recurred with evening cancellation note.',
        },
        { now: CATALOG_REFERENCE_NOW },
      );
      expect(reopenedReport.ok).toBe(true);
    });
  });
});
