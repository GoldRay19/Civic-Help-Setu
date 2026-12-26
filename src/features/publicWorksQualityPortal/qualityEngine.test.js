import { describe, it, expect } from 'vitest';
import { DEFAULT_CATALOG_DATASET } from './catalog.js';
import {
  buildChartSummaries,
  buildCorrectionLog,
  buildInformationRequestDraft,
  daysBetween,
  detectAbsentTestPeriods,
  detectOriginConflicts,
  evaluateRecordFreshness,
  exportDefectsToCsv,
  exportReportsToCsv,
  filterDefectNotices,
  filterProjects,
  filterReports,
  getJurisdictionSummary,
  normalizePortalDataset,
  parseIsoDate,
  validateRecordDates,
} from './qualityEngine.js';

describe('publicWorksQualityPortal qualityEngine (#6228)', () => {
  const dataset = normalizePortalDataset(DEFAULT_CATALOG_DATASET, {
    referenceDate: '2026-12-26',
    staleThresholdDays: 90,
  });

  it('strictly parses ISO dates and rejects invalid calendar rollovers', () => {
    expect(parseIsoDate('2026-12-26')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
    expect(daysBetween('2026-09-27', '2026-12-26')).toBe(90);
  });

  it('handles stale-data date boundaries accurately (89, 90, 91 days, future, missing)', () => {
    const ref = '2026-12-26';
    const d89 = evaluateRecordFreshness('2026-09-28', ref, 90);
    const d90 = evaluateRecordFreshness('2026-09-27', ref, 90);
    const d91 = evaluateRecordFreshness('2026-09-26', ref, 90);
    const future = evaluateRecordFreshness('2026-12-30', ref, 90);
    const missing = evaluateRecordFreshness(null, ref, 90);
    const invalid = evaluateRecordFreshness('2026-02-30', ref, 90);

    expect(d89.status).toBe('current');
    expect(d89.isStale).toBe(false);
    expect(d89.ageDays).toBe(89);

    expect(d90.status).toBe('current');
    expect(d90.isStale).toBe(false);
    expect(d90.ageDays).toBe(90);

    expect(d91.status).toBe('stale');
    expect(d91.isStale).toBe(true);
    expect(d91.ageDays).toBe(91);

    expect(future.status).toBe('future_date');
    expect(future.isStale).toBe(false);
    expect(missing.status).toBe('missing_date');
    expect(missing.isStale).toBe(true);
    expect(invalid.status).toBe('invalid_date');
    expect(invalid.isStale).toBe(true);
  });

  it('validates date ordering and flags verification dates older than publication date', () => {
    const warnings = validateRecordDates({
      sampleDate: '2026-09-10',
      publicationDate: '2026-09-05',
      effectiveDate: '2026-09-01',
      lastVerifiedDate: '2026-08-20',
    });
    expect(warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('strips protected procurement fields injected into raw records during normalization', () => {
    const poisoned = {
      ...DEFAULT_CATALOG_DATASET,
      projects: [
        {
          ...DEFAULT_CATALOG_DATASET.projects[0],
          financialBidAmount: 99999999,
          bankGuaranteeRef: 'SECRET-BG-1',
        },
      ],
      reports: [
        {
          ...DEFAULT_CATALOG_DATASET.reports[0],
          bidBreakdown: { cement: 1000 },
          privateEmail: 'secret@example.com',
        },
      ],
    };

    const normalized = normalizePortalDataset(poisoned);
    expect(normalized.projects[0]).not.toHaveProperty('financialBidAmount');
    expect(normalized.projects[0]).not.toHaveProperty('bankGuaranteeRef');
    expect(normalized.reports[0]).not.toHaveProperty('bidBreakdown');
    expect(normalized.reports[0]).not.toHaveProperty('privateEmail');
    expect(normalized.meta.redactedFieldsRemoved).toBeGreaterThanOrEqual(4);
  });

  it('throws on missing dataset or invalid referenceDate', () => {
    expect(() => normalizePortalDataset(null)).toThrow(/missing or invalid/i);
    expect(() =>
      normalizePortalDataset(DEFAULT_CATALOG_DATASET, { referenceDate: '2026-99-99' })
    ).toThrow(/Invalid referenceDate/i);
  });

  it('detects absent test periods and unreadable-only reporting windows', () => {
    const absent = detectAbsentTestPeriods(
      DEFAULT_CATALOG_DATASET.expectedTestPeriods,
      dataset.reports
    );
    const missingIds = absent.map((a) => a.id);
    expect(missingIds).toContain('EXP-MH-01-MS03');
    expect(missingIds).toContain('EXP-TN-04-MS02');
    expect(missingIds).toContain('EXP-TN-04-MS01');
    expect(absent.find((a) => a.id === 'EXP-MH-01-MS03').gapType).toBe('missing_report');
    expect(absent.find((a) => a.id === 'EXP-TN-04-MS01').gapType).toBe('unreadable_only');
  });

  it('flags origin conflicts between active contractor and independent reports without blaming either', () => {
    const conflicts = detectOriginConflicts(dataset.reports);
    expect(conflicts.length).toBeGreaterThanOrEqual(2);
    const mhConflict = conflicts.find((c) => c.projectId === 'PRJ-MH-01');
    expect(mhConflict).toBeDefined();
    expect(mhConflict.contractorReportId).toBe('RPT-MH-003-V2');
    expect(mhConflict.independentReportId).toBe('RPT-MH-004');
    expect(mhConflict.note.toLowerCase()).toContain('does not allege fraud');
  });

  it('maintains complete correction logs for multi-version amended/superseded report chains', () => {
    const log = buildCorrectionLog(dataset.reports);
    expect(log.length).toBeGreaterThanOrEqual(4);
    const unitFix = log.find((c) => c.revisedReportId === 'RPT-MH-003-V2');
    expect(unitFix.amendmentType).toBe('unit_correction');
    expect(unitFix.previousReportId).toBe('RPT-MH-003-V1');
    expect(unitFix.previousValueSummary).toContain('kN/m²');
    expect(unitFix.revisedValueSummary).toContain('MPa');

    const chainV2 = log.find((c) => c.revisedReportId === 'RPT-KA-002-V3');
    expect(chainV2.previousReportId).toBe('RPT-KA-002-V2');
    expect(chainV2.isCurrent).toBe(true);
  });

  it('supports filtering across department, jurisdiction, contractor (including prior), phase, and superseded toggle', () => {
    const activeOnly = filterReports(dataset.reports, {});
    const withSuperseded = filterReports(dataset.reports, { includeSuperseded: true });
    expect(withSuperseded.length).toBeGreaterThan(activeOnly.length);

    const pwdOnly = filterReports(dataset.reports, { departmentId: 'dept-pwd' });
    expect(pwdOnly.every((r) => r.departmentId === 'dept-pwd')).toBe(true);

    const contractorAProjects = filterProjects(dataset.projects, { contractorCode: 'CTR-MH-101' });
    expect(contractorAProjects.length).toBe(2);

    const priorContractorProjects = filterProjects(dataset.projects, { contractorCode: 'CTR-UP-105' });
    expect(priorContractorProjects.map((p) => p.id)).toEqual(['PRJ-UP-03']);

    const dlpProjects = filterProjects(dataset.projects, { projectPhase: 'defect_liability' });
    expect(dlpProjects.map((p) => p.id)).toEqual(['PRJ-KA-02']);

    const verifiedDefects = filterDefectNotices(dataset.defectNotices, {
      defectStatus: 'rectification_verified_by_authority',
    });
    expect(verifiedDefects.map((d) => d.id)).toEqual(['DEF-KA-01']);
  });

  it('computes jurisdiction-specific summaries accurately', () => {
    const mh = getJurisdictionSummary('jur-mh-pune', dataset);
    expect(mh.officialSourceUrl).toBe('https://pwd.maharashtra.gov.in/');
    expect(mh.projectCount).toBe(2);
    expect(mh.staleReportCount).toBe(0);

    const up = getJurisdictionSummary('jur-up-lko', dataset);
    expect(up.staleReportCount).toBeGreaterThan(0);

    expect(getJurisdictionSummary('jur-unknown', dataset)).toBeNull();
  });

  it('builds accessible chart descriptions and safe CSV exports containing disclaimers', () => {
    const charts = buildChartSummaries(dataset.reports, dataset.defectNotices, dataset.absentPeriods);
    expect(charts.disclosureOverview.description).toContain('disclosure gaps only');
    expect(charts.defectOverview.totalNotices).toBe(dataset.defectNotices.length);

    const reportCsv = exportReportsToCsv(dataset.reports.slice(0, 2), { referenceDate: '2026-12-26' });
    expect(reportCsv).toContain('do NOT replace certified civil engineering inspection');
    expect(reportCsv).toContain('Report ID');

    const defectCsv = exportDefectsToCsv(dataset.defectNotices.slice(0, 2), {
      referenceDate: '2026-12-26',
    });
    expect(defectCsv).toContain('Notice ID');
  });

  it('builds factual information request drafts and auto-redacts personal identifiers', () => {
    const draft = buildInformationRequestDraft({
      jurisdictionLabel: 'Maharashtra — Pune Division',
      departmentName: 'Public Works Department (PWD)',
      contractRef: 'PWD/MH/PN/2026/CW-041',
      projectTitle: 'Culvert Strengthening',
      milestoneRef: 'MS-03',
      issueType: 'unreadable_attachment',
      periodOrDocumentRef: 'RPT-MH-005',
      officialSourceUrl: 'https://pwd.maharashtra.gov.in/',
      additionalNotes: 'Please send notice to test@example.com or 9876543210.',
    });

    expect(draft.hasRedactions).toBe(true);
    expect(draft.draftText).toContain('PWD/MH/PN/2026/CW-041');
    expect(draft.draftText).toContain('[REDACTED_EMAIL]');
    expect(draft.draftText).toContain('[REDACTED_PHONE]');
    expect(draft.draftText).not.toContain('test@example.com');
    expect(draft.draftText).toContain('DRAFT FACTUAL INFORMATION REQUEST');
    expect(draft.draftText).toContain('do NOT replace certified civil engineering inspection');
  });
});
