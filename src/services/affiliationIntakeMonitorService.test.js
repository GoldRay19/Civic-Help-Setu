import { describe, expect, it } from 'vitest';
import {
  AFFILIATION_SOURCE_REVIEW_DAYS,
  AUTHORITATIVE_AFFILIATION_SOURCES,
  MONITORED_INSTITUTIONS,
} from '../data/affiliationIntakeMonitorData.js';
import {
  assessInstitutionLinkHealth,
  assessSourceFreshness,
  buildCorrectionRequestSummary,
  detectEditorialFlags,
  filterInstitutions,
  getCourseChanges,
  getJurisdictionCoverage,
  getVersionHistoryDiff,
  isMidSessionOrder,
  isValidHttpsUrl,
  isValidIsoDate,
  mergeInstitutionRecords,
  parseAffiliationOrderFeed,
  summarizeMonitorHealth,
  validateAffiliationSource,
  validateCorrectionRequest,
  validateInstitutionRecord,
} from './affiliationIntakeMonitorService.js';

const AS_OF = new Date('2026-12-26T12:00:00.000Z');

describe('affiliationIntakeMonitorService (#6234)', () => {
  it('validates all shipped authoritative sources and illustrative institution records', () => {
    expect(AUTHORITATIVE_AFFILIATION_SOURCES.flatMap(validateAffiliationSource)).toEqual([]);
    expect(
      MONITORED_INSTITUTIONS.flatMap((record) =>
        validateInstitutionRecord(record, AUTHORITATIVE_AFFILIATION_SOURCES)
      )
    ).toEqual([]);
  });

  it('rejects malformed sources, non-HTTPS URLs, inverted periods, and PII in public records', () => {
    expect(
      validateAffiliationSource({
        id: 'Bad ID',
        canonicalUrl: 'http://example.org',
        lastVerifiedAt: '2026-02-30',
        version: 0,
      })
    ).toEqual(
      expect.arrayContaining([
        'Source ID must be a stable lowercase slug.',
        'Canonical URL must use HTTPS.',
        'A valid last-verified date (YYYY-MM-DD) is required.',
        'Source version must be a positive integer.',
      ])
    );

    const base = MONITORED_INSTITUTIONS[0];
    expect(
      validateInstitutionRecord({
        ...base,
        name: 'College contact 9876543210',
        affiliationPeriodStart: '2027-07-01',
        affiliationPeriodEnd: '2026-06-30',
        institutionWebsite: 'javascript:alert(1)',
      })
    ).toEqual(
      expect.arrayContaining([
        'Affiliation end date cannot precede start date.',
        'Institution website URL must use HTTPS.',
        'Public institution records must not contain personal identifiers or contact details.',
      ])
    );
  });

  it('validates calendar date boundaries and HTTPS URL rules strictly', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('26-12-2026')).toBe(false);
    expect(isValidHttpsUrl('https://www.ugc.gov.in/')).toBe(true);
    expect(isValidHttpsUrl('http://www.ugc.gov.in/')).toBe(false);
    expect(isValidHttpsUrl('not-a-url')).toBe(false);
  });

  it('handles freshness thresholds at exact 180-day boundary, missing, and future dates', () => {
    const exactBoundary = new Date(Date.UTC(2026, 11, 26 - AFFILIATION_SOURCE_REVIEW_DAYS))
      .toISOString()
      .slice(0, 10);
    const oneDayPast = new Date(Date.UTC(2026, 11, 26 - AFFILIATION_SOURCE_REVIEW_DAYS - 1))
      .toISOString()
      .slice(0, 10);

    expect(assessSourceFreshness({ lastVerifiedAt: exactBoundary }, AS_OF)).toMatchObject({
      state: 'current',
      ageDays: 180,
      needsReview: false,
    });
    expect(assessSourceFreshness({ lastVerifiedAt: oneDayPast }, AS_OF)).toMatchObject({
      state: 'stale',
      ageDays: 181,
      needsReview: true,
    });
    expect(assessSourceFreshness({ lastVerifiedAt: null }, AS_OF)).toMatchObject({
      state: 'unknown',
      ageDays: null,
      needsReview: true,
    });
    expect(assessSourceFreshness({ lastVerifiedAt: '2027-01-05' }, AS_OF)).toMatchObject({
      state: 'future-dated',
      needsReview: true,
    });
  });

  it('parses feeds, rejects invalid JSON or malformed items, and merges amended versions', () => {
    const badJson = parseAffiliationOrderFeed('{not-json');
    expect(badJson.ok).toBe(false);
    expect(badJson.error).toMatch(/valid JSON/i);

    const wrongShape = parseAffiliationOrderFeed({ foo: 'bar' });
    expect(wrongShape.ok).toBe(false);

    const original = MONITORED_INSTITUTIONS[0];
    const amended = {
      ...original,
      version: original.version + 1,
      lastVerifiedAt: '2026-12-26',
      activeOrder: {
        ...original.activeOrder,
        orderRef: 'SAMPLE-AFF-2026-999',
        title: 'Amended Final Order',
      },
    };
    const malformed = { id: 'bad row', name: '' };

    const parsed = parseAffiliationOrderFeed(
      JSON.stringify({ institutions: [amended, malformed] }),
      { existing: [original] }
    );
    expect(parsed.ok).toBe(true);
    expect(parsed.acceptedCount).toBe(1);
    expect(parsed.rejected).toHaveLength(1);
    expect(parsed.records).toHaveLength(1);
    expect(parsed.records[0].activeOrder.orderRef).toBe('SAMPLE-AFF-2026-999');

    // Older version must not overwrite newer version
    const mergedBack = mergeInstitutionRecords([amended], [original]);
    expect(mergedBack[0].version).toBe(amended.version);
  });

  it('filters by university, district, campus, alias, former name, merged unit, and status', () => {
    // Renamed college found by former name
    const renamedHit = filterInstitutions(MONITORED_INSTITUTIONS, { query: 'Old City Arts College' }, AS_OF);
    expect(renamedHit.map((r) => r.id)).toEqual(['sample-college-arts-north']);

    // Merged campus found by merged predecessor name
    const mergedHit = filterInstitutions(MONITORED_INSTITUTIONS, { query: 'Bay Evening Law Wing' }, AS_OF);
    expect(mergedHit.map((r) => r.id)).toEqual(['sample-commerce-merged-campus']);

    // Separate provisional vs final recognition
    const provisionalOnly = filterInstitutions(
      MONITORED_INSTITUTIONS,
      { recognitionStatus: 'provisional-only' },
      AS_OF
    );
    expect(provisionalOnly.map((r) => r.id)).toEqual(['sample-tech-institute-prov']);

    const finalRecognized = filterInstitutions(
      MONITORED_INSTITUTIONS,
      { recognitionStatus: 'final-recognized' },
      AS_OF
    );
    expect(finalRecognized.map((r) => r.id)).toEqual(['sample-college-arts-north']);

    // Flagged-only filter returns records with actionable editorial flags
    const flagged = filterInstitutions(MONITORED_INSTITUTIONS, { flaggedOnly: true }, AS_OF);
    expect(flagged.map((r) => r.id)).toEqual(
      expect.arrayContaining(['sample-tech-institute-prov', 'sample-commerce-merged-campus'])
    );
    expect(flagged.map((r) => r.id)).not.toContain('sample-college-arts-north');

    // Empty result for unknown query
    expect(filterInstitutions(MONITORED_INSTITUTIONS, { query: 'nonexistent college xyz' }, AS_OF)).toEqual([]);
  });

  it('detects missing renewals, conflicts, stale verification, broken links, and mid-session orders', () => {
    const mergedRecord = MONITORED_INSTITUTIONS.find((r) => r.id === 'sample-commerce-merged-campus');
    const mergedFlags = detectEditorialFlags(mergedRecord, AS_OF).map((f) => f.code);
    expect(mergedFlags).toEqual(
      expect.arrayContaining([
        'missing-renewal-order',
        'stale-verification',
        'broken-institutional-link',
        'merged-campus',
        'renamed-institution',
      ])
    );

    const provRecord = MONITORED_INSTITUTIONS.find((r) => r.id === 'sample-tech-institute-prov');
    const provFlags = detectEditorialFlags(provRecord, AS_OF).map((f) => f.code);
    expect(provFlags).toEqual(
      expect.arrayContaining([
        'provisional-not-final',
        'conflicting-public-listing',
        'mid-session-order',
      ])
    );

    expect(isMidSessionOrder({ effectiveDate: '2026-10-15', isMidSession: false })).toBe(true);
    expect(isMidSessionOrder({ effectiveDate: '2026-07-01', isMidSession: false })).toBe(false);
    expect(isMidSessionOrder({ effectiveDate: '2026-07-01', isMidSession: true })).toBe(true);

    expect(assessInstitutionLinkHealth({ status: 'broken', httpStatus: 404 })).toMatchObject({
      isBroken: true,
      needsReview: true,
      httpStatus: 404,
    });
    expect(assessInstitutionLinkHealth({ status: 'reachable', httpStatus: 200 })).toMatchObject({
      isBroken: false,
      needsReview: false,
    });

    const summary = summarizeMonitorHealth(MONITORED_INSTITUTIONS, AS_OF);
    expect(summary).toMatchObject({
      total: 3,
      finalAffiliated: 1,
      provisional: 1,
      missingRenewals: 1,
      conflicts: 1,
      staleCount: 1,
      brokenLinks: 1,
      midSessionOrders: 1,
    });
  });

  it('computes course intake deltas, mid-session filtering, and version history diffs', () => {
    const midChanges = getCourseChanges(MONITORED_INSTITUTIONS, { midSessionOnly: true });
    expect(midChanges).toHaveLength(1);
    expect(midChanges[0]).toMatchObject({
      courseCode: 'BTECH-CSE',
      previousIntake: 90,
      approvedIntake: 60,
      delta: -30,
      effectiveSession: '2026-27',
    });

    const history = getVersionHistoryDiff(MONITORED_INSTITUTIONS[0].versionHistory);
    expect(history).toHaveLength(3);
    expect(history[0].statusChanged).toBe(false);
    expect(history[1].statusChanged).toBe(true);
    expect(history[1].previousAffiliationStatus).toBe('provisional');
    expect(history[1].affiliationStatus).toBe('final-affiliated');
    expect(history[2].statusChanged).toBe(false);
  });

  it('reports jurisdiction-specific coverage accurately', () => {
    expect(getJurisdictionCoverage('NCT of Delhi', MONITORED_INSTITUTIONS)).toMatchObject({
      state: 'available',
    });
    expect(getJurisdictionCoverage('Kerala', MONITORED_INSTITUTIONS)).toMatchObject({
      state: 'unknown',
      records: [],
    });
    expect(getJurisdictionCoverage('', MONITORED_INSTITUTIONS)).toMatchObject({
      state: 'unsupported',
    });
  });

  it('validates correction requests, blocks PII, and generates unsent redacted drafts', () => {
    expect(validateCorrectionRequest({}, AS_OF).valid).toBe(false);

    const piiAttempt = validateCorrectionRequest(
      {
        institutionId: 'sample-tech-institute-prov',
        issueType: 'intake-mismatch',
        officialSourceUrl: 'https://www.aicte-india.org/',
        summary: 'Student roll no 2026CS01 and phone 9876543210 noticed mismatch.',
      },
      AS_OF
    );
    expect(piiAttempt.valid).toBe(false);
    expect(piiAttempt.sensitiveContentDetected).toBe(true);

    const nonHttps = validateCorrectionRequest(
      {
        institutionId: 'sample-tech-institute-prov',
        issueType: 'intake-mismatch',
        officialSourceUrl: 'http://www.aicte-india.org/',
        summary: 'Official circular intake count differs from listed intake.',
      },
      AS_OF
    );
    expect(nonHttps.valid).toBe(false);

    const futureDate = validateCorrectionRequest(
      {
        institutionId: 'sample-tech-institute-prov',
        issueType: 'intake-mismatch',
        officialSourceUrl: 'https://www.aicte-india.org/',
        orderDate: '2027-01-10',
        summary: 'Official circular intake count differs from listed intake.',
      },
      AS_OF
    );
    expect(futureDate.valid).toBe(false);

    const validResult = buildCorrectionRequestSummary(
      {
        institutionId: 'sample-tech-institute-prov',
        issueType: 'intake-mismatch',
        orderRef: 'SAMPLE-PROV-2026-204',
        orderDate: '2026-10-12',
        officialSourceUrl: 'https://www.aicte-india.org/',
        summary: 'Published mid-session order states 60 seats while brochure lists 120.',
      },
      MONITORED_INSTITUTIONS,
      AS_OF
    );
    expect(validResult.ok).toBe(true);
    expect(validResult.text).toContain('NOT filed, verified, or transmitted');
    expect(validResult.text).toContain('https://www.aicte-india.org/');
    expect(validResult.text).toContain('do not replace direct university or regulator confirmation');
  });
});
