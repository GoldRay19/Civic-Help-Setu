import { describe, expect, it } from 'vitest';
import {
  CATALOG_LAST_REVIEWED,
  GUIDE_RECORDS,
  LINK_MAX_AGE_DAYS,
  STALE_AFTER_DAYS,
  TOPICS,
} from './catalog.js';
import {
  buildGuideSummaryText,
  daysBetween,
  detectApprovalImplication,
  evaluateConfirmationRequirement,
  evaluateFreshness,
  evaluateLinkStatus,
  filterGuideRecords,
  isOfficialPublicUrl,
  normalizeGuidePayload,
  parseIsoDate,
  resolveJurisdictionGuide,
  sanitizeGuideRecord,
  scanTextForSafetyIssues,
  validateGuideRecord,
} from './engine.js';

describe('prisonVisitorLegalCommunicationGuide — bundled catalog integrity', () => {
  it('validates every bundled record against official-source, date, privacy, and non-approval rules', () => {
    expect(GUIDE_RECORDS.length).toBeGreaterThanOrEqual(15);
    const ids = new Set();
    for (const record of GUIDE_RECORDS) {
      expect(ids.has(record.id)).toBe(false);
      ids.add(record.id);
      const check = validateGuideRecord(record);
      expect(check.errors, `Record ${record.id} failed validation`).toEqual([]);
      expect(check.valid).toBe(true);
      expect(isOfficialPublicUrl(record.sourceUrl)).toBe(true);
    }
  });

  it('covers all five required guide topics', () => {
    const requiredTopics = TOPICS.filter((t) => t.id !== 'all').map((t) => t.id);
    expect(requiredTopics).toEqual([
      'visitor-procedures',
      'identity-documents',
      'appointment-channels',
      'accessibility',
      'legal-communication',
    ]);
    for (const topic of requiredTopics) {
      expect(GUIDE_RECORDS.some((r) => r.topic === topic)).toBe(true);
    }
  });
});

describe('prisonVisitorLegalCommunicationGuide — dates, official URLs & outdated links', () => {
  it('parses ISO dates strictly and computes day deltas', () => {
    expect(parseIsoDate('2026-12-30')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('30-12-2026')).toBeNull();
    expect(daysBetween('2026-09-01', '2026-12-30')).toBe(120);
  });

  it('allows only https official public domains', () => {
    expect(isOfficialPublicUrl('https://eprisons.nic.in')).toBe(true);
    expect(isOfficialPublicUrl('https://mahaprisons.gov.in/')).toBe(true);
    expect(isOfficialPublicUrl('https://dslsa.org')).toBe(true);
    expect(isOfficialPublicUrl('http://eprisons.nic.in')).toBe(false);
    expect(isOfficialPublicUrl('https://example.com/prison-booking')).toBe(false);
    expect(isOfficialPublicUrl('https://unofficial-emulakat-agent.in')).toBe(false);
    expect(isOfficialPublicUrl('not-a-url')).toBe(false);
  });

  it('flags outdated, HTTP-error, superseded, redirected, aged, and unofficial links', () => {
    const asOf = '2026-12-30';
    expect(
      evaluateLinkStatus(
        { sourceUrl: 'https://eprisons.nic.in', lastLinkCheckedDate: '2026-12-26', linkStatus: 'verified' },
        asOf
      )
    ).toMatchObject({ status: 'current', flagged: false });

    expect(
      evaluateLinkStatus(
        { sourceUrl: 'https://nalsa.gov.in/', lastLinkCheckedDate: '2026-09-01', linkStatus: 'outdated' },
        asOf
      )
    ).toMatchObject({ status: 'outdated', flagged: true });

    expect(
      evaluateLinkStatus(
        { sourceUrl: 'https://prisons.tn.gov.in', lastLinkCheckedDate: '2026-12-26', httpStatus: 404 },
        asOf
      )
    ).toMatchObject({ status: 'outdated', flagged: true });

    expect(
      evaluateLinkStatus(
        {
          sourceUrl: 'https://mahaprisons.gov.in/',
          lastLinkCheckedDate: '2026-12-26',
          supersededBy: 'https://eprisons.nic.in',
        },
        asOf
      ).reason
    ).toContain('https://eprisons.nic.in');

    expect(
      evaluateLinkStatus(
        { sourceUrl: 'https://wbcorrectionalservices.gov.in', lastLinkCheckedDate: '2026-12-26', linkStatus: 'redirected' },
        asOf
      )
    ).toMatchObject({ status: 'redirected', flagged: true });

    expect(
      evaluateLinkStatus(
        { sourceUrl: 'https://dslsa.org', lastLinkCheckedDate: '2026-03-05', linkStatus: 'verified' },
        asOf,
        LINK_MAX_AGE_DAYS
      )
    ).toMatchObject({ status: 'outdated', flagged: true });

    expect(
      evaluateLinkStatus(
        { sourceUrl: 'https://fake-portal.example', lastLinkCheckedDate: '2026-12-26', linkStatus: 'verified' },
        asOf
      )
    ).toMatchObject({ status: 'invalid-or-unofficial', flagged: true });
  });

  it('marks records older than STALE_AFTER_DAYS as stale', () => {
    expect(evaluateFreshness({ lastVerifiedDate: '2026-12-26' }, CATALOG_LAST_REVIEWED, STALE_AFTER_DAYS).status).toBe('current');
    expect(evaluateFreshness({ lastVerifiedDate: '2026-03-01' }, CATALOG_LAST_REVIEWED, STALE_AFTER_DAYS).status).toBe('stale');
    expect(evaluateFreshness({ lastVerifiedDate: '2027-01-05' }, CATALOG_LAST_REVIEWED, STALE_AFTER_DAYS).status).toBe('unknown');
  });
});

describe('prisonVisitorLegalCommunicationGuide — state rules & direct confirmation', () => {
  it('separates state-specific rules from national baseline and detects partial Karnataka coverage', () => {
    const mh = resolveJurisdictionGuide(GUIDE_RECORDS, 'IN-MH', CATALOG_LAST_REVIEWED);
    expect(mh.stateRuleCoverage).toBe('has-state-portal');
    expect(mh.stateSpecific.every((r) => r.jurisdiction === 'IN-MH')).toBe(true);
    expect(mh.nationalBaseline.every((r) => r.jurisdiction === 'IN-UNION')).toBe(true);

    const ka = resolveJurisdictionGuide(GUIDE_RECORDS, 'IN-KA', CATALOG_LAST_REVIEWED);
    expect(ka.stateRuleCoverage).toBe('partial-direct-confirmation');
    expect(ka.stateSpecific.map((r) => r.id)).toEqual(['legal-ka-kslsa']);

    const onlyNational = resolveJurisdictionGuide(
      GUIDE_RECORDS.filter((r) => r.jurisdiction === 'IN-UNION'),
      'IN-TN',
      CATALOG_LAST_REVIEWED
    );
    expect(onlyNational.stateRuleCoverage).toBe('baseline-only');
  });

  it('escalates general published records to direct-confirmation-required when stale or link is outdated', () => {
    const generalFresh = {
      id: 'sample-general',
      sourceUrl: 'https://eprisons.nic.in',
      lastVerifiedDate: '2026-12-26',
      lastLinkCheckedDate: '2026-12-26',
      linkStatus: 'verified',
      confirmationStatus: 'published-general',
      confirmationReason: 'Portal access is public.',
      confirmationChannel: 'ePrisons portal',
    };
    expect(evaluateConfirmationRequirement(generalFresh, '2026-12-30')).toMatchObject({
      required: false,
      status: 'published-general',
    });

    const generalAgedLink = {
      ...generalFresh,
      lastLinkCheckedDate: '2026-08-01',
    };
    const escalated = evaluateConfirmationRequirement(generalAgedLink, '2026-12-30');
    expect(escalated.required).toBe(true);
    expect(escalated.status).toBe('direct-confirmation-required');
    expect(escalated.escalatedBy).toContain('link-outdated');
  });

  it('filters by jurisdiction, topic, confirmation requirement, link health, staleness, and query', () => {
    const dlOnly = filterGuideRecords(GUIDE_RECORDS, { jurisdiction: 'IN-DL' }, CATALOG_LAST_REVIEWED);
    expect(dlOnly.some((r) => r.id === 'proc-dl-prisons')).toBe(true);
    expect(dlOnly.some((r) => r.id === 'proc-mh-prisons')).toBe(false);

    const flagged = filterGuideRecords(GUIDE_RECORDS, { linkHealthFilter: 'flagged' }, CATALOG_LAST_REVIEWED);
    expect(flagged.map((r) => r.id)).toEqual(
      expect.arrayContaining(['legal-union-plac-schedule', 'legal-dl-dslsa', 'legal-mh-slsa', 'legal-ka-kslsa'])
    );

    const stale = filterGuideRecords(GUIDE_RECORDS, { onlyStale: true }, CATALOG_LAST_REVIEWED);
    expect(stale.every((r) => evaluateFreshness(r, CATALOG_LAST_REVIEWED).status === 'stale')).toBe(true);

    const accessQuery = filterGuideRecords(GUIDE_RECORDS, { topic: 'accessibility', query: 'wheelchair' }, CATALOG_LAST_REVIEWED);
    expect(accessQuery.length).toBeGreaterThanOrEqual(1);
  });
});

describe('prisonVisitorLegalCommunicationGuide — restricted details & non-approval guards', () => {
  it('rejects records containing restricted facility details, unofficial URLs, or approval claims', () => {
    const badRestricted = {
      ...GUIDE_RECORDS[0],
      id: 'bad-1',
      barrackLocation: 'North Block B2',
      guardRoster: 'Shift A',
    };
    expect(validateGuideRecord(badRestricted).valid).toBe(false);
    expect(sanitizeGuideRecord(badRestricted)).not.toHaveProperty('barrackLocation');
    expect(sanitizeGuideRecord(badRestricted)).not.toHaveProperty('guardRoster');

    const badApproval = {
      ...GUIDE_RECORDS[0],
      id: 'bad-2',
      visitApproved: true,
      summary: 'Your visit request is approved for Monday.',
    };
    expect(validateGuideRecord(badApproval).valid).toBe(false);
    expect(detectApprovalImplication(badApproval).length).toBeGreaterThanOrEqual(2);

    const badDates = {
      ...GUIDE_RECORDS[0],
      id: 'bad-3',
      publishedDate: '2026-12-20',
      effectiveDate: '2026-12-01',
    };
    expect(validateGuideRecord(badDates).valid).toBe(false);

    const normalized = normalizeGuidePayload({
      records: [GUIDE_RECORDS[0], badRestricted, badApproval, badDates],
    });
    expect(normalized.records).toHaveLength(1);
    expect(normalized.rejectedCount).toBe(3);
  });

  it('scans free-text notes for restricted facility details, personal IDs, and approval claims', () => {
    const findings = scanTextForSafetyIssues(
      'Barrack 4 escort schedule 1234 5678 9012 FIR 12/2026 your visit is approved'
    );
    expect(findings.length).toBeGreaterThanOrEqual(4);
    expect(scanTextForSafetyIssues('Confirm wheelchair access before travelling.')).toEqual([]);
  });

  it('includes non-approval notice, update dates, link warnings, and confirmation callouts in summary export', () => {
    const text = buildGuideSummaryText({
      asOfDate: CATALOG_LAST_REVIEWED,
      jurisdictionLabel: 'NCT of Delhi',
      records: [
        GUIDE_RECORDS.find((r) => r.id === 'proc-dl-prisons'),
        GUIDE_RECORDS.find((r) => r.id === 'legal-dl-dslsa'),
      ],
      completedChecklistLabels: ['Confirmed the State or Union Territory'],
    });
    expect(text).toContain('does NOT submit, schedule, confirm, or approve');
    expect(text).toContain('Last verified: 2026-03-05');
    expect(text).toContain('LINK CHECK WARNING');
    expect(text).toContain('DIRECT CONFIRMATION REQUIRED');
    expect(text).toContain('[x] Confirmed the State or Union Territory');
  });
});
