import { describe, expect, it } from 'vitest';
import {
  HOSTEL_RECORDS,
  RULE_REVISION_TIMELINE,
  SOURCES,
  CHECKLIST_TEMPLATES,
} from './data.js';
import {
  buildSourceMap,
  computeChecklistProgress,
  computeDataHealthSummary,
  daysBetweenIso,
  detectSensitiveResidentData,
  enrichHostelRecord,
  evaluateApplicationWindow,
  evaluateContactHealth,
  evaluateSourceHealth,
  filterHostelRecords,
  filterTimelineEvents,
  getFilterOptions,
  getUiStrings,
  parseIsoDate,
  redactSensitiveResidentData,
  validatePublicHostelDataset,
} from './engine.js';

describe('governmentHostelOccupancyExplorer engine', () => {
  describe('date parsing and boundary logic', () => {
    it('parses valid ISO dates and rejects impossible calendar dates', () => {
      expect(parseIsoDate('2026-12-26')).not.toBeNull();
      expect(parseIsoDate('2026-02-31')).toBeNull();
      expect(parseIsoDate('2026-13-01')).toBeNull();
      expect(parseIsoDate('26-12-2026')).toBeNull();
      expect(parseIsoDate('')).toBeNull();
      expect(parseIsoDate(null)).toBeNull();
    });

    it('calculates exact whole days between dates including stale threshold boundary', () => {
      expect(daysBetweenIso('2026-09-27', '2026-12-26')).toBe(90);
      expect(daysBetweenIso('2026-09-26', '2026-12-26')).toBe(91);
      expect(daysBetweenIso('bad-date', '2026-12-26')).toBeNull();
    });

    it('evaluates application windows across inclusive open/close boundaries and invalid dates', () => {
      const win = { opensOn: '2026-06-01', closesOn: '2026-06-30', applicationLinkHealth: 'reachable' };
      expect(evaluateApplicationWindow(win, '2026-05-31').state).toBe('upcoming');
      expect(evaluateApplicationWindow(win, '2026-06-01').state).toBe('open');
      expect(evaluateApplicationWindow(win, '2026-06-30').state).toBe('open');
      expect(evaluateApplicationWindow(win, '2026-07-01').state).toBe('closed');

      const inverted = { opensOn: '2026-08-01', closesOn: '2026-07-01', applicationLinkHealth: 'reachable' };
      expect(evaluateApplicationWindow(inverted, '2026-07-15').state).toBe('invalid_dates');

      expect(evaluateApplicationWindow({ applicationLinkHealth: 'broken' }).state).toBe('broken_link');
      expect(evaluateApplicationWindow({ applicationLinkHealth: 'stale' }).state).toBe('stale_notice');
      expect(evaluateApplicationWindow(null).state).toBe('not_disclosed');
    });
  });

  describe('source health and contact auditing', () => {
    it('flags verified, stale (>90d), broken, superseded, and unavailable sources accurately', () => {
      const boundaryFresh = {
        id: 's1',
        url: 'https://socialjustice.gov.in/',
        lastVerifiedDate: '2026-09-27', // exactly 90 days before 2026-12-26
        status: 'verified',
        linkHealth: 'reachable',
      };
      expect(evaluateSourceHealth(boundaryFresh, { referenceDate: '2026-12-26' }).status).toBe('verified');

      const boundaryStale = { ...boundaryFresh, lastVerifiedDate: '2026-09-26' }; // 91 days
      expect(evaluateSourceHealth(boundaryStale, { referenceDate: '2026-12-26' }).status).toBe('stale');

      const broken = { ...boundaryFresh, url: 'javascript:alert(1)' };
      expect(evaluateSourceHealth(broken, { referenceDate: '2026-12-26' }).status).toBe('broken');

      const superseded = { ...boundaryFresh, status: 'superseded', supersededBy: 'src-mosje-main' };
      expect(evaluateSourceHealth(superseded, { referenceDate: '2026-12-26' }).status).toBe('superseded');

      const missing = { ...boundaryFresh, url: '', linkHealth: 'missing', status: 'unavailable' };
      expect(evaluateSourceHealth(missing, { referenceDate: '2026-12-26' }).status).toBe('unavailable');
      expect(evaluateSourceHealth(null).isUnavailable).toBe(true);
    });

    it('flags outdated warden contacts and legacy broken links without inventing contact details', () => {
      expect(
        evaluateContactHealth(
          { contactStatus: 'outdated', publicDirectoryUrl: 'https://swd.karnataka.gov.in/', lastVerifiedDate: '2026-08-12' },
          { referenceDate: '2026-12-26' }
        ).isFlagged
      ).toBe(true);

      expect(
        evaluateContactHealth(
          { contactStatus: 'broken_link_flagged', publicDirectoryUrl: 'https://minorityaffairs.gov.in/', lastVerifiedDate: '2026-12-18' },
          { referenceDate: '2026-12-26' }
        ).status
      ).toBe('broken_link_flagged');

      expect(
        evaluateContactHealth(
          { contactStatus: 'directory_only', publicDirectoryUrl: 'https://wcd.gov.in/', lastVerifiedDate: '2026-12-26' },
          { referenceDate: '2026-12-26' }
        ).isFlagged
      ).toBe(false);
    });
  });

  describe('filtering, sorting, and jurisdiction-specific behavior', () => {
    const sourceMap = buildSourceMap(SOURCES);
    const enriched = HOSTEL_RECORDS.map((r) => enrichHostelRecord(r, sourceMap, '2026-12-26'));

    it('indexes multiple hostel categories including students and working women', () => {
      const options = getFilterOptions(enriched);
      expect(options.categories).toContain('Working Women & Trainees');
      expect(options.categories).toContain('SC Students');
      expect(options.categories).toContain('ST Students');
      expect(options.jurisdictions).toContain('Maharashtra');
      expect(options.jurisdictions).toContain('Karnataka');
      expect(options.jurisdictions).toContain('Tamil Nadu');
    });

    it('filters by jurisdiction, department, category, data status, and search query', () => {
      const mh = filterHostelRecords(enriched, { jurisdiction: 'Maharashtra' });
      expect(mh).toHaveLength(1);
      expect(mh[0].id).toBe('hostel-mh-bc-student');

      const workers = filterHostelRecords(enriched, { query: 'Sakhi Niwas' });
      expect(workers).toHaveLength(1);
      expect(workers[0].beneficiaryCategory).toBe('Working Women & Trainees');

      const conflicts = filterHostelRecords(enriched, { dataStatus: 'conflict' });
      expect(conflicts.some((r) => r.id === 'hostel-central-pmajay-sc')).toBe(true);

      const stale = filterHostelRecords(enriched, { dataStatus: 'stale' });
      expect(stale.some((r) => r.id === 'hostel-ka-sc-bcwd')).toBe(true);

      const none = filterHostelRecords(enriched, { query: 'nonexistent-hostel-xyz' });
      expect(none).toHaveLength(0);
    });

    it('sorts timeline events newest-first and filters amended records', () => {
      const all = filterTimelineEvents(RULE_REVISION_TIMELINE);
      expect(all[0].date >= all[all.length - 1].date).toBe(true);

      const amended = filterTimelineEvents(RULE_REVISION_TIMELINE, { changeType: 'amended_record' });
      expect(amended.some((e) => e.id === 'rev-2021-pmajay')).toBe(true);

      const tn = filterTimelineEvents(RULE_REVISION_TIMELINE, { jurisdiction: 'Tamil Nadu' });
      expect(tn).toHaveLength(1);
      expect(tn[0].id).toBe('rev-2025-nallosai');
    });

    it('computes accurate data health summary counts', () => {
      const summary = computeDataHealthSummary(SOURCES, enriched, '2026-12-26');
      expect(summary.totalHostelCategories).toBe(HOSTEL_RECORDS.length);
      expect(summary.staleSources).toBeGreaterThanOrEqual(2);
      expect(summary.supersededSources).toBeGreaterThanOrEqual(1);
      expect(summary.unavailableSources).toBeGreaterThanOrEqual(1);
      expect(summary.flaggedContacts).toBeGreaterThanOrEqual(2);
    });
  });

  describe('privacy protection and dataset integrity', () => {
    it('detects and redacts room numbers, phone numbers, emails, IDs, and personal schedules', () => {
      const leaky =
        'Resident named Ravi Kumar in Room 204 returns at 10:30pm. Call 9876543210 or mail test@example.org ID 1234 5678 9012';
      const check = detectSensitiveResidentData(leaky);
      expect(check.hasSensitiveData).toBe(true);
      const keys = check.findings.map((f) => f.key);
      expect(keys).toContain('room_number');
      expect(keys).toContain('phone');
      expect(keys).toContain('email');
      expect(keys).toContain('aadhaar_like');
      expect(keys).toContain('personal_schedule');
      expect(keys).toContain('named_resident');

      const redacted = redactSensitiveResidentData(leaky);
      expect(redacted).not.toContain('9876543210');
      expect(redacted).not.toContain('test@example.org');
      expect(redacted).not.toContain('Room 204');
      expect(redacted).not.toContain('1234 5678 9012');
    });

    it('validates the entire published dataset contains zero forbidden private fields or leaks', () => {
      const res = validatePublicHostelDataset(HOSTEL_RECORDS, SOURCES);
      expect(res.valid, res.errors.join('\n')).toBe(true);
      expect(res.errors).toEqual([]);
    });

    it('catches forbidden fields when injected into a malformed record', () => {
      const bad = [{ ...HOSTEL_RECORDS[0], residentNames: ['Example Person'], roomNumber: '101' }];
      const res = validatePublicHostelDataset(bad, SOURCES);
      expect(res.valid).toBe(false);
      expect(res.errors.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('checklist progress and localization fallback', () => {
    it('computes checklist completion percentages accurately', () => {
      expect(computeChecklistProgress([], {})).toEqual({ completed: 0, total: 0, percent: 0 });
      const items = CHECKLIST_TEMPLATES.admission;
      expect(computeChecklistProgress(items, { [items[0].id]: true, [items[1].id]: true })).toEqual({
        completed: 2,
        total: items.length,
        percent: Math.round((2 / items.length) * 100),
      });
    });

    it('returns localized UI strings and falls back safely to English', () => {
      expect(getUiStrings('hi').tabs.directory).toContain('छात्रावास');
      expect(getUiStrings('bn').tabs.directory).toContain('হোস্টেল');
      expect(getUiStrings('ta').tabs.directory).toContain('விடுதி');
      expect(getUiStrings('zz').tabs.directory).toBe(getUiStrings('en').tabs.directory);
    });
  });
});
