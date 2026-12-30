import { describe, expect, it } from 'vitest';
import { INITIAL_CONTACTS, OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveRedactions,
  maskReferenceCode,
  redactReviewerText,
  safeOfficialDialHref,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateContactRecord,
  validateRegistryDataset,
  validateReviewSubmission,
} from './schema.js';

describe('emergencyControlRoomContactRegistry privacy helpers', () => {
  it('redacts personal staff details, mobile numbers, emails, landlines, and IDs', () => {
    const raw =
      'Nodal Officer: Ravi Kumar, call 9876543210 or 0674-2395398, email ravi@example.gov.in, badge EMP-44821, OTP 123456.';
    const { changed, redacted } = detectSensitiveRedactions(raw);
    expect(changed).toBe(true);
    expect(redacted).not.toContain('Ravi Kumar');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('0674-2395398');
    expect(redacted).not.toContain('ravi@example.gov.in');
    expect(redacted).not.toContain('EMP-44821');
    expect(redacted).not.toContain('123456');
  });

  it('masks notice reference codes and strips URL query strings/fragments', () => {
    expect(maskReferenceCode('DEOC-2026-9842')).toBe('••••9842');
    expect(maskReferenceCode('123')).toBe('••••');
    expect(
      safeOfficialUrl('https://ndma.gov.in/alerts?token=secret#top'),
    ).toBe('https://ndma.gov.in/alerts');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(redactReviewerText('<script>alert(1)</script>Checked portal.')).toBe(
      'Checked portal.',
    );
  });

  it('permits tel: links only for verified non-demo short or 1800 numbers', () => {
    expect(safeOfficialDialHref('112', { allowDial: true })).toBe('tel:112');
    expect(safeOfficialDialHref('1077', { allowDial: true })).toBe('tel:1077');
    expect(safeOfficialDialHref('1800-112-1234', { allowDial: true })).toBe(
      'tel:18001121234',
    );
    expect(safeOfficialDialHref('DEMO-1077-NEW', { allowDial: true })).toBe('');
    expect(safeOfficialDialHref('9876543210', { allowDial: true })).toBe('');
    expect(safeOfficialDialHref('112', { allowDial: false })).toBe('');
  });
});

describe('emergencyControlRoomContactRegistry schema validation', () => {
  it('validates the shipped catalog with zero source or contact errors', () => {
    const result = validateRegistryDataset({
      sources: OFFICIAL_SOURCES,
      contacts: INITIAL_CONTACTS,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.contactErrors).toEqual([]);
  });

  it('rejects invalid calendar dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('rejects demo dialable, superseded without target, and self-superseding records', () => {
    const base = {
      id: 'rec-1',
      officeKey: 'state:dist:deoc',
      officeName: 'Test DEOC',
      officeLevel: 'district',
      stateId: 'state',
      jurisdiction: 'District Test',
      status: 'superseded',
      dataKind: 'illustrative_demo',
      lastVerifiedAt: '2026-12-20',
      channels: {
        phone: { status: 'published', value: 'DEMO-1', allowDial: true },
        sms: { status: 'not_published', value: '', allowDial: false },
        web: { status: 'not_published', value: '', allowDial: false },
        accessible: { status: 'not_published', value: '', allowDial: false },
      },
      sourceIds: ['ndma-main'],
      supersededById: 'rec-1',
    };
    const res = validateContactRecord(
      base,
      new Set(['ndma-main']),
      new Set(['rec-1']),
    );
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).toContain('cannot supersede itself');
    expect(res.errors.join(' ')).toContain('allowDial to false');
    expect(res.errors.join(' ')).toContain('must not allow dialing');
  });

  it('requires no-test-call and privacy attestations on review submissions', () => {
    const invalid = validateReviewSubmission({
      contactId: 'demo-dist-a-deoc-current',
      action: 'mark_superseded',
      reviewerRole: 'District Registry Steward (Role)',
      observedDate: '2026-12-30',
      sourceUrl: 'javascript:bad()',
      summary: 'Short',
      replacementContactId: '',
      noTestCallConfirmed: false,
      privacyConfirmed: false,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.sourceUrl).toBeTruthy();
    expect(invalid.fieldErrors.replacementContactId).toBeTruthy();
    expect(invalid.fieldErrors.summary).toBeTruthy();
    expect(invalid.fieldErrors.noTestCallConfirmed).toBeTruthy();
    expect(invalid.fieldErrors.privacyConfirmed).toBeTruthy();

    const valid = validateReviewSubmission({
      contactId: 'demo-dist-a-deoc-current',
      action: 'confirm_unchanged',
      reviewerRole: 'District Registry Steward (Role)',
      observedDate: '2026-12-30',
      sourceUrl: 'https://ndma.gov.in/',
      summary: 'Checked official NDMA notice page; details match current record.',
      noTestCallConfirmed: true,
      privacyConfirmed: true,
    });
    expect(valid.valid).toBe(true);
  });
});
