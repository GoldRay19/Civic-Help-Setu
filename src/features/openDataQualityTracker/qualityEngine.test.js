import { describe, expect, it } from 'vitest';
import {
  CATALOG_DATASETS,
  CATALOG_REFERENCE_DATE,
  EDITORIAL_EXPLANATIONS,
  OFFICIAL_FEEDBACK_CHANNELS,
  PUBLIC_STATUS_VALUES,
  SEED_REPORTS,
} from './catalog.js';
import {
  anonymizeCsvSample,
  applyEditorialDecision,
  buildStructuredCorrectionRequest,
  computeBoundedChecksum,
  computeIssueSignature,
  daysBetweenIsoDates,
  derivePublicStatus,
  evaluateDatasetFreshness,
  filterCatalogDatasets,
  groupReportsBySignature,
  inspectSchemaDrift,
  isSafeHttpUrl,
  isSafeHttpsUrl,
  isValidIsoDate,
  parseCsvSample,
  scanSampleForPii,
  validateReportDraft,
  validateTrackingDates,
} from './qualityEngine.js';

describe('openDataQualityTracker catalog separation & immutability (#6215)', () => {
  it('keeps source records frozen, explicit, and separate from editorial explanations', () => {
    expect(Object.isFrozen(CATALOG_DATASETS)).toBe(true);
    expect(Object.isFrozen(EDITORIAL_EXPLANATIONS)).toBe(true);

    CATALOG_DATASETS.forEach((ds) => {
      expect(Object.isFrozen(ds)).toBe(true);
      expect(ds.jurisdiction).toBeTruthy();
      expect(ds.sourceUrl).toMatch(/^https:\/\//);
      expect(isValidIsoDate(ds.effectiveDate)).toBe(true);
      expect(isValidIsoDate(ds.publicationDate)).toBe(true);
      expect(isValidIsoDate(ds.lastVerifiedDate)).toBe(true);
      expect(ds.sourceChecksum).toMatch(/^[a-f0-9]{64}$/);
      expect(ds.editorialExplanation).toBeUndefined();
      expect(EDITORIAL_EXPLANATIONS[ds.id]?.summary).toBeTruthy();
    });
  });

  it('documents ticket number behavior honestly for every feedback channel', () => {
    Object.values(OFFICIAL_FEEDBACK_CHANNELS).forEach((ch) => {
      expect(isSafeHttpsUrl(ch.channelUrl)).toBe(true);
      expect(['yes_verified', 'no', 'unconfirmed_per_portal']).toContain(ch.ticketNumberReturned);
      expect(ch.ticketNumberSummary.length).toBeGreaterThan(20);
    });
  });
});

describe('CSV parsing, malformed files, large files & checksums', () => {
  it('parses RFC-4180 CSV with BOM, CRLF, quoted commas and escaped quotes', () => {
    const raw = '\uFEFFstate_code,state_name,note\r\n27,"Maharashtra, West","Unit ""MT"" ok"\r\n29,Karnataka,Clean';
    const parsed = parseCsvSample(raw);
    expect(parsed.hasBom).toBe(true);
    expect(parsed.headers).toEqual(['state_code', 'state_name', 'note']);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toEqual(['27', 'Maharashtra, West', 'Unit "MT" ok']);
    expect(parsed.malformedIssues).toHaveLength(0);
    expect(parsed.hasUnclosedQuote).toBe(false);
  });

  it('reports malformed CSV conditions without throwing', () => {
    const bad = 'state_code,state_code,\n27,MH,extra,col\n29,"unclosed quote';
    const parsed = parseCsvSample(bad);
    const codes = parsed.malformedIssues.map((i) => i.code);
    expect(codes).toContain('duplicate_header');
    expect(codes).toContain('empty_header');
    expect(codes).toContain('column_count_mismatch');
    expect(codes).toContain('unclosed_quote');
    expect(parsed.hasUnclosedQuote).toBe(true);
  });

  it('flags UTF-8 replacement characters', () => {
    const parsed = parseCsvSample('col\nval\uFFFD');
    expect(parsed.malformedIssues.some((i) => i.code === 'encoding_replacement_char')).toBe(true);
  });

  it('handles large row counts with bounded truncation', () => {
    const lines = ['id,val'];
    for (let i = 0; i < 6000; i += 1) {
      lines.push(`${i},${i * 2}`);
    }
    const parsed = parseCsvSample(lines.join('\n'), { maxRows: 100 });
    expect(parsed.truncated).toBe(true);
    expect(parsed.rows).toHaveLength(100);
    expect(parsed.truncationReason).toMatch(/100 rows/);
  });

  it('handles large byte sizes and records bounded prefix SHA-256 checksums', () => {
    const big = 'a'.repeat(4000);
    const parsed = parseCsvSample(big, { maxBytes: 1000 });
    expect(parsed.truncated).toBe(true);

    const fullSum = computeBoundedChecksum('hello', 100);
    expect(fullSum.scope).toBe('full_file');
    expect(fullSum.digest).toMatch(/^[a-f0-9]{64}$/);

    const prefixSum = computeBoundedChecksum(big, 1000);
    expect(prefixSum.scope).toBe('bounded_prefix');
    expect(prefixSum.bytesHashed).toBe(1000);
    expect(prefixSum.totalBytes).toBe(4000);
  });
});

describe('schema drift detection', () => {
  const expected = CATALOG_DATASETS.find((d) => d.id === 'lgd-directory-2026-v2').schemaFields;

  it('detects exact match', () => {
    const res = inspectSchemaDrift(
      ['state_code', 'state_name', 'district_code', 'district_name', 'effective_date'],
      expected
    );
    expect(res.exactMatch).toBe(true);
    expect(res.hasDrift).toBe(false);
  });

  it('detects missing, added, and case-mismatched columns', () => {
    const res = inspectSchemaDrift(
      ['State_Code', 'state_name', 'dist_code', 'district_name', 'effective_date'],
      expected
    );
    expect(res.hasDrift).toBe(true);
    expect(res.missingFields).toEqual(['district_code']);
    expect(res.addedFields).toEqual(['dist_code']);
    expect(res.caseMismatchedFields).toEqual([{ expected: 'state_code', observed: 'State_Code' }]);
  });
});

describe('PII detection & anonymization', () => {
  it('flags sensitive columns and value-level personal identifiers', () => {
    const csv = [
      'beneficiary_name,mobile,aadhaar_no,email,ifsc_code,amount',
      'Ravi Kumar,9876543210,1234 5678 9012,ravi@example.org,SBIN0001234,500',
    ].join('\n');
    const parsed = parseCsvSample(csv);
    const scan = scanSampleForPii(csv, parsed.headers);
    expect(scan.hasPii).toBe(true);
    expect(scan.sensitiveColumns).toContain('beneficiary_name');
    expect(scan.sensitiveColumns).toContain('mobile');
    expect(scan.sensitiveColumns).toContain('aadhaar_no');
    expect(scan.findings.some((f) => f.type === 'email')).toBe(true);
    expect(scan.findings.some((f) => f.type === 'ifsc')).toBe(true);

    const anon = anonymizeCsvSample(csv, parsed);
    expect(anon.droppedColumns).toEqual(
      expect.arrayContaining(['beneficiary_name', 'mobile', 'aadhaar_no', 'email', 'ifsc_code'])
    );
    expect(anon.anonymizedText).toContain('amount');
    expect(anon.anonymizedText).not.toContain('9876543210');
    expect(anon.anonymizedText).not.toContain('ravi@example.org');
    expect(anon.residualPiiCount).toBe(0);
  });

  it('redacts PII in non-tabular text and unclosed-quote samples', () => {
    const raw = 'Row note: contact test@example.com or 9811122233 at Flat No 12B, PAN ABCDE1234F';
    const anon = anonymizeCsvSample(raw);
    expect(anon.anonymizedText).not.toContain('test@example.com');
    expect(anon.anonymizedText).not.toContain('9811122233');
    expect(anon.anonymizedText).not.toContain('ABCDE1234F');
    expect(anon.residualPiiCount).toBe(0);
  });
});

describe('date boundaries, freshness & filtering', () => {
  it('validates leap years and rejects impossible dates', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-04-31')).toBe(false);
    expect(daysBetweenIsoDates('2026-06-30', '2026-12-27')).toBe(180);
  });

  it('enforces exact 180-day staleness boundary and superseded/unavailable states', () => {
    const boundaryFresh = {
      ...CATALOG_DATASETS[0],
      lastVerifiedDate: '2026-06-30', // exactly 180 days
    };
    const boundaryStale = {
      ...CATALOG_DATASETS[0],
      lastVerifiedDate: '2026-06-29', // 181 days
    };
    expect(evaluateDatasetFreshness(boundaryFresh, '2026-12-27').status).toBe('current');
    expect(evaluateDatasetFreshness(boundaryStale, '2026-12-27').status).toBe('stale');

    const superseded = CATALOG_DATASETS.find((d) => d.id === 'lgd-directory-2025-v1');
    expect(evaluateDatasetFreshness(superseded, CATALOG_REFERENCE_DATE).status).toBe('superseded');

    const unavailable = CATALOG_DATASETS.find((d) => d.id === 'cpgrams-disposal-unavailable-demo');
    expect(evaluateDatasetFreshness(unavailable, CATALOG_REFERENCE_DATE).status).toBe('unavailable');
  });

  it('filters catalogue by jurisdiction, status, and search query', () => {
    const stateOnly = filterCatalogDatasets(
      CATALOG_DATASETS,
      { jurisdiction: 'India (Central / States)' },
      CATALOG_REFERENCE_DATE
    );
    expect(stateOnly.map((d) => d.id)).toEqual(['udise-accessibility-2025-26']);

    const staleOnly = filterCatalogDatasets(
      CATALOG_DATASETS,
      { status: 'stale' },
      CATALOG_REFERENCE_DATE
    );
    expect(staleOnly.map((d) => d.id)).toEqual(['cpcb-water-quality-2025']);

    const none = filterCatalogDatasets(CATALOG_DATASETS, { search: 'nonexistent-xyz' });
    expect(none).toHaveLength(0);
  });

  it('validates user-entered tracking date chronology and future warnings', () => {
    const reversed = validateTrackingDates(
      { submittedDate: '2026-12-10', acknowledgementDate: '2026-12-05', responseDate: '2026-12-04' },
      '2026-12-27'
    );
    expect(reversed.valid).toBe(false);
    expect(reversed.errors.length).toBeGreaterThanOrEqual(2);

    const future = validateTrackingDates(
      { submittedDate: '2026-12-28', acknowledgementDate: '', responseDate: '' },
      '2026-12-27'
    );
    expect(future.valid).toBe(true);
    expect(future.warnings).toHaveLength(1);
  });
});

describe('duplicate signatures, public status gate, editorial queue & request export', () => {
  it('groups duplicate reports by dataset version and issue signature', () => {
    const sigA = computeIssueSignature({
      datasetId: 'nfsa-fps-allocation-2026',
      version: '2026-Q3-r1',
      category: 'invalid_units',
      fieldName: 'allocation_mt',
    });
    const sigB = computeIssueSignature({
      datasetId: 'nfsa-fps-allocation-2026',
      version: '2026-Q3-r1',
      category: 'invalid_units',
      fieldName: '  ALLOCATION_MT ',
    });
    expect(sigA).toBe(sigB);

    const groups = groupReportsBySignature(SEED_REPORTS);
    const nfsaGroup = groups.find((g) => g.datasetId === 'nfsa-fps-allocation-2026');
    expect(nfsaGroup.count).toBe(2);
    expect(nfsaGroup.reports.map((r) => r.id).sort()).toEqual(['RPT-DEMO-1001', 'RPT-DEMO-1002']);
  });

  it('exposes official public status ONLY when official response is verifiably published', () => {
    const pending = derivePublicStatus(SEED_REPORTS[1]);
    expect(pending.status).toBe(PUBLIC_STATUS_VALUES.PENDING_REVIEW);

    const approvedNoOfficial = derivePublicStatus({
      ...SEED_REPORTS[0],
      userTracking: { submittedDate: '2026-12-01', acknowledgementDate: '2026-12-03', responseDate: '2026-12-05' },
      officialResponse: null,
    });
    expect(approvedNoOfficial.status).toBe(PUBLIC_STATUS_VALUES.NO_VERIFIED_RESPONSE);

    const unsafeUrlResponse = derivePublicStatus({
      ...SEED_REPORTS[0],
      officialResponse: {
        verifiedPublished: true,
        sourceUrl: 'javascript:alert(1)',
        publishedDate: '2026-12-01',
        verifiedDate: '2026-12-05',
      },
    });
    expect(unsafeUrlResponse.status).toBe(PUBLIC_STATUS_VALUES.NO_VERIFIED_RESPONSE);

    const verified = derivePublicStatus(SEED_REPORTS[2]);
    expect(verified.status).toBe(PUBLIC_STATUS_VALUES.OFFICIAL_RESPONSE_PUBLISHED);
    expect(verified.verifiedSourceUrl).toBe('https://lgdirectory.gov.in/');
  });

  it('enforces neutral wording, PII block on drafts, and editorial gates', () => {
    const ds = CATALOG_DATASETS[0];
    const badDraft = validateReportDraft(
      {
        fieldName: 'state_code',
        category: 'missing_values',
        summary: 'This looks like deliberate fraud in the published dataset.',
        sampleText: 'state_code\n27',
      },
      ds,
      { hasPii: false }
    );
    expect(badDraft.valid).toBe(false);
    expect(badDraft.errors.some((e) => /neutral/i.test(e))).toBe(true);

    const blockedApproval = applyEditorialDecision(
      { ...SEED_REPORTS[1], sampleAnonymized: false, piiFindingsCount: 2 },
      { nextStatus: 'approved_for_public_log', reviewerNote: 'looks ok' }
    );
    expect(blockedApproval.ok).toBe(false);

    const missingNote = applyEditorialDecision(SEED_REPORTS[1], {
      nextStatus: 'needs_redaction',
      reviewerNote: '',
    });
    expect(missingNote.ok).toBe(false);

    const approved = applyEditorialDecision(SEED_REPORTS[1], {
      nextStatus: 'approved_for_public_log',
      reviewerNote: 'Checked anonymization and source checksum.',
      checkedAt: '2026-12-27',
    });
    expect(approved.ok).toBe(true);
    expect(approved.report.editorialStatus).toBe('approved_for_public_log');
  });

  it('builds structured JSON & Markdown correction requests and rejects unsafe URLs', () => {
    const ds = CATALOG_DATASETS.find((d) => d.id === 'nfsa-fps-allocation-2026');
    const req = buildStructuredCorrectionRequest({
      report: SEED_REPORTS[0],
      dataset: ds,
      editorialExplanation: EDITORIAL_EXPLANATIONS[ds.id],
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(req.bundle.sourceRecord.sourceUrl).toBe(ds.sourceUrl);
    expect(req.bundle.sourceRecord.sourceChecksum).toBe(ds.sourceChecksum);
    expect(req.bundle.editorialContext.separateFromSourceRecord).toBe(true);
    expect(req.bundle.officialFeedbackChannel.ticketNumberReturned).toBe('unconfirmed_per_portal');
    expect(req.markdown).toContain('Official Feedback Channel');
    expect(req.markdown).toContain('Not Agency Status');

    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>')).toBe(false);
    expect(isSafeHttpUrl('https://data.gov.in/')).toBe(true);
  });
});
