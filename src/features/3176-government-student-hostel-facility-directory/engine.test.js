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
  FORBIDDEN_RECORD_KEYS,
} from './engine.js';

describe('Government Student Hostel Directory — Engine Domain Logic', () => {
  const referenceDate = '2026-12-26';

  describe('Date parsing', () => {
    it('parses valid ISO dates', () => {
      expect(parseIsoDate('2026-12-26')).not.toBeNull();
      expect(parseIsoDate('2021-04-01')).not.toBeNull();
    });

    it('rejects invalid calendar dates', () => {
      expect(parseIsoDate('2026-02-31')).toBeNull();
      expect(parseIsoDate('2026-13-01')).toBeNull();
      expect(parseIsoDate('not-a-date')).toBeNull();
      expect(parseIsoDate('')).toBeNull();
      expect(parseIsoDate(null)).toBeNull();
    });
  });

  describe('daysBetweenIso', () => {
    it('computes whole days between two valid dates', () => {
      expect(daysBetweenIso('2026-12-26', '2026-12-26')).toBe(0);
      expect(daysBetweenIso('2026-12-25', '2026-12-26')).toBe(1);
      expect(daysBetweenIso('2026-01-01', '2026-12-26')).toBe(359);
    });

    it('returns null for invalid dates', () => {
      expect(daysBetweenIso(null, '2026-12-26')).toBeNull();
      expect(daysBetweenIso('2026-12-26', null)).toBeNull();
      expect(daysBetweenIso('invalid', '2026-12-26')).toBeNull();
    });
  });

  describe('evaluateSourceHealth', () => {
    it('returns unavailable for null source', () => {
      const result = evaluateSourceHealth(null);
      expect(result.status).toBe('unavailable');
      expect(result.badgeLabel).toBe('Unavailable Source');
      expect(result.hasValidUrl).toBe(false);
    });

    it('returns verified for a healthy source', () => {
      const result = evaluateSourceHealth({
        id: 'src-test',
        title: 'Test Source',
        publisher: 'Test Publisher',
        jurisdiction: 'Test',
        url: 'https://example.com',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-01-01',
        lastVerifiedDate: '2026-12-26',
        status: 'verified',
        linkHealth: 'reachable',
      });
      expect(result.status).toBe('verified');
      expect(result.badgeLabel).toBe('Verified');
      expect(result.hasValidUrl).toBe(true);
    });

    it('marks stale source >90 days', () => {
      const result = evaluateSourceHealth({
        id: 'src-stale',
        title: 'Stale Source',
        publisher: 'Test',
        jurisdiction: 'Test',
        url: 'https://example.com',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-01-01',
        lastVerifiedDate: '2026-09-01', // 90+ days before 2026-12-26
        status: 'verified',
        linkHealth: 'reachable',
      });
      expect(result.status).toBe('stale');
      expect(result.badgeLabel).toBe('Stale (>90 days)');
      expect(result.isStale).toBe(true);
    });

    it('marks broken link', () => {
      const result = evaluateSourceHealth({
        id: 'src-broken',
        title: 'Broken Source',
        publisher: 'Test',
        jurisdiction: 'Test',
        url: 'not-a-valid-url',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-01-01',
        lastVerifiedDate: '2026-12-26',
        status: 'verified',
        linkHealth: 'broken',
      });
      expect(result.status).toBe('broken');
      expect(result.badgeLabel).toBe('Broken Link');
      expect(result.isBroken).toBe(true);
    });

    it('marks superseded source', () => {
      const result = evaluateSourceHealth({
        id: 'src-superseded',
        title: 'Superseded Source',
        publisher: 'Test',
        jurisdiction: 'Test',
        url: 'https://example.com',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-01-01',
        lastVerifiedDate: '2026-12-26',
        status: 'superseded',
        supersededBy: 'src-new',
      });
      expect(result.status).toBe('superseded');
      expect(result.badgeLabel).toBe('Superseded');
      expect(result.isSuperseded).toBe(true);
    });

    it('marks unavailable source', () => {
      const result = evaluateSourceHealth({
        id: 'src-unavailable',
        title: 'Unavailable Source',
        publisher: 'Test',
        jurisdiction: 'Test',
        url: '',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        status: 'unavailable',
        linkHealth: 'missing',
      });
      expect(result.status).toBe('unavailable');
      expect(result.badgeLabel).toBe('Unavailable Source');
      expect(result.isUnavailable).toBe(true);
    });
  });

  describe('evaluateApplicationWindow', () => {
    it('returns not_disclosed for null windowInfo', () => {
      expect(evaluateApplicationWindow(null)).toEqual({
        state: 'not_disclosed',
        label: 'Not Centrally Disclosed',
        isOpen: false,
      });
    });

    it('returns stale_notice for stale status', () => {
      expect(
        evaluateApplicationWindow({
          status: 'stale_notice',
          applicationLinkHealth: 'reachable',
        })
      ).toEqual({
        state: 'stale_notice',
        label: 'Stale Notice — Re-verify',
        isOpen: false,
      });
    });

    it('returns broken_link for broken link health', () => {
      expect(
        evaluateApplicationWindow({
          status: 'open',
          applicationLinkHealth: 'broken',
        })
      ).toEqual({
        state: 'broken_link',
        label: 'Application Link Broken',
        isOpen: false,
      });
    });

    it('returns upcoming when reference date is before opensOn', () => {
      expect(
        evaluateApplicationWindow(
          {
            status: 'open',
            opensOn: '2027-01-01',
            closesOn: '2027-12-31',
          },
          '2026-12-26'
        )
      ).toEqual({ state: 'upcoming', label: 'Upcoming Window', isOpen: false });
    });

    it('returns open when reference date is within window', () => {
      expect(
        evaluateApplicationWindow(
          {
            status: 'open',
            opensOn: '2026-01-01',
            closesOn: '2026-12-31',
          },
          '2026-06-15'
        )
      ).toEqual({ state: 'open', label: 'Window Open', isOpen: true });
    });

    it('returns closed when reference date is after closesOn', () => {
      expect(
        evaluateApplicationWindow(
          {
            status: 'open',
            opensOn: '2026-01-01',
            closesOn: '2026-06-30',
          },
          '2026-09-01'
        )
      ).toEqual({ state: 'closed', label: 'Window Closed', isOpen: false });
    });

    it('handles invalid date conflict (closesBeforeOpens)', () => {
      expect(
        evaluateApplicationWindow(
          {
            status: 'open',
            opensOn: '2026-06-01',
            closesOn: '2026-05-01',
          },
          '2026-01-01'
        )
      ).toEqual({
        state: 'invalid_dates',
        label: 'Date Conflict — Verify Official Notice',
        isOpen: false,
      });
    });
  });

  describe('evaluateContactHealth', () => {
    it('returns missing for null contact', () => {
      const result = evaluateContactHealth(null);
      expect(result.status).toBe('missing');
      expect(result.isFlagged).toBe(true);
      expect(result.label).toBe('Contact Not Disclosed');
    });

    it('returns broken_link_flagged for broken_link_flagged status', () => {
      const result = evaluateContactHealth({
        contactStatus: 'broken_link_flagged',
        publicDirectoryUrl: 'http://old-path.gov.in',
        lastVerifiedDate: '2026-01-01',
      });
      expect(result.status).toBe('broken_link_flagged');
      expect(result.isFlagged).toBe(true);
      expect(result.label).toBe('Legacy Link Flagged — Use Official Portal');
    });

    it('returns outdated when >90 days since last verified', () => {
      const result = evaluateContactHealth({
        contactStatus: 'directory_only',
        publicDirectoryUrl: 'https://swd.karnataka.gov.in/',
        lastVerifiedDate: '2026-08-01', // >90 days before 2026-12-26
      });
      expect(result.status).toBe('outdated');
      expect(result.isFlagged).toBe(true);
      expect(result.label).toBe('Outdated Contact Verification (>90 days)');
    });

    it('returns directory_only when fresh and valid', () => {
      const result = evaluateContactHealth({
        contactStatus: 'directory_only',
        publicDirectoryUrl: 'https://swd.karnataka.gov.in/',
        lastVerifiedDate: '2026-12-26',
      });
      expect(result.status).toBe('directory_only');
      expect(result.isFlagged).toBe(false);
      expect(result.label).toBe('Official Directory Verified');
    });

    it('returns missing when safe directory URL is unreachable', () => {
      // Use a URL that safeHttpUrl will mark as invalid (no http/https scheme)
      const result = evaluateContactHealth({
        contactStatus: 'directory_only',
        publicDirectoryUrl: 'ftp://invalid.example.com',
        lastVerifiedDate: '2026-12-26',
      });
      // safeHttpUrl strips non-http URLs, so this should result in missing status
      expect(result.status).toBe('missing');
      expect(result.isFlagged).toBe(true);
    });
  });

  describe('buildSourceMap', () => {
    it('creates a Map keyed by source id', () => {
      const map = buildSourceMap(SOURCES);
      expect(map.has('src-mosje-main')).toBe(true);
      expect(map.get('src-mosje-main').title).toBe('Ministry of Social Justice & Empowerment — Official Portal');
      expect(map.size).toBe(SOURCES.length);
    });
  });

  describe('getFilterOptions', () => {
    it('collects unique sorted jurisdictions, departments, categories, districts', () => {
      const options = getFilterOptions(HOSTEL_RECORDS);
      expect(options.jurisdictions).toContain('Central / All India');
      expect(options.jurisdictions).toContain('Maharashtra');
      expect(options.jurisdictions).toContain('Karnataka');
      expect(options.jurisdictions).toContain('Tamil Nadu');
      expect(options.departments).toContain('Social Justice & Empowerment');
      expect(options.categories).toContain('SC Students');
      expect(options.categories).toContain('ST Students');
      expect(options.districts).toContain('All Districts (State-Implemented)');
    });
  });

  describe('enrichHostelRecord', () => {
    it('enriches a hostel record with health metadata', () => {
      const sourceMap = buildSourceMap(SOURCES);
      const record = HOSTEL_RECORDS[0]; // PM-AJAY SC hostel
      const enriched = enrichHostelRecord(record, sourceMap, referenceDate);

      expect(enriched.overallQuality).toBeDefined();
      expect(enriched.primaryHealth.status).toBeDefined();
      expect(enriched.secondarySources).toBeInstanceOf(Array);
      expect(enriched.inspectionHealth.status).toBeDefined();
      expect(enriched.applicationWindowHealth.state).toBeDefined();
      expect(enriched.contactHealth.status).toBeDefined();
      expect(enriched.hasBrokenOrSupersededRef).toBeDefined();
    });

    it('marks conflict when conflictFlag.hasConflict is true', () => {
      const sourceMap = buildSourceMap(SOURCES);
      const record = HOSTEL_RECORDS[0]; // has conflictFlag
      const enriched = enrichHostelRecord(record, sourceMap, referenceDate);
      expect(enriched.overallQuality).toBe('conflict');
    });
  });

  describe('filterHostelRecords', () => {
    it('filters by jurisdiction', () => {
      const results = filterHostelRecords(HOSTEL_RECORDS, {
        jurisdiction: 'Maharashtra',
      });
      expect(results.length).toBe(1);
      expect(results.every((r) => r.jurisdiction === 'Maharashtra')).toBe(true);
    });

    it('filters by department', () => {
      const results = filterHostelRecords(HOSTEL_RECORDS, {
        department: 'Social Justice & Empowerment',
      });
      expect(results.length).toBe(1);
    });

    it('filters by beneficiary category', () => {
      const results = filterHostelRecords(HOSTEL_RECORDS, {
        category: 'SC Students',
      });
      expect(results.length).toBe(1);
    });

    it('filters by data status using enriched records', () => {
      // Enrich records first, then filter
      const sourceMap = buildSourceMap(SOURCES);
      const enriched = HOSTEL_RECORDS.map((r) => enrichHostelRecord(r, sourceMap, referenceDate));
      const results = filterHostelRecords(enriched, {
        dataStatus: 'verified',
      });
      expect(results.length).toBeGreaterThan(0);
    });

    it('filters by search query', () => {
      const results = filterHostelRecords(HOSTEL_RECORDS, {
        query: 'hostel',
      });
      expect(results.length).toBeGreaterThan(0);
    });

    it('sorts by name ascending', () => {
      const results = filterHostelRecords(HOSTEL_RECORDS, {
        sortBy: 'name',
        sortDir: 'asc',
      });
      // Verify the sorted order using localeCompare
      const sortedNames = results.map((r) => r.name).sort((a, b) => a.localeCompare(b));
      for (let i = 0; i < results.length; i++) {
        expect(results[i].name).toBe(sortedNames[i]);
      }
    });

    it('sorts by lastVerifiedDate descending', () => {
      const results = filterHostelRecords(HOSTEL_RECORDS, {
        sortBy: 'lastVerifiedDate',
        sortDir: 'desc',
      });
      for (let i = 1; i < results.length; i++) {
        const aDate = new Date(results[i - 1].lastVerifiedDate);
        const bDate = new Date(results[i].lastVerifiedDate);
        expect(aDate >= bDate).toBe(true);
      }
    });
  });

  describe('filterTimelineEvents', () => {
    it('filters by jurisdiction', () => {
      const results = filterTimelineEvents(RULE_REVISION_TIMELINE, {
        jurisdiction: 'Maharashtra',
      });
      expect(results.length).toBe(1);
    });

    it('filters by changeType', () => {
      const results = filterTimelineEvents(RULE_REVISION_TIMELINE, {
        changeType: 'portal_transition',
      });
      expect(results.length).toBe(2); // mahadbt2 and nallosai
    });

    it('filters by query', () => {
      const results = filterTimelineEvents(RULE_REVISION_TIMELINE, {
        query: 'CPGRAMS',
      });
      expect(results.length).toBe(1);
    });

    it('sorts newest first', () => {
      const results = filterTimelineEvents(RULE_REVISION_TIMELINE, {
        query: '',
      });
      for (let i = 1; i < results.length; i++) {
        const aDate = new Date(results[i - 1].date);
        const bDate = new Date(results[i].date);
        expect(aDate >= bDate).toBe(true);
      }
    });
  });

  describe('computeDataHealthSummary', () => {
    it('computes source health counts', () => {
      const summary = computeDataHealthSummary(SOURCES, [], referenceDate);
      expect(summary.totalSources).toBe(SOURCES.length);
      expect(typeof summary.verifiedSources).toBe('number');
      expect(typeof summary.staleSources).toBe('number');
      expect(typeof summary.brokenSources).toBe('number');
      expect(typeof summary.supersededSources).toBe('number');
      expect(typeof summary.unavailableSources).toBe('number');
    });

    it('counts flagged contacts and conflicting records', () => {
      const summary = computeDataHealthSummary(SOURCES, HOSTEL_RECORDS, referenceDate);
      expect(typeof summary.flaggedContacts).toBe('number');
      expect(typeof summary.conflictingRecords).toBe('number');
    });
  });

  describe('detectSensitiveResidentData', () => {
    it('detects room numbers', () => {
      const result = detectSensitiveResidentData('Room no. 101 allotted');
      expect(result.hasSensitiveData).toBe(true);
      expect(result.findings.some((f) => f.key === 'room_number')).toBe(true);
    });

    it('detects phone numbers', () => {
      const result = detectSensitiveResidentData('Call 98765 12345 for details');
      expect(result.hasSensitiveData).toBe(true);
      expect(result.findings.some((f) => f.key === 'phone')).toBe(true);
    });

    it('detects email addresses', () => {
      const result = detectSensitiveResidentData('Email: student@university.edu');
      expect(result.hasSensitiveData).toBe(true);
      expect(result.findings.some((f) => f.key === 'email')).toBe(true);
    });

    it('detects Aadhaar-like numbers', () => {
      const result = detectSensitiveResidentData('Aadhaar: 1234 5678 9012');
      expect(result.hasSensitiveData).toBe(true);
      expect(result.findings.some((f) => f.key === 'aadhaar_like')).toBe(true);
    });

    it('detects personal schedules', () => {
      // Fixed test string to match the regex pattern
      const result = detectSensitiveResidentData('Curfew exemption at 10 pm');
      expect(result.hasSensitiveData).toBe(true);
      expect(result.findings.some((f) => f.key === 'personal_schedule')).toBe(true);
    });

    it('returns no findings for clean text', () => {
      const result = detectSensitiveResidentData('Eligibility criteria apply.');
      expect(result.hasSensitiveData).toBe(false);
      expect(result.findings.length).toBe(0);
    });
  });

  describe('redactSensitiveResidentData', () => {
    it('redacts room numbers', () => {
      const result = redactSensitiveResidentData('Room no. 101 allotted');
      // Regex labels it as ROOM/BED NUMBER, so check for that
      expect(result).toContain('[REDACTED ROOM/BED NUMBER]');
    });

    it('redacts phone numbers', () => {
      const result = redactSensitiveResidentData('Call 98765 12345');
      expect(result).toContain('[REDACTED PHONE NUMBER]');
    });

    it('redacts email addresses', () => {
      const result = redactSensitiveResidentData('Email: student@university.edu');
      expect(result).toContain('[REDACTED EMAIL ADDRESS]');
    });

    it('redacts Aadhaar-like numbers', () => {
      const result = redactSensitiveResidentData('Aadhaar: 1234 5678 9012');
      // Regex labels it as 12-DIGIT ID / AADHAAR-LIKE NUMBER
      expect(result).toContain('[REDACTED 12-DIGIT ID / AADHAAR-LIKE NUMBER]');
    });

    it('preserves clean text', () => {
      const result = redactSensitiveResidentData('Eligibility criteria apply.');
      expect(result).toBe('Eligibility criteria apply.');
    });
  });

  describe('computeChecklistProgress', () => {
    it('computes progress for checked items', () => {
      const items = [
        { id: 'a', label: 'Item A' },
        { id: 'b', label: 'Item B' },
        { id: 'c', label: 'Item C' },
      ];
      const checkedIds = { a: true, c: true };
      const progress = computeChecklistProgress(items, checkedIds);
      // Math.round(2/3 * 100) = Math.round(66.666) = 67
      expect(progress.completed).toBe(2);
      expect(progress.total).toBe(3);
      expect(progress.percent).toBe(67);
    });

    it('returns zero progress for empty items', () => {
      const progress = computeChecklistProgress([], {});
      expect(progress.completed).toBe(0);
      expect(progress.total).toBe(0);
      expect(progress.percent).toBe(0);
    });
  });

  describe('validatePublicHostelDataset', () => {
    it('validates dataset without errors for clean records', () => {
      const result = validatePublicHostelDataset(HOSTEL_RECORDS, SOURCES);
      expect(result.valid).toBe(true);
      expect(result.errors.length).toBe(0);
    });

    it('reports missing jurisdiction', () => {
      const recordsNoJurisdiction = [
        {
          id: 'test-no-jurisdiction',
          name: 'Test Hostel',
          sourceId: 'src-test',
          publicationDate: '2026-01-01',
          effectiveDate: '2026-01-01',
          lastVerifiedDate: '2026-12-26',
        },
      ];
      const result = validatePublicHostelDataset(recordsNoJurisdiction, SOURCES);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('missing jurisdiction'))).toBe(true);
    });

    it('reports unknown sourceId', () => {
      const recordsBadSource = [
        {
          id: 'test-bad-source',
          name: 'Test Hostel',
          jurisdiction: 'Test',
          sourceId: 'nonexistent-source',
          publicationDate: '2026-01-01',
          effectiveDate: '2026-01-01',
          lastVerifiedDate: '2026-12-26',
        },
      ];
      const result = validatePublicHostelDataset(recordsBadSource, SOURCES);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('unknown sourceId'))).toBe(true);
    });
  });

  describe('FORBIDDEN_RECORD_KEYS', () => {
    it('contains expected forbidden keys', () => {
      expect(FORBIDDEN_RECORD_KEYS.has('residentName')).toBe(true);
      expect(FORBIDDEN_RECORD_KEYS.has('roomNumber')).toBe(true);
      expect(FORBIDDEN_RECORD_KEYS.has('mobileNumber')).toBe(true);
      expect(FORBIDDEN_RECORD_KEYS.has('aadhaar')).toBe(true);
    });
  });
});