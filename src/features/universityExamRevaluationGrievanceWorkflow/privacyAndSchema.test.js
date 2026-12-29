import { describe, expect, it } from 'vitest';
import { csvSafeCell, maskReference, redactExamText, safeHttpsUrl } from './privacy.js';
import {
  isValidHttpsUrl,
  isValidIsoDate,
  validateAdminOverride,
  validateFollowUpEntry,
} from './schema.js';
import { loadWorkflowState, saveWorkflowState } from './storage.js';

describe('universityExamRevaluationGrievanceWorkflow privacy, schema, and storage', () => {
  it('redacts exam IDs, credentials, Aadhaar, IFSC, UPI, bank numbers, emails, and phones', () => {
    const sample =
      'Roll no: 24CS10982, Hall ticket: HT998877, PRN: PRN2026001, OTP: 654321, Aadhaar 2345 6789 0123, IFSC SBIN0001234, alice@oksbi, account no 123456789012, email test@example.org, +91 9876543210 <script>alert(1)</script>';
    const redacted = redactExamText(sample);
    expect(redacted).not.toContain('24CS10982');
    expect(redacted).not.toContain('HT998877');
    expect(redacted).not.toContain('PRN2026001');
    expect(redacted).not.toContain('654321');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('alice@oksbi');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('<script>');
  });

  it('enforces HTTPS-only URLs and rejects unsafe schemes or embedded credentials', () => {
    expect(safeHttpsUrl('https://exam.du.ac.in/exam/revaluation')).toBe(
      'https://exam.du.ac.in/exam/revaluation',
    );
    expect(safeHttpsUrl('http://exam.du.ac.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('data:text/html,<script>1</script>')).toBe('');
    expect(safeHttpsUrl('https://user:pass@exam.du.ac.in/')).toBe('');
    expect(isValidHttpsUrl('https://localhost')).toBe(false);
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(csvSafeCell('=2+3')).toBe(`"'=2+3"`);
    expect(csvSafeCell('+cmd')).toBe(`"'+cmd"`);
    expect(csvSafeCell('-100')).toBe(`"'-100"`);
    expect(csvSafeCell('@IMPORTXML()')).toBe(`"'@IMPORTXML()"`);
    expect(csvSafeCell('safe text')).toBe('"safe text"');
  });

  it('masks references safely', () => {
    expect(maskReference('1234')).toBe('****');
    expect(maskReference('EXAM2026999')).toBe('********999');
  });

  it('validates real Gregorian ISO dates and rejects invalid ones', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('validates follow-up entries and admin overrides strictly', () => {
    const badLog = validateFollowUpEntry({
      date: '2026-02-31',
      channel: 'x',
      outcome: 'bad',
      summary: 'hi',
    });
    expect(badLog.valid).toBe(false);
    expect(badLog.errors.date).toBeTruthy();
    expect(badLog.errors.channel).toBeTruthy();
    expect(badLog.errors.outcome).toBeTruthy();
    expect(badLog.errors.summary).toBeTruthy();

    const badOverride = validateAdminOverride({
      sourceId: 'src-du-reval',
      dataStatus: 'verified',
      url: 'http://exam.du.ac.in/',
      lastVerifiedDate: '2026-02-30',
      expiresOn: 'bad-date',
      changeNote: 'ok',
    });
    expect(badOverride.valid).toBe(false);
    expect(badOverride.errors.url).toBeTruthy();
    expect(badOverride.errors.lastVerifiedDate).toBeTruthy();
    expect(badOverride.errors.expiresOn).toBeTruthy();
    expect(badOverride.errors.changeNote).toBeTruthy();
  });

  it('falls back safely when browser storage throws errors or contains corrupt JSON', () => {
    const brokenStorage = {
      getItem: () => '{bad json',
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const loaded = loadWorkflowState(brokenStorage);
    expect(loaded.degraded).toBe(true);
    expect(loaded.error).toBeTruthy();

    const saved = saveWorkflowState(loaded.state, brokenStorage);
    expect(saved.ok).toBe(false);
    expect(saved.degraded).toBe(true);
    expect(saved.error).toBeTruthy();
  });
});
