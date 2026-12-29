import { describe, expect, it } from 'vitest';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateAuditSourceRecord,
  validateChecksumNote,
} from './schema.js';
import {
  buildSafeExportPayload,
  detectSensitiveData,
  scrubSensitiveText,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearAuditState,
  loadAuditState,
  saveAuditState,
} from './storage.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
  };
}

describe('civicServiceDataFreshnessAudit privacy, schema & storage (#7338)', () => {
  it('enforces official HTTPS government domains and blocks unsafe URL schemes', () => {
    expect(isOfficialHttpsUrl('https://www.india.gov.in/').ok).toBe(true);
    expect(isOfficialHttpsUrl('https://edistrict.delhigovt.nic.in/').ok).toBe(true);
    expect(isOfficialHttpsUrl('http://www.india.gov.in/').ok).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)').ok).toBe(false);
    expect(isOfficialHttpsUrl('data:text/html,<script>alert(1)</script>').ok).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@india.gov.in/').ok).toBe(false);
    expect(isOfficialHttpsUrl('https://random-blog.com/guide').ok).toBe(false);
  });

  it('validates ISO dates, source records, and checksum notes', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);

    expect(validateChecksumNote('sha256:9f86d081').ok).toBe(true);
    expect(validateChecksumNote('').ok).toBe(true);
    expect(validateChecksumNote('x').ok).toBe(false);
    expect(validateChecksumNote('<script>alert(1)</script>').ok).toBe(false);

    const invalid = validateAuditSourceRecord({
      id: '',
      jurisdictionCode: '',
      title: '',
      publisher: '',
      url: 'http://fake.com',
      lastVerifiedDate: 'bad-date',
      lastCheckOutcome: 'mystery',
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(6);
  });

  it('detects and redacts Aadhaar, PAN, mobile, email, IFSC, bank account, and tokens', () => {
    const sample =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, mobile 9876543210, email test@example.org, IFSC SBIN0001234, acct 123456789012345, key sk-1234567890abcdef <script>alert(1)</script>';
    const findings = detectSensitiveData(sample);
    const types = findings.map((f) => f.type);
    expect(types).toContain('aadhaar_number');
    expect(types).toContain('pan_number');
    expect(types).toContain('indian_mobile');
    expect(types).toContain('email_address');
    expect(types).toContain('bank_ifsc');
    expect(types).toContain('bank_account');
    expect(types).toContain('api_secret_token');

    const scrubbed = scrubSensitiveText(sample);
    expect(scrubbed.hadSensitiveData).toBe(true);
    expect(scrubbed.text).not.toContain('1234 5678 9012');
    expect(scrubbed.text).not.toContain('ABCDE1234F');
    expect(scrubbed.text).not.toContain('9876543210');
    expect(scrubbed.text).not.toContain('test@example.org');
    expect(scrubbed.text).not.toContain('<script>');
    expect(scrubbed.text).toContain('[REDACTED_AADHAAR]');
    expect(scrubbed.text).toContain('[REDACTED_TOKEN]');
  });

  it('builds privacy-scrubbed local export payload without claiming live integration', () => {
    const payload = buildSafeExportPayload({
      schemaVersion: '1.0.0',
      ruleVersion: 'freshness-audit-v1.0.0',
      referenceDate: '2026-12-28',
      reviewDecisions: {
        rule_1: {
          status: 'in_review',
          reviewerRole: 'auditor',
          reviewerAlias: 'user@example.com',
          rationale: 'Call 9876543210 for info',
          verifiedSourceUrl: 'https://www.india.gov.in/',
          decidedAt: '2026-12-28',
        },
      },
      evidenceSnapshots: [
        {
          id: 'snap_1',
          itemId: 'rule_1',
          jurisdictionCode: 'IN',
          sourceUrl: 'https://www.india.gov.in/',
          snapshotDate: '2026-12-28',
          checkOutcome: 'ok_200',
          httpStatus: 200,
          excerpt: 'PAN ABCDE1234F found in draft',
          capturedByAlias: 'auditor-1',
        },
      ],
    });
    expect(payload.liveIntegrationActive).toBe(false);
    expect(payload.reviewDecisions.rule_1.rationale).toContain('[REDACTED_PHONE]');
    expect(payload.reviewDecisions.rule_1.reviewerAlias).not.toContain('user@example.com');
    expect(payload.evidenceSnapshots[0].excerpt).toContain('[REDACTED_PAN]');
  });

  it('handles storage persistence, corrupted JSON recovery, and write-error fallback gracefully', () => {
    const mem = createMemoryStorage();
    const saveRes = saveAuditState(
      {
        reviewDecisions: {
          rule_1: {
            status: 'in_review',
            reviewerRole: 'auditor',
            reviewerAlias: 'tester',
            rationale: 'Checked notification with 9876543210.',
            verifiedSourceUrl: 'javascript:alert(1)',
            decidedAt: '2026-12-28',
          },
        },
        checkedChecklistIds: ['chk_1', 'chk_1'],
      },
      mem,
    );
    expect(saveRes.saved).toBe(true);
    expect(saveRes.state.reviewDecisions.rule_1.verifiedSourceUrl).toBe('');
    expect(saveRes.state.reviewDecisions.rule_1.rationale).toContain('[REDACTED_PHONE]');
    expect(saveRes.state.checkedChecklistIds).toEqual(['chk_1']);

    const loaded = loadAuditState(mem);
    expect(loaded.mode).toBe('localStorage');
    expect(loaded.state.reviewDecisions.rule_1.status).toBe('in_review');

    const cleared = clearAuditState(mem);
    expect(cleared.cleared).toBe(true);
    expect(mem.getItem(STORAGE_KEY)).toBeNull();

    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-valid-json' });
    const recovered = loadAuditState(corrupt);
    expect(recovered.mode).toBe('memory');
    expect(recovered.error).toContain('could not be parsed');

    const failingStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    const fallbackSave = saveAuditState({ checkedChecklistIds: ['a'] }, failingStorage);
    expect(fallbackSave.saved).toBe(false);
    expect(fallbackSave.mode).toBe('memory');
    expect(fallbackSave.error).toContain('unavailable or full');
  });
});
