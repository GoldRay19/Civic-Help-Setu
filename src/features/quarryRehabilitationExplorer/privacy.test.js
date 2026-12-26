import { describe, it, expect } from 'vitest';
import {
  findSensitiveFieldKeys,
  redactSensitiveText,
  sanitizeExportCell,
  stripOperationalAndPersonalFields,
  validateOfficialUrl,
} from './privacy.js';
import { clearExplorerPreferences, loadExplorerPreferences, saveExplorerPreferences } from './storage.js';

describe('quarry privacy & operational-safety guards (#6224)', () => {
  it('redacts emails, phones, IDs, gate codes, exact GPS coordinates, and magazine locations', () => {
    const raw =
      'Reach ops@example.com or 9876543210, ID 1234 5678 9012, PAN ABCDE1234F. Gate code: 8821#. Coords 18.520412, 73.856743. Explosive magazine: behind north shed.';
    const res = redactSensitiveText(raw);

    expect(res.wasRedacted).toBe(true);
    expect(res.redacted).not.toContain('ops@example.com');
    expect(res.redacted).not.toContain('9876543210');
    expect(res.redacted).not.toContain('1234 5678 9012');
    expect(res.redacted).not.toContain('ABCDE1234F');
    expect(res.redacted).not.toContain('8821#');
    expect(res.redacted).not.toContain('18.520412');
    expect(res.redacted).not.toContain('behind north shed');
    expect(res.flags).toEqual(
      expect.arrayContaining([
        'email',
        'phone',
        'aadhaar',
        'pan',
        'gateOrAccessCode',
        'exactCoordinates',
        'magazineLocation',
      ])
    );
  });

  it('strips operationally sensitive keys recursively and detects them prior to stripping', () => {
    const record = {
      id: 'qr-test',
      gateCode: '1234',
      contractorPrivatePhone: '9876543210',
      nested: {
        exactAccessCoordinates: '18.520412, 73.856743',
        note: 'Keybox code: 7744 on east post',
      },
      safeField: 'Public summary',
    };

    const detected = findSensitiveFieldKeys(record);
    expect(detected).toEqual(
      expect.arrayContaining(['gateCode', 'contractorPrivatePhone', 'nested.exactAccessCoordinates'])
    );

    const cleaned = stripOperationalAndPersonalFields(record);
    expect(cleaned.gateCode).toBeUndefined();
    expect(cleaned.contractorPrivatePhone).toBeUndefined();
    expect(cleaned.nested.exactAccessCoordinates).toBeUndefined();
    expect(cleaned.nested.note).toContain('[REDACTED_SITE_ACCESS]');
    expect(cleaned.safeField).toBe('Public summary');
    expect(findSensitiveFieldKeys(cleaned)).toEqual([]);
  });

  it('allows only http/https official URLs and rejects unsafe schemes', () => {
    expect(validateOfficialUrl('https://mining-portal.example.gov.in/doc.pdf')).toBe(
      'https://mining-portal.example.gov.in/doc.pdf'
    );
    expect(validateOfficialUrl('http://example.gov.in/list')).toBe('http://example.gov.in/list');
    expect(validateOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(validateOfficialUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(validateOfficialUrl('ftp://example.com/file')).toBeNull();
    expect(validateOfficialUrl('not-a-url')).toBeNull();
    expect(validateOfficialUrl('')).toBeNull();
  });

  it('neutralizes CSV spreadsheet formula injection and redacts text', () => {
    expect(sanitizeExportCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeExportCell('+123')).toBe("'+123");
    expect(sanitizeExportCell('@HYPERLINK("x")')).toBe("'@HYPERLINK(\"x\")");
    expect(sanitizeExportCell('Email ops@example.com')).toBe('Email [REDACTED_EMAIL]');
  });

  it('handles local preferences safely with automatic redaction and clearing', () => {
    const map = new Map();
    const mockStorage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };

    const saved = saveExplorerPreferences(
      {
        bookmarkedPermitRefs: ['DEMO/MQ/A-2019/0412', 'DEMO/MQ/A-2019/0412'],
        preferredDistrict: 'Raigad (Demo)',
        preparationNote: 'Check gate code: 5511 and email test@example.com',
      },
      mockStorage
    );

    expect(saved.wasRedacted).toBe(true);
    expect(saved.preferences.bookmarkedPermitRefs).toEqual(['DEMO/MQ/A-2019/0412']);
    expect(saved.preferences.preparationNote).not.toContain('5511');
    expect(saved.preferences.preparationNote).not.toContain('test@example.com');

    const loaded = loadExplorerPreferences(mockStorage);
    expect(loaded.preferredDistrict).toBe('Raigad (Demo)');

    const cleared = clearExplorerPreferences(mockStorage);
    expect(cleared.bookmarkedPermitRefs).toEqual([]);
    expect(cleared.preparationNote).toBe('');
  });
});
