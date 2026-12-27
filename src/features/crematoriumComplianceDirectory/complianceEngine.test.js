import { describe, expect, it } from 'vitest';
import { ILLUSTRATIVE_FACILITY_RECORDS } from './catalog.js';
import {
  assessNoticeLinkHealth,
  assessVerificationFreshness,
  buildExportBundle,
  buildRevisionTimeline,
  createMissingDocReport,
  diffAmendedCondition,
  evaluateFacilityComplianceSummary,
  filterFacilities,
  formatDirectoryAsCsv,
  formatDirectoryAsMarkdown,
  getPublishedInspectionInfo,
  groupFacilitiesByAuthority,
  routeComplianceEnquiry,
  validateMissingDocReport,
} from './complianceEngine.js';
import {
  classifySourceDomain,
  diffIsoDays,
  isSafeHttpsUrl,
  isValidIsoDate,
  isValidPublicationDate,
  normalizeFacilityRecord,
  validateFacilityRecord,
} from './schemas.js';

const REF_DATE = '2026-12-26';

describe('schemas and date/URL validation', () => {
  it('validates ISO calendar dates and rejects rollover dates', () => {
    expect(isValidIsoDate('2026-12-26')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('26-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('accepts full date, year, or consecutive fiscal year range for publication dates', () => {
    expect(isValidPublicationDate('2026-06-15')).toBe(true);
    expect(isValidPublicationDate('2025')).toBe(true);
    expect(isValidPublicationDate('2015-2016')).toBe(true);
    expect(isValidPublicationDate('2015-2017')).toBe(false);
  });

  it('computes calendar day differences accurately across boundaries', () => {
    expect(diffIsoDays('2026-12-26', '2026-12-26')).toBe(0);
    expect(diffIsoDays('2026-12-01', '2026-12-26')).toBe(25);
    expect(diffIsoDays('2026-12-27', '2026-12-26')).toBe(-1);
    expect(diffIsoDays('invalid', '2026-12-26')).toBeNull();
  });

  it('validates safe HTTPS URLs and classifies domains honestly', () => {
    expect(isSafeHttpsUrl('https://cpcb.gov.in/spcbs-pccs')).toBe(true);
    expect(isSafeHttpsUrl('http://cpcb.gov.in/spcbs-pccs')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('https://user:pass@cpcb.gov.in/file.pdf')).toBe(false);
    expect(classifySourceDomain('https://cpcb.gov.in/spcbs-pccs')).toBe('official_gov_domain');
    expect(classifySourceDomain('https://example.gov.in/sample.pdf')).toBe('illustrative_placeholder');
    expect(classifySourceDomain('https://moef.gov.in/rules-regulations-3/')).toBe('official_gov_domain');
    expect(classifySourceDomain('http://bad.gov.in')).toBe('invalid');
  });

  it('validates all illustrative catalog facilities without schema errors', () => {
    ILLUSTRATIVE_FACILITY_RECORDS.forEach((facility) => {
      expect(validateFacilityRecord(facility)).toEqual([]);
    });
  });

  it('normalizes legacy records without inventing inspection dates', () => {
    const normalized = normalizeFacilityRecord({
      id: 'legacy-1',
      name: 'Legacy Site',
      jurisdiction: 'Delhi',
      localAuthorityId: 'la-delhi',
      localAuthorityName: 'Sample Delhi Body',
      operatingBodyName: 'Sample Operator',
      inspectionRecord: { date: '2026-08-01', publishedBy: '' },
    });
    expect(normalized.inspectionRecord).toBeNull();
    expect(normalized.isIllustrative).toBe(true);
  });
});

describe('authority grouping, filtering, and multi-facility indexing', () => {
  it('groups multiple facilities under one local authority', () => {
    const groups = groupFacilitiesByAuthority(ILLUSTRATIVE_FACILITY_RECORDS);
    expect(groups.length).toBe(2);
    const metroGroup = groups.find((g) => g.localAuthorityId === 'la-metro-sample');
    expect(metroGroup).toBeDefined();
    expect(metroGroup.facilities.length).toBe(3);
    expect(metroGroup.facilities.map((f) => f.facilityType).sort()).toEqual([
      'cemetery',
      'crematorium',
      'hybrid',
    ]);
  });

  it('filters by jurisdiction, local authority, operating body, category, and link flag', () => {
    expect(
      filterFacilities(ILLUSTRATIVE_FACILITY_RECORDS, { jurisdiction: 'Karnataka' }, REF_DATE)
    ).toHaveLength(1);
    expect(
      filterFacilities(
        ILLUSTRATIVE_FACILITY_RECORDS,
        { localAuthorityId: 'la-metro-sample' },
        REF_DATE
      )
    ).toHaveLength(3);
    expect(
      filterFacilities(ILLUSTRATIVE_FACILITY_RECORDS, { noticeCategory: 'wastewater' }, REF_DATE)
    ).toHaveLength(1);
    expect(
      filterFacilities(ILLUSTRATIVE_FACILITY_RECORDS, { statusFlag: 'broken_link' }, REF_DATE)
    ).toHaveLength(1);
    expect(
      filterFacilities(ILLUSTRATIVE_FACILITY_RECORDS, { statusFlag: 'expired_link' }, REF_DATE)
    ).toHaveLength(1);
    expect(
      filterFacilities(ILLUSTRATIVE_FACILITY_RECORDS, { statusFlag: 'unavailable' }, REF_DATE)
    ).toHaveLength(1);
    expect(
      filterFacilities(ILLUSTRATIVE_FACILITY_RECORDS, { statusFlag: 'stale' }, REF_DATE)
    ).toHaveLength(1);
    expect(
      filterFacilities(ILLUSTRATIVE_FACILITY_RECORDS, { statusFlag: 'amended' }, REF_DATE)
    ).toHaveLength(1);
    expect(
      filterFacilities(ILLUSTRATIVE_FACILITY_RECORDS, { statusFlag: 'no_inspection' }, REF_DATE)
    ).toHaveLength(3);
  });

  it('returns empty list when search matches nothing', () => {
    expect(
      filterFacilities(ILLUSTRATIVE_FACILITY_RECORDS, { query: 'nonexistent-xyz' }, REF_DATE)
    ).toEqual([]);
  });
});

describe('link health, freshness boundary, and inspection-date gating', () => {
  it('evaluates stale verification boundary strictly at 180 days', () => {
    expect(assessVerificationFreshness('2026-06-29', REF_DATE, 180)).toEqual({
      state: 'current',
      ageDays: 180,
      isStale: false,
    });
    expect(assessVerificationFreshness('2026-06-28', REF_DATE, 180)).toEqual({
      state: 'stale',
      ageDays: 181,
      isStale: true,
    });
    expect(assessVerificationFreshness('2026-12-27', REF_DATE, 180).state).toBe('future_dated');
    expect(assessVerificationFreshness(null, REF_DATE, 180).state).toBe('unknown');
  });

  it('flags broken, unsafe, expired-by-date, and unavailable notice links', () => {
    expect(
      assessNoticeLinkHealth(
        {
          officialSourceUrl: 'javascript:alert(1)',
          linkStatus: 'live',
          lastVerifiedDate: REF_DATE,
        },
        REF_DATE
      ).effectiveLinkState
    ).toBe('broken');

    expect(
      assessNoticeLinkHealth(
        {
          officialSourceUrl: 'https://example.gov.in/doc.pdf',
          linkStatus: 'live',
          expiryDate: '2026-12-25',
          lastVerifiedDate: REF_DATE,
        },
        REF_DATE
      ).effectiveLinkState
    ).toBe('expired');

    expect(
      assessNoticeLinkHealth(
        {
          officialSourceUrl: 'https://example.gov.in/doc.pdf',
          linkStatus: 'unavailable',
          lastVerifiedDate: REF_DATE,
        },
        REF_DATE
      ).effectiveLinkState
    ).toBe('unavailable');
  });

  it('displays inspection dates ONLY when paired with an authorized publishing body', () => {
    expect(getPublishedInspectionInfo(ILLUSTRATIVE_FACILITY_RECORDS[0]).isPublished).toBe(true);
    expect(getPublishedInspectionInfo(ILLUSTRATIVE_FACILITY_RECORDS[1]).isPublished).toBe(false);
    expect(
      getPublishedInspectionInfo({
        inspectionRecord: { date: '2026-09-14', publishedBy: '   ' },
      }).isPublished
    ).toBe(false);
    expect(
      getPublishedInspectionInfo({
        inspectionRecord: { date: 'not-a-date', publishedBy: 'SPCB' },
      }).isPublished
    ).toBe(false);
  });
});

describe('amended permissions, timeline, diffs, and summary counts', () => {
  it('builds a chronological timeline linking amended and superseded records with diffs', () => {
    const timeline = buildRevisionTimeline([ILLUSTRATIVE_FACILITY_RECORDS[0]], REF_DATE);
    expect(timeline.length).toBe(4);
    expect(timeline[0].sortDate >= timeline[1].sortDate).toBe(true);

    const v2 = timeline.find((entry) => entry.notice.id === 'not-metro-a-perm-v2');
    const v1 = timeline.find((entry) => entry.notice.id === 'not-metro-a-perm-v1');
    expect(v2.supersedesTitle).toContain('Original (v1)');
    expect(v2.diff).not.toBeNull();
    expect(v2.diff.previousText).toContain('Quarterly');
    expect(v2.diff.revisedText).toContain('Bi-monthly');
    expect(v1.health.isSuperseded).toBe(true);
    expect(v1.supersededByTitle).toContain('Amended Condition (v2)');
  });

  it('returns null diff when texts are identical or missing', () => {
    expect(diffAmendedCondition({ conditionText: 'Same' }, { conditionText: 'Same' })).toBeNull();
    expect(diffAmendedCondition({ conditionText: 'Only new' }, null)).toBeNull();
  });

  it('computes facility compliance summary accurately', () => {
    const summaryB = evaluateFacilityComplianceSummary(ILLUSTRATIVE_FACILITY_RECORDS[1], REF_DATE);
    expect(summaryB.expiredCount).toBe(1);
    expect(summaryB.staleCount).toBe(1);
    expect(summaryB.hasLinkOrFreshnessAlert).toBe(true);
  });
});

describe('routing, missing-document drafts, and exports', () => {
  it('routes pollution topics to CPCB SPCB/PCC directory and local authority', () => {
    const route = routeComplianceEnquiry('emissions_controls', ILLUSTRATIVE_FACILITY_RECORDS[0]);
    expect(route.steps.some((s) => s.officialUrl === 'https://cpcb.gov.in/spcbs-pccs')).toBe(true);
    expect(route.neutralityNotice).toContain('does not determine legal compliance');
  });

  it('routes broken-link reports to local authority and archive desk without alleging violation', () => {
    const route = routeComplianceEnquiry('broken_link', ILLUSTRATIVE_FACILITY_RECORDS[2]);
    expect(route.steps.some((s) => s.role.includes('Archive'))).toBe(true);
  });

  it('validates missing-document drafts and rejects future dates or unsafe URLs', () => {
    const invalid = validateMissingDocReport(
      {
        facilityId: '',
        missingDocType: 'bad_type',
        dateChecked: '2026-12-27',
        checkedUrl: 'http://insecure.gov.in',
      },
      REF_DATE
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('redacts PII when creating a local unsubmitted draft report', () => {
    const res = createMissingDocReport(
      {
        facilityId: ILLUSTRATIVE_FACILITY_RECORDS[0].id,
        missingDocType: 'emissions_monitoring_notice',
        dateChecked: REF_DATE,
        checkedUrl: 'https://example.gov.in/sample',
        notes: 'Contact 9876543210 or test@example.com — document looked missing.',
      },
      ILLUSTRATIVE_FACILITY_RECORDS[0],
      REF_DATE
    );
    expect(res.ok).toBe(true);
    expect(res.report.layer).toBe('local_draft');
    expect(res.report.submissionStatus).toBe('local_unsubmitted_draft');
    expect(res.report.notes).not.toContain('9876543210');
    expect(res.report.notes).not.toContain('test@example.com');
    expect(res.report.notes).toContain('[REDACTED_PHONE]');
    expect(res.report.notes).toContain('[REDACTED_EMAIL]');
  });

  it('exports redacted CSV, Markdown, and JSON bundles safely', () => {
    const csv = formatDirectoryAsCsv(ILLUSTRATIVE_FACILITY_RECORDS, REF_DATE);
    expect(csv).toContain('facility_id');
    expect(csv).toContain('not-metro-c-broken-link');
    expect(csv).toContain('Not published by authorized body');

    const md = formatDirectoryAsMarkdown([ILLUSTRATIVE_FACILITY_RECORDS[0]], REF_DATE);
    expect(md).toContain('Illustrative demo');
    expect(md).toContain('2026-09-14');

    const bundle = buildExportBundle(
      [{ ...ILLUSTRATIVE_FACILITY_RECORDS[0], deceasedName: 'MUST_NOT_APPEAR' }],
      [],
      REF_DATE
    );
    expect(JSON.stringify(bundle)).not.toContain('MUST_NOT_APPEAR');
  });
});
