import { describe, it, expect } from 'vitest';
import {
  buildComparisonCsv,
  buildPlainTextNoticeSummary,
  buildSafeNoticeExport,
  findForbiddenPrivateKeys,
  redactSensitiveText,
  sanitizeCsvCell,
  stripForbiddenPrivateKeys,
} from './privacy.js';
import { getEstateCatalog } from './catalog.js';
import { buildComparisonRows, enrichCatalog } from './engine.js';

describe('privacy safeguards and safe exporters', () => {
  it('detects forbidden private applicant and allottee fields recursively', () => {
    const findings = findForbiddenPrivateKeys({
      sourceRecord: {
        name: 'Test Estate',
        nested: [{ applicantName: 'Private Person', gstin: '27ABCDE1234F1Z5' }],
      },
      allotteeEmail: 'secret@example.com',
    });
    expect(findings).toContain('sourceRecord.nested[0].applicantName');
    expect(findings).toContain('sourceRecord.nested[0].gstin');
    expect(findings).toContain('allotteeEmail');
  });

  it('redacts PAN, GSTIN, Aadhaar, email, phone, and bearer tokens from text', () => {
    const input =
      'PAN ABCDE1234F GSTIN 27ABCDE1234F1Z5 Aadhaar 1234 5678 9012 Email test@example.org Phone +91 9876543210 Bearer abc.def.ghi';
    const clean = redactSensitiveText(input);
    expect(clean).toContain('[REDACTED-PAN]');
    expect(clean).toContain('[REDACTED-GSTIN]');
    expect(clean).toContain('[REDACTED-AADHAAR]');
    expect(clean).toContain('[REDACTED-EMAIL]');
    expect(clean).toContain('[REDACTED-PHONE]');
    expect(clean).toContain('Bearer [REDACTED-TOKEN]');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('9876543210');
  });

  it('strips forbidden keys during safe JSON export', () => {
    const safe = buildSafeNoticeExport(
      {
        name: 'Public Estate',
        applicantPhone: '9876543210',
        note: 'Contact person@example.com',
      },
      { areaUnit: 'acre', asOfDate: '2026-12-26' }
    );
    expect(safe.records.name).toBe('Public Estate');
    expect(safe.records.applicantPhone).toBeUndefined();
    expect(safe.records.note).toContain('[REDACTED-EMAIL]');
    expect(safe.selectedAreaUnit).toBe('acre');
    expect(safe.disclaimer).toMatch(/Does not contain applicant or allottee records/i);
  });

  it('neutralizes CSV spreadsheet formula injection (CWE-1236)', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(sanitizeCsvCell('-dangerous')).toBe('"\'-dangerous"');
    expect(sanitizeCsvCell('Normal text')).toBe('"Normal text"');
  });

  it('generates clean CSV comparison and plain-text notice summaries with zero forbidden keys', () => {
    const catalog = getEstateCatalog();
    catalog.forEach((estate) => {
      expect(findForbiddenPrivateKeys(estate)).toEqual([]);
    });

    const enriched = enrichCatalog(catalog, { asOfDate: '2026-12-26', areaUnit: 'acre' });
    const rows = buildComparisonRows(enriched, ['ind-mh-supa-parner', 'ind-ka-harohalli-revised'], 'acre');
    const csv = buildComparisonCsv(rows, 'acre');
    expect(csv).toContain('Plot Size Range (acre)');
    expect(csv).toContain('Water Status');
    expect(csv).toContain('Waste / CETP Status');

    const txt = buildPlainTextNoticeSummary(enriched[0], { asOfDate: '2026-12-26', areaUnit: 'sqm' });
    expect(txt).toContain('PUBLIC INDUSTRIAL ESTATE NOTICE SUMMARY');
    expect(txt).toContain('INFRASTRUCTURE STATUS (SEPARATED)');
    expect(txt).toContain('GRIEVANCE CHANNELS');
    expect(txt).toContain('Last Verified Date:');
  });

  it('strips circular references safely without throwing', () => {
    const obj = { a: 1 };
    obj.self = obj;
    const stripped = stripForbiddenPrivateKeys(obj);
    expect(stripped.a).toBe(1);
    expect(stripped.self).toBeNull();
  });
});
