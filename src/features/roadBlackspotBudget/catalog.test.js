import { describe, expect, it } from 'vitest';
import { filterRows, formatRupees, freshness, indexCatalog, officialSourceUrl, PROJECTS, RECORDS, SOURCES } from './catalog.js';
import { advanceDraft, createDraft, exportSummary, isDisputed, REQUIRED } from './workflow.js';

// Synthetic mutations exercise validation and are never published as official records.
describe('blackspot budget records', () => {
  it('indexes sourced records without treating estimates as spending', () => {
    const { rows, issues } = indexCatalog();
    expect(issues).toEqual([]);
    expect(rows).toHaveLength(6);
    expect(filterRows(rows, { jurisdiction: 'IN-KL' })).toHaveLength(1);
    expect(filterRows(rows, { jurisdiction: 'IN-KL', locality: 'Samba' })).toEqual([]);
    expect(filterRows(rows, { kind: 'expenditure' })).toEqual([]);
    expect(filterRows(rows, { jurisdiction: 'IN-JH', kind: 'financial-progress' })[0].rupees).toBe(546400);
    expect(filterRows(rows, { jurisdiction: 'IN-JH', kind: 'outcome' })[0].counts.physicalPercent).toBe(100);
    expect(formatRupees(921400000)).toBe('₹92,14,00,000');
    expect(formatRupees(null)).toBe('Unavailable');
  });

  it('rejects invalid or mixed physical progress values', () => {
    const outcome = RECORDS.find(r => r.id === 'koderma-outcome-v1');
    for (const counts of [{ physicalPercent: 101 }, { physicalPercent: -1 }, { physicalPercent: 50, identified: 1 }]) {
      expect(indexCatalog({ records: [{ ...outcome, counts }] }).rows).toEqual([]);
    }
  });

  it('rejects cross-jurisdiction, malformed dates, unsafe links and invalid amounts', () => {
    const changed = patch => indexCatalog({ projects: PROJECTS, sources: SOURCES, records: [{ ...RECORDS[0], ...patch }] });
    for (const patch of [{ jurisdiction: 'IN-KL' }, { date: '2025-02-29' }, { rupees: -1 }, { sourceId: 'missing' },
      { version: 2, supersedes: 'missing' }]) expect(changed(patch).rows).toHaveLength(0);
    expect(officialSourceUrl({ ...SOURCES[0], url: 'https://nhai.gov.in.evil.test/' })).toBe('');
    expect(officialSourceUrl({ ...SOURCES[0], url: 'https://user@nhai.gov.in/' })).toBe('');
  });

  it('deduplicates identical records and marks conflicting versions', () => {
    const duplicate = indexCatalog({ records: [RECORDS[0], { ...RECORDS[0] }] });
    expect(duplicate.rows).toHaveLength(1);
    expect(duplicate.issues.join()).toContain('Duplicate');
    const conflict = indexCatalog({ records: [RECORDS[0], { ...RECORDS[0], id: 'synthetic-conflict', rupees: 1 }] });
    expect(conflict.rows.every(row => row.conflicting)).toBe(true);
    const revision = indexCatalog({ records: [RECORDS[0], { ...RECORDS[0], id: 'synthetic-v2', version: 2, supersedes: RECORDS[0].id }] });
    expect(revision.rows).toHaveLength(2);
    expect(revision.rows.find(r => r.id === RECORDS[0].id).superseded).toBe(true);
    const branch = indexCatalog({ records: [RECORDS[0],
      { ...RECORDS[0], id: 'synthetic-v2', version: 2, supersedes: RECORDS[0].id },
      { ...RECORDS[0], id: 'synthetic-v2b', version: 2, supersedes: RECORDS[0].id, date: null }] });
    expect(branch.issues.join()).toContain('Multiple versions');
  });

  it('flags stale and future checks and preserves unknown publication dates', () => {
    expect(freshness('2026-12-29', '2027-03-29')).toBe('dated');
    expect(freshness('2026-12-29', '2027-03-30')).toBe('stale');
    expect(freshness('2027-01-01', '2026-12-29')).toBe('unverified');
    expect(SOURCES[1].published).toBeNull();
  });

  it('enforces sequential private preparation and withholds disputed figures in exports', () => {
    const draft = createDraft();
    expect(advanceDraft(draft, 'enquiry-prepared', '2026-12-29', '2026-12-29').error).toBeTruthy();
    expect(advanceDraft(draft, 'source-reviewed', '2026-12-30', '2026-12-29').error).toBeTruthy();
    const first = advanceDraft(draft, 'source-reviewed', '2026-12-28', '2026-12-29').draft;
    expect(advanceDraft(first, 'checklist-ready', '2026-12-29', '2026-12-29').error).toBeTruthy();
    const next = advanceDraft({ ...first, checked: [...REQUIRED] }, 'checklist-ready', '2026-12-29', '2026-12-29').draft;
    expect(advanceDraft(next, 'enquiry-prepared', '2026-12-27', '2026-12-29').error).toBeTruthy();
    const row = indexCatalog().rows.find(r => r.id === RECORDS[0].id);
    const review = { state: 'pending', reason: 'conflicting-value' };
    expect(isDisputed(row, review)).toBe(true);
    const summary = exportSummary(row, next, review);
    expect(summary.amount).toBeNull();
    expect(summary.source.url).toBeTruthy();
    expect(summary.preparation.history).toHaveLength(2);
  });
});
