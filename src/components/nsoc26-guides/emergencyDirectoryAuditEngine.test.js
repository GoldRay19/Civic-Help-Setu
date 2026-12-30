import { describe, expect, it } from 'vitest';
import {
  auditDirectoryRecord, auditEmergencyDirectory, buildAuditCsv, buildAuditJson,
  csvCell, filterAuditRecords, inspectSourceUrl, isCalendarDate, parseAuditImport,
  summarizeAudit, validateDirectoryDraft,
} from './emergencyDirectoryAuditEngine';

const base = {
  id: 'record-1', service: 'District control room', category: 'Control room',
  jurisdiction: 'Example district', authority: 'District authority',
  source: 'https://example.gov.in/control-room', verifiedAt: '2026-12-01',
  reviewBy: '2027-01-01', status: 'published', notes: 'Synthetic test record',
};

describe('emergency directory audit engine', () => {
  it.each(['2026-01-01', '2024-02-29', '2000-02-29'])('accepts valid calendar date %s', (date) => {
    expect(isCalendarDate(date)).toBe(true);
  });
  it.each(['2026-02-29', '2026-04-31', '2026-13-01', '2026-1-01', ''])('rejects invalid calendar date %s', (date) => {
    expect(isCalendarDate(date)).toBe(false);
  });
  it.each(['https://example.gov.in/a', 'https://district.example.in/notice'])('accepts public HTTPS source %s', (url) => {
    expect(inspectSourceUrl(url).valid).toBe(true);
  });
  it.each(['http://example.gov.in', 'javascript:alert(1)', 'https://user:pass@example.gov.in', 'not a URL'])('rejects unsafe source %s', (url) => {
    expect(inspectSourceUrl(url).valid).toBe(false);
  });
  it('marks a complete current record as reviewed', () => {
    expect(auditDirectoryRecord(base, '2026-12-10').quality).toBe('reviewed');
  });
  it('blocks published records missing required ownership or source fields', () => {
    const result = auditDirectoryRecord({ ...base, authority: '' }, '2026-12-10');
    expect(result.quality).toBe('blocked');
    expect(result.findings.some((item) => item.code === 'missing-authority')).toBe(true);
  });
  it('treats incomplete draft records as warnings rather than publication-ready records', () => {
    const result = auditDirectoryRecord({ ...base, status: 'draft', source: '', authority: '' }, '2026-12-10');
    expect(result.quality).not.toBe('reviewed');
    expect(result.findings.every((item) => item.severity !== 'error' || item.code === 'invalid-status')).toBe(true);
  });
  it('flags future verification dates and overdue review dates', () => {
    const result = auditDirectoryRecord({ ...base, verifiedAt: '2026-12-20', reviewBy: '2026-12-01' }, '2026-12-10');
    expect(result.findings.map((item) => item.code)).toContain('future-verification');
    expect(result.findings.map((item) => item.code)).toContain('review-overdue');
  });
  it('flags stale verification with a configurable age threshold', () => {
    const result = auditDirectoryRecord({ ...base, verifiedAt: '2026-10-01' }, '2026-12-10', { maxAgeDays: 30 });
    expect(result.findings.map((item) => item.code)).toContain('stale-verification');
  });
  it('detects duplicates without silently deleting either record', () => {
    const result = auditEmergencyDirectory([base, { ...base, id: 'record-2' }], '2026-12-10');
    expect(result).toHaveLength(2);
    expect(result[1].findings.some((item) => item.code === 'possible-duplicate')).toBe(true);
  });
  it('validates drafts and reports duplicate warnings separately from blocking errors', () => {
    const duplicate = validateDirectoryDraft({ ...base, id: 'record-2' }, [base], '2026-12-10');
    expect(duplicate.valid).toBe(true);
    expect(duplicate.warnings.some((item) => item.code === 'possible-duplicate')).toBe(true);
    const invalid = validateDirectoryDraft({ ...base, source: 'http://unsafe.example' }, [], '2026-12-10');
    expect(invalid.valid).toBe(false);
  });
  it('summarizes blocked, review, duplicate, overdue and stale counts', () => {
    const audited = auditEmergencyDirectory([
      base,
      { ...base, id: 'stale', verifiedAt: '2026-01-01' },
      { ...base, id: 'missing', authority: '' },
      { ...base, id: 'duplicate' },
    ], '2026-12-10');
    const summary = summarizeAudit(audited);
    expect(summary.total).toBe(4);
    expect(summary.blocked).toBeGreaterThanOrEqual(1);
    expect(summary.duplicates).toBeGreaterThanOrEqual(1);
    expect(summary.stale).toBeGreaterThanOrEqual(1);
  });
  it('filters by free text, category, quality and publication status', () => {
    const records = auditEmergencyDirectory([base, { ...base, id: 'other', service: 'Shelter', category: 'Shelter', status: 'draft' }], '2026-12-10');
    expect(filterAuditRecords(records, { query: 'control' })).toHaveLength(1);
    expect(filterAuditRecords(records, { category: 'Shelter' })).toHaveLength(1);
    expect(filterAuditRecords(records, { status: 'draft' })).toHaveLength(1);
    expect(filterAuditRecords(records, { quality: 'reviewed' }).length).toBeGreaterThanOrEqual(1);
  });
  it('quotes CSV cells and neutralizes spreadsheet formula prefixes', () => {
    expect(csvCell('plain text')).toBe('"plain text"');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('=SUM(A1:A2)')).toContain("'=SUM");
    expect(csvCell('line one\nline two')).not.toContain('\n');
  });
  it('exports audit findings in CSV and versioned JSON', () => {
    const records = auditEmergencyDirectory([base], '2026-12-10');
    expect(buildAuditCsv(records)).toContain('service,category');
    const parsed = JSON.parse(buildAuditJson(records));
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.records).toHaveLength(1);
  });
  it('rejects malformed imports, invalid shapes and oversized batches', () => {
    expect(parseAuditImport('{bad').valid).toBe(false);
    expect(parseAuditImport(JSON.stringify({ records: 'wrong' })).valid).toBe(false);
    expect(parseAuditImport(JSON.stringify([{ id: 2, service: 'Missing string id' }])).valid).toBe(false);
    const tooMany = Array.from({ length: 501 }, (_, index) => ({ id: String(index), service: 'Service' }));
    expect(parseAuditImport(JSON.stringify(tooMany)).valid).toBe(false);
  });
  it('accepts supported import shape and strips computed audit fields', () => {
    const result = parseAuditImport(JSON.stringify({ records: [{ ...base, findings: ['stale'], quality: 'reviewed' }] }));
    expect(result.valid).toBe(true);
    expect(result.records[0].findings).toBeUndefined();
    expect(result.records[0].quality).toBeUndefined();
  });
  it('keeps test records synthetic and avoids claiming a live feed', () => {
    expect(base.source).toContain('example.gov.in');
    expect(base.notes).toMatch(/Synthetic/);
  });
});
