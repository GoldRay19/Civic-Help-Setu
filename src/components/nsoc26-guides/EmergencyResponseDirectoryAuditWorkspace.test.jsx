import { describe, expect, it } from 'vitest';
import {
  auditDirectoryRecord, auditEmergencyDirectory, buildAuditCsv, buildAuditJson,
  duplicateKey, filterAuditRecords, inspectSourceUrl, isCalendarDate, normalizeAuditText,
  parseAuditImport, summarizeAudit, validateDirectoryDraft,
} from './emergencyDirectoryAuditEngine';

const valid = {
  id: 'a', service: 'District control room', category: 'Control room',
  jurisdiction: 'District A', authority: 'District disaster management office',
  source: 'https://district.gov.in/control-room', verifiedAt: '2026-12-01',
  reviewBy: '2027-01-15', status: 'published', notes: '',
};

describe('emergency directory audit engine', () => {
  it('validates strict calendar dates and rejects rollover dates', () => {
    expect(isCalendarDate('2026-12-30')).toBe(true);
    expect(isCalendarDate('2026-02-31')).toBe(false);
    expect(isCalendarDate('2026-2-03')).toBe(false);
    expect(isCalendarDate('not-a-date')).toBe(false);
  });
  it('normalizes Unicode and whitespace for stable matching', () => {
    expect(normalizeAuditText('  District   Office ')).toBe('district office');
    expect(normalizeAuditText('ＡＢＣ')).toBe('abc');
  });
  it('rejects non-HTTPS and credential-bearing source URLs', () => {
    expect(inspectSourceUrl('http://district.gov.in')).toMatchObject({ valid: false });
    expect(inspectSourceUrl('https://user:pass@district.gov.in')).toMatchObject({ valid: false });
    expect(inspectSourceUrl('not a URL')).toMatchObject({ valid: false });
    expect(inspectSourceUrl(valid.source).valid).toBe(true);
  });
  it('does not treat a syntactically valid HTTPS link as verified government ownership', () => {
    expect(inspectSourceUrl(valid.source).warning).toMatch(/confirm source ownership/);
  });
  it('flags missing source ownership, invalid dates and publication metadata', () => {
    const result = auditDirectoryRecord({ ...valid, authority: '', verifiedAt: '', reviewBy: '', source: 'http://bad.test' }, '2026-12-30');
    expect(result.quality).toBe('blocked');
    expect(result.findings.map((item) => item.code)).toEqual(expect.arrayContaining(['missing-authority', 'missing-verifiedAt', 'missing-reviewBy', 'invalid-source']));
  });
  it('flags stale verification, overdue review and future verification', () => {
    const stale = auditDirectoryRecord({ ...valid, verifiedAt: '2026-10-01', reviewBy: '2026-10-15' }, '2026-12-30');
    expect(stale.findings.map((item) => item.code)).toEqual(expect.arrayContaining(['stale-verification', 'review-overdue']));
    const future = auditDirectoryRecord({ ...valid, verifiedAt: '2027-01-01' }, '2026-12-30');
    expect(future.findings.map((item) => item.code)).toContain('future-verification');
  });
  it('flags invalid publication status and blocks incomplete published entries', () => {
    expect(auditDirectoryRecord({ ...valid, status: 'live-ish' }).findings.map((item) => item.code)).toContain('invalid-status');
    expect(auditDirectoryRecord({ ...valid, authority: '', status: 'published' }).findings.map((item) => item.code)).toContain('incomplete-publication');
  });
  it('detects duplicates across normalized service, authority and jurisdiction', () => {
    const result = auditEmergencyDirectory([valid, { ...valid, id: 'b', service: '  DISTRICT CONTROL ROOM ' }], '2026-12-30');
    expect(result[1].findings.map((item) => item.code)).toContain('possible-duplicate');
    expect(duplicateKey(valid)).toBe(duplicateKey({ ...valid, service: ' district control room ' }));
  });
  it('does not report empty placeholder records as duplicates', () => {
    const result = auditEmergencyDirectory([{ id: 'a' }, { id: 'b' }], '2026-12-30');
    expect(result[1].findings.map((item) => item.code)).not.toContain('possible-duplicate');
  });
  it('validates draft records before adding or updating them', () => {
    expect(validateDirectoryDraft(valid).valid).toBe(true);
    expect(validateDirectoryDraft({ ...valid, source: 'http://bad.test' }).valid).toBe(false);
    expect(validateDirectoryDraft({ ...valid, id: 'b' }, [valid]).warnings.map((item) => item.code)).toContain('possible-duplicate');
  });
  it('filters by query, quality, category and publication state', () => {
    const audited = auditEmergencyDirectory([valid, { ...valid, id: 'b', status: 'withdrawn', verifiedAt: '2026-10-01' }], '2026-12-30');
    expect(filterAuditRecords(audited, { status: 'withdrawn' })).toHaveLength(1);
    expect(filterAuditRecords(audited, { query: 'DISTRICT' })).toHaveLength(2);
    expect(filterAuditRecords(audited, { category: 'Shelter' })).toHaveLength(0);
  });
  it('summarizes blocked, stale, duplicate and overdue records', () => {
    const audited = auditEmergencyDirectory([valid, { ...valid, id: 'b', verifiedAt: '2026-01-01', reviewBy: '2026-01-02' }], '2026-12-30');
    const summary = summarizeAudit(audited);
    expect(summary.total).toBe(2);
    expect(summary.duplicates).toBe(1);
    expect(summary.stale).toBe(1);
    expect(summary.overdue).toBe(1);
  });
  it('protects CSV exports against spreadsheet formula injection', () => {
    const csv = buildAuditCsv([{ ...valid, service: '=HYPERLINK("bad")', findings: [] }]);
    expect(csv).toContain("'=HYPERLINK");
  });
  it('exports JSON with a versioned envelope', () => {
    const result = JSON.parse(buildAuditJson([valid]));
    expect(result.schemaVersion).toBe(1);
    expect(result.records).toHaveLength(1);
    expect(result.exportedAt).toBeTruthy();
  });
  it('validates imported JSON shape and size', () => {
    expect(parseAuditImport('not json').valid).toBe(false);
    expect(parseAuditImport(JSON.stringify({ wrong: [] })).valid).toBe(false);
    expect(parseAuditImport(JSON.stringify([{ id: 4, service: 'wrong type' }])).valid).toBe(false);
    expect(parseAuditImport(JSON.stringify([{ id: 'ok', service: 'Test' }])).valid).toBe(true);
    expect(parseAuditImport(JSON.stringify(Array.from({ length: 501 }, (_, index) => ({ id: String(index), service: 'Test' })))).valid).toBe(false);
  });
});
