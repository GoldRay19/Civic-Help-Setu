import { describe, expect, it } from 'vitest';
import { ENDOWMENT_RECORDS, GLOSSARY_TERMS } from './dataset.js';
import {
  buildSummaryStats,
  collectEditorialReviewQueue,
  collectProvenanceLog,
  compareNoticeVersions,
  deriveFacets,
  filterGlossaryTerms,
  filterRecords,
  getDocumentedBeneficiaryFacilities,
} from './explorerEngine.js';

describe('explorerEngine (#6221)', () => {
  it('derives facets across multiple authorities and districts', () => {
    const facets = deriveFacets(ENDOWMENT_RECORDS);
    expect(facets.jurisdictions).toEqual(
      expect.arrayContaining(['Maharashtra', 'Tamil Nadu', 'Karnataka', 'Uttar Pradesh', 'Andhra Pradesh'])
    );
    expect(facets.authorities.length).toBe(5);
    expect(facets.districts).toContain('Pune');
    expect(facets.districts).toContain('Madurai');
  });

  it('filters by authority, district, search query, and quality flags', () => {
    expect(filterRecords(ENDOWMENT_RECORDS, { district: 'Pune' })).toHaveLength(1);
    expect(filterRecords(ENDOWMENT_RECORDS, { authorityCode: 'TN-HRCE' })).toHaveLength(1);
    expect(filterRecords(ENDOWMENT_RECORDS, { search: 'WQF-LKO-PLT-089' })).toHaveLength(1);
    expect(filterRecords(ENDOWMENT_RECORDS, { flagFilter: 'stale' }).map((r) => r.id)).toContain('END-KA-MYS-2026-003');
    expect(filterRecords(ENDOWMENT_RECORDS, { flagFilter: 'conflicts' }).map((r) => r.id)).toContain('END-UP-LKO-2026-021');
    expect(filterRecords(ENDOWMENT_RECORDS, { flagFilter: 'missing_attachments' }).length).toBeGreaterThanOrEqual(3);
    expect(filterRecords(ENDOWMENT_RECORDS, { flagFilter: 'revised' }).length).toBeGreaterThanOrEqual(3);
    expect(filterRecords(ENDOWMENT_RECORDS, { status: 'withdrawn' }).map((r) => r.id)).toEqual(['END-TN-MDU-2026-009']);
  });

  it('compares notice versions and computes effective-date shifts for revised & withdrawn tenders', () => {
    const mh = ENDOWMENT_RECORDS.find((r) => r.id === 'END-MH-PUN-2026-014');
    const diff = compareNoticeVersions(mh, 'v1', 'v3');
    expect(diff.valid).toBe(true);
    expect(diff.sameVersion).toBe(false);
    expect(diff.effectiveDateShiftDays).toBe(32);
    expect(diff.changedCount).toBeGreaterThanOrEqual(5);
    expect(diff.diffs.find((d) => d.field === 'tenureYears')).toMatchObject({ before: 3, after: 5, changed: true });

    const tn = ENDOWMENT_RECORDS.find((r) => r.id === 'END-TN-MDU-2026-009');
    const tnDiff = compareNoticeVersions(tn, 'v1', 'v2');
    expect(tnDiff.diffs.find((d) => d.field === 'status')).toMatchObject({ before: 'open', after: 'withdrawn', changed: true });

    expect(compareNoticeVersions({ versions: [] }).valid).toBe(false);
  });

  it('gates beneficiary facilities to documented disclosures only', () => {
    const tn = ENDOWMENT_RECORDS.find((r) => r.id === 'END-TN-MDU-2026-009');
    const ka = ENDOWMENT_RECORDS.find((r) => r.id === 'END-KA-MYS-2026-003');
    expect(getDocumentedBeneficiaryFacilities(tn).documented).toBe(true);
    expect(getDocumentedBeneficiaryFacilities(tn).facilities.length).toBe(2);
    expect(getDocumentedBeneficiaryFacilities(ka).documented).toBe(false);
    expect(getDocumentedBeneficiaryFacilities(ka).facilities).toEqual([]);
  });

  it('builds editorial review queue and flattens provenance log cleanly', () => {
    const queue = collectEditorialReviewQueue(ENDOWMENT_RECORDS);
    const types = new Set(queue.map((i) => i.type));
    expect(types.has('missing_attachment')).toBe(true);
    expect(types.has('source_conflict')).toBe(true);
    expect(types.has('stale_record')).toBe(true);
    expect(types.has('translation_review')).toBe(true);

    const allProv = collectProvenanceLog(ENDOWMENT_RECORDS);
    expect(allProv.length).toBeGreaterThanOrEqual(6);
    const deadlineProv = collectProvenanceLog(ENDOWMENT_RECORDS, { search: 'bidDeadlineDate' });
    expect(deadlineProv.length).toBeGreaterThanOrEqual(2);
  });

  it('filters multilingual glossary terms and computes KPI summary stats', () => {
    expect(filterGlossaryTerms(GLOSSARY_TERMS, 'EMD').map((t) => t.id)).toEqual(
      expect.arrayContaining(['corrigendum', 'emd'])
    );
    expect(filterGlossaryTerms(GLOSSARY_TERMS, 'Earnest Money')).toHaveLength(1);
    expect(filterGlossaryTerms(GLOSSARY_TERMS, 'शुद्धिपत्र')).toHaveLength(1);
    expect(filterGlossaryTerms(GLOSSARY_TERMS, '')).toHaveLength(GLOSSARY_TERMS.length);

    const stats = buildSummaryStats(ENDOWMENT_RECORDS);
    expect(stats.totalNotices).toBe(5);
    expect(stats.authoritiesCount).toBe(5);
    expect(stats.withdrawnCount).toBe(1);
    expect(stats.conflictCount).toBe(1);
    expect(stats.staleOrAgingCount).toBe(1);
  });
});
