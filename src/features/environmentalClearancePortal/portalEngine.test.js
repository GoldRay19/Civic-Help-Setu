import { describe, expect, it } from 'vitest';
import {
  CLEARANCE_RECORDS,
  EDITORIAL_EXPLANATIONS,
  PORTAL_REFERENCE_DATE,
} from './catalog.js';
import {
  assessOcrStatus,
  buildCitationExport,
  buildRevisionChain,
  detectDuplicateProjectNames,
  evaluateMissingReportPeriods,
  evaluateVerificationFreshness,
  extractReportCsv,
  filterClearanceRecords,
  filterConditions,
  getPublishableExplanation,
  neutralizeCsvCell,
  parseConditionReference,
  parseIsoDateUtc,
  sanitizeCatalogRecords,
  summarizeLinkHealth,
  validateClearanceRecord,
} from './portalEngine.js';

describe('environmentalClearancePortal engine', () => {
  it('parses structured and partial condition references safely', () => {
    const full = parseConditionReference('EC-DEMO-MH-2024-0192 | Vol I | Sec 3.1 | Cond 4');
    expect(full.isValid).toBe(true);
    expect(full.clearanceId).toBe('EC-DEMO-MH-2024-0192');
    expect(full.volume).toBe('Vol I');
    expect(full.section).toBe('Sec 3.1');
    expect(full.item).toBe('Cond 4');

    const empty = parseConditionReference('   ');
    expect(empty.isValid).toBe(false);
    expect(empty.clearanceId).toBeNull();

    const single = parseConditionReference('Unstructured note');
    expect(single.isValid).toBe(false);
    expect(single.clearanceId).toBe('Unstructured note');
  });

  it('validates catalog records for provenance, HTTPS host safety, and editorial separation', () => {
    CLEARANCE_RECORDS.forEach((rec) => {
      const result = validateClearanceRecord(rec);
      expect(result.isValid, `${rec.id}: ${result.errors.join('; ')}`).toBe(true);
    });

    const bad = validateClearanceRecord({
      id: 'BAD-1',
      projectName: 'Bad Record',
      jurisdiction: '',
      authority: 'Test',
      sourceUrl: 'http://evil.example.com',
      approvalDate: '2025-02-30',
      conditions: [{ conditionId: 'C1', plainLanguageSummary: 'Should not be embedded' }],
    });
    expect(bad.isValid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('handles exact date boundaries for verification freshness (0, 90, 91, 180, 181, future, invalid)', () => {
    expect(parseIsoDateUtc('2026-02-29')).toBeNull();
    expect(evaluateVerificationFreshness('2026-12-27', '2026-12-27').status).toBe('fresh');
    expect(evaluateVerificationFreshness('2026-09-28', '2026-12-27').status).toBe('fresh'); // 90 days
    expect(evaluateVerificationFreshness('2026-09-27', '2026-12-27').status).toBe('aging'); // 91 days
    expect(evaluateVerificationFreshness('2026-06-30', '2026-12-27').status).toBe('aging'); // 180 days
    expect(evaluateVerificationFreshness('2026-06-29', '2026-12-27').status).toBe('stale'); // 181 days
    expect(evaluateVerificationFreshness('2027-01-01', '2026-12-27').status).toBe('unknown');
    expect(evaluateVerificationFreshness(null, '2026-12-27').status).toBe('unknown');
  });

  it('detects duplicate project names so distinct clearances stay separate', () => {
    const duplicates = detectDuplicateProjectNames(CLEARANCE_RECORDS);
    expect(duplicates.length).toBe(1);
    expect(duplicates[0].entries.map((e) => e.id).sort()).toEqual([
      'EC-DEMO-KA-2023-0844',
      'EC-DEMO-MH-2024-0192',
    ]);
  });

  it('filters clearances by authority, jurisdiction, theme, record kind, date range, and demo flag', () => {
    const safe = sanitizeCatalogRecords(CLEARANCE_RECORDS);

    expect(filterClearanceRecords(safe, { includeDemos: false }).every((r) => !r.isIllustrativeDemo)).toBe(true);
    expect(filterClearanceRecords(safe, { state: 'Karnataka' }).map((r) => r.id).sort()).toEqual([
      'EC-DEMO-KA-2023-0844',
      'EC-DEMO-KA-2026-1102',
    ]);
    expect(filterClearanceRecords(safe, { theme: 'rehabilitation' }).map((r) => r.id)).toEqual([
      'EC-DEMO-MH-2024-0192',
      'EC-REF-PARIVESH-001',
    ]);
    expect(filterClearanceRecords(safe, { recordKind: 'compliance_submission' }).map((r) => r.id)).toEqual([
      'EC-DEMO-MH-2024-0192',
    ]);
    expect(
      filterClearanceRecords(safe, {
        fromDate: '2026-01-01',
        toDate: '2026-12-31',
      }).map((r) => r.id),
    ).toEqual(['EC-DEMO-KA-2026-1102']);
    expect(
      filterClearanceRecords(safe, {
        freshness: 'stale',
        referenceDate: PORTAL_REFERENCE_DATE,
      }).map((r) => r.id),
    ).toEqual(['EC-DEMO-TN-2022-0411']);
  });

  it('filters conditions by theme, record kind, volume, and schedule presence', () => {
    const mh = CLEARANCE_RECORDS.find((r) => r.id === 'EC-DEMO-MH-2024-0192');
    expect(filterConditions(mh.conditions, { theme: 'air' }).map((c) => c.conditionId)).toEqual([
      'COND-MH-02',
    ]);
    expect(
      filterConditions(mh.conditions, { recordKind: 'inspection_observation' }).map(
        (c) => c.conditionId,
      ),
    ).toEqual(['COND-MH-04']);
    expect(filterConditions(mh.conditions, { volumeId: 'VOL-MH-2' }).map((c) => c.conditionId)).toEqual([
      'COND-MH-03',
    ]);
    expect(filterConditions(mh.conditions, { scheduleOnly: true }).map((c) => c.conditionId)).toEqual([
      'COND-MH-01',
      'COND-MH-02',
    ]);
  });

  it('orders revision chains and marks superseded approvals explicitly', () => {
    const mh = CLEARANCE_RECORDS.find((r) => r.id === 'EC-DEMO-MH-2024-0192');
    const mhChain = buildRevisionChain(mh);
    expect(mhChain.isSuperseded).toBe(false);
    expect(mhChain.entries.map((e) => e.type)).toEqual([
      'original',
      'addendum',
      'amendment',
      'extension',
    ]);

    const oldKa = CLEARANCE_RECORDS.find((r) => r.id === 'EC-DEMO-KA-2023-0844');
    const oldKaChain = buildRevisionChain(oldKa);
    expect(oldKaChain.isSuperseded).toBe(true);
    expect(oldKaChain.supersededById).toBe('EC-DEMO-KA-2026-1102');
  });

  it('flags missing report periods neutrally only when official schedule is stated', () => {
    const mh = CLEARANCE_RECORDS.find((r) => r.id === 'EC-DEMO-MH-2024-0192');
    const mhEval = evaluateMissingReportPeriods(mh, PORTAL_REFERENCE_DATE);
    expect(mhEval.status).toBe('missing_located');
    expect(mhEval.missingPeriods.map((p) => p.periodId)).toEqual(['2025-H2', '2026-H2']);
    expect(mhEval.missingPeriods[0].neutralStatus).toContain('does not establish non-compliance');

    const ref = CLEARANCE_RECORDS.find((r) => r.id === 'EC-REF-PARIVESH-001');
    const refEval = evaluateMissingReportPeriods(ref, PORTAL_REFERENCE_DATE);
    expect(refEval.status).toBe('not_stated');
    expect(refEval.missingPeriods).toEqual([]);
  });

  it('gates editorial plain-language explanations behind approval metadata', () => {
    const approved = getPublishableExplanation('COND-MH-01', EDITORIAL_EXPLANATIONS);
    expect(approved.isPublished).toBe(true);
    expect(approved.summary).toBeTruthy();

    const pending = getPublishableExplanation('COND-MH-02', EDITORIAL_EXPLANATIONS);
    expect(pending.isPublished).toBe(false);
    expect(pending.summary).toBeNull();

    const rejected = getPublishableExplanation('COND-MH-05', EDITORIAL_EXPLANATIONS);
    expect(rejected.isPublished).toBe(false);
    expect(rejected.gateMessage).toContain('rejected');

    const overridden = getPublishableExplanation('COND-MH-02', EDITORIAL_EXPLANATIONS, {
      'EXP-MH-02': {
        reviewStatus: 'approved',
        reviewerRole: 'Lead Editor',
        reviewedDate: '2026-12-27',
      },
    });
    expect(overridden.isPublished).toBe(true);
    expect(overridden.reviewerRole).toBe('Lead Editor');
  });

  it('classifies OCR confidence bands and summarizes multi-volume broken links', () => {
    const mh = CLEARANCE_RECORDS.find((r) => r.id === 'EC-DEMO-MH-2024-0192');
    expect(assessOcrStatus(mh.volumes[0]).band).toBe('native');
    expect(assessOcrStatus(mh.volumes[1]).band).toBe('medium');
    expect(assessOcrStatus(mh.volumes[2]).band).toBe('low');
    expect(assessOcrStatus({ ocr: { isScanned: true, confidenceScore: null } }).band).toBe('unknown');

    const health = summarizeLinkHealth(mh);
    expect(health.counts).toEqual({ ok: 1, broken: 1, timeout: 1, unverified: 0, total: 3 });
    expect(health.hasIssues).toBe(true);

    const flagged = summarizeLinkHealth(mh, [
      { clearanceId: mh.id, volumeId: 'VOL-MH-1' },
    ]);
    expect(flagged.counts.broken).toBe(2);
  });

  it('exports safe citations without leaking raw coordinates and neutralizes CSV formulas', () => {
    const mh = CLEARANCE_RECORDS.find((r) => r.id === 'EC-DEMO-MH-2024-0192');
    const txt = buildCitationExport(mh, 'text');
    const bib = buildCitationExport(mh, 'bibtex');
    const ris = buildCitationExport(mh, 'ris');
    const json = JSON.parse(buildCitationExport(mh, 'json'));

    expect(txt).not.toContain('17.659932');
    expect(txt).toContain('Basin Grid MH-SOL-17');
    expect(bib).toContain('@techreport{');
    expect(ris).toContain('TY  - RPRT');
    expect(json.coordinates.isGeneralized).toBe(true);

    expect(neutralizeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    const csv = extractReportCsv([mh]);
    expect(csv).toContain('EC-DEMO-MH-2024-0192');
    expect(csv).not.toContain('17.659932');
  });
});
