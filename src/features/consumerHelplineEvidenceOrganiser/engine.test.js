import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  STORAGE_KEY,
  buildComplaintSummary,
  clearOrganiserState,
  detectSensitiveData,
  escapeCsvCell,
  evaluateReadiness,
  evaluateSourceFreshness,
  exportEvidenceBundleJson,
  exportRecordsCsv,
  getDefaultOrganiserState,
  hasSensitivePaymentCredential,
  loadOrganiserState,
  parseAmountInr,
  redactSensitiveText,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  saveOrganiserState,
  sortCommunicationsChronologically,
  validateCommunicationEntry,
  validateInvoiceEntry,
  validatePurchaseDetails,
} from './engine.js';

describe('consumer helpline evidence organiser engine', () => {
  beforeEach(() => {
    clearOrganiserState();
    vi.restoreAllMocks();
  });

  describe('sensitive payment credential detection and redaction', () => {
    it('redacts card numbers, CVV, OTP, PIN, expiry, UPI IDs, bank account, IFSC, email, phone, and secrets', () => {
      const raw =
        'Paid via 4111 2222 3333 4444 CVV: 123 exp 09/28, OTP=482910, UPI pin: 9988, ' +
        'handle user.name@oksbi, A/C 123456789012, IFSC SBIN0001234, email test@example.com, ' +
        'phone +91 98765 43210, password=supersecret <script>alert(1)</script>';

      expect(hasSensitivePaymentCredential(raw)).toBe(true);
      const findings = detectSensitiveData(raw);
      expect(findings).toEqual(
        expect.arrayContaining([
          'card number',
          'CVV/CVC',
          'OTP/PIN',
          'card expiry',
          'UPI handle',
          'bank account number',
          'IFSC code',
          'email address',
          'phone number',
          'credential or token',
        ]),
      );

      const redacted = redactSensitiveText(raw, { max: 1000 });
      expect(redacted).not.toContain('4111 2222 3333 4444');
      expect(redacted).not.toContain('123');
      expect(redacted).not.toContain('482910');
      expect(redacted).not.toContain('user.name@oksbi');
      expect(redacted).not.toContain('123456789012');
      expect(redacted).not.toContain('SBIN0001234');
      expect(redacted).not.toContain('test@example.com');
      expect(redacted).not.toContain('98765 43210');
      expect(redacted).not.toContain('supersecret');
      expect(redacted).not.toContain('<script>');
      expect(redacted).toContain('[REDACTED_CARD]');
      expect(redacted).toContain('[REDACTED_CVV]');
      expect(redacted).toContain('[REDACTED_OTP]');
      expect(redacted).toContain('[REDACTED_UPI]');
    });

    it('redacts contiguous 16-digit card numbers without flagging normal rupee amounts', () => {
      expect(hasSensitivePaymentCredential('Card 4111222233334444 charged')).toBe(true);
      expect(redactSensitiveText('Card 4111222233334444 charged')).toContain('[REDACTED_CARD]');
      expect(hasSensitivePaymentCredential('Paid Rs 32999 for refrigerator on 2026-11-10')).toBe(
        false,
      );
    });
  });

  describe('URL and CSV safety', () => {
    it('allows only HTTPS URLs and strips query strings and fragments', () => {
      expect(safeHttpsUrl('https://consumerhelpline.gov.in/')).toBe(
        'https://consumerhelpline.gov.in/',
      );
      expect(safeShareableHttpsUrl('https://e-jagriti.gov.in/login?token=abc#top')).toBe(
        'https://e-jagriti.gov.in/login',
      );
      expect(safeHttpsUrl('http://consumerhelpline.gov.in/')).toBe('');
      expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
      expect(safeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBe('');
      expect(safeHttpsUrl('https://user:pass@e-jagriti.gov.in/')).toBe('');
    });

    it('neutralizes spreadsheet formula injection in CSV cells', () => {
      expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe(`"'=CMD|""/C calc""!A0"`);
      expect(escapeCsvCell('+1+1')).toBe(`"'+1+1"`);
      expect(escapeCsvCell('-2+3')).toBe(`"'-2+3"`);
      expect(escapeCsvCell('@SUM(A1:A2)')).toBe(`"'@SUM(A1:A2)"`);
      expect(escapeCsvCell('Plain invoice')).toBe('"Plain invoice"');
    });
  });

  describe('source freshness and edge cases', () => {
    it('classifies verified, stale, superseded, unavailable, conflicting, and incomplete sources', () => {
      const byId = Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s]));
      expect(evaluateSourceFreshness(byId['src-ejagriti'], '2026-12-30').status).toBe('verified');
      expect(evaluateSourceFreshness(byId['src-nch-1915'], '2026-12-30').status).toBe('verified');
      expect(evaluateSourceFreshness(byId['src-state-stale-notice'], '2026-12-30').status).toBe(
        'stale',
      );
      expect(evaluateSourceFreshness(byId['src-edaakhil-legacy'], '2026-12-30').status).toBe(
        'superseded',
      );
      expect(evaluateSourceFreshness(byId['src-confonet-legacy'], '2026-12-30').status).toBe(
        'unavailable',
      );
      expect(evaluateSourceFreshness(byId['src-conflict-guidance'], '2026-12-30').status).toBe(
        'conflicting',
      );
      expect(evaluateSourceFreshness(byId['src-incomplete-district'], '2026-12-30').status).toBe(
        'incomplete',
      );
    });
  });

  describe('validation and chronological sorting', () => {
    it('rejects missing required fields, future dates, defect before purchase, and bad amounts', () => {
      expect(parseAmountInr('-50').valid).toBe(false);
      expect(parseAmountInr('abc').valid).toBe(false);
      expect(parseAmountInr('1,299.50')).toEqual({ empty: false, valid: true, value: 1299.5 });

      const result = validatePurchaseDetails(
        {
          sellerName: '',
          itemSummary: '',
          purchaseDate: '2027-01-15',
          defectDate: '2026-01-01',
          amountPaidInr: '-100',
        },
        '2026-12-30',
      );
      expect(result.valid).toBe(false);
      expect(result.errors.sellerName).toBeTruthy();
      expect(result.errors.itemSummary).toBeTruthy();
      expect(result.errors.purchaseDate).toContain('cannot be after');
      expect(result.errors.amountPaidInr).toBeTruthy();

      const reversed = validatePurchaseDetails(
        {
          sellerName: 'Acme Store',
          itemSummary: 'Mixer',
          purchaseDate: '2026-10-10',
          defectDate: '2026-10-01',
          amountPaidInr: '4500',
        },
        '2026-12-30',
      );
      expect(reversed.valid).toBe(false);
      expect(reversed.errors.defectDate).toContain('cannot be earlier');
    });

    it('adds limitation warning for purchases older than 2 years and warns on credentials', () => {
      const result = validatePurchaseDetails(
        {
          sellerName: 'Acme Appliances',
          itemSummary: 'Washing machine',
          purchaseDate: '2024-01-01',
          orderReference: 'UPI user@ybl',
          amountPaidInr: '18500',
        },
        '2026-12-30',
      );
      expect(result.valid).toBe(true);
      expect(result.warnings.some((w) => w.includes('2-year limitation'))).toBe(true);
      expect(result.warnings.some((w) => w.includes('UPI handle'))).toBe(true);
    });

    it('validates invoice and communication entries and sorts chronologically', () => {
      expect(validateInvoiceEntry({ label: '', issueDate: '2027-05-01' }, '2026-12-30').valid).toBe(
        false,
      );
      expect(
        validateCommunicationEntry({ date: '2027-02-01', summary: '' }, '2026-12-30').valid,
      ).toBe(false);

      const sorted = sortCommunicationsChronologically([
        { id: 'c2', date: '2026-12-05', summary: 'Follow-up' },
        { id: 'c1', date: '2026-11-20', summary: 'Initial complaint' },
      ]);
      expect(sorted.map((item) => item.id)).toEqual(['c1', 'c2']);
    });
  });

  describe('summary, readiness, and redacted exports', () => {
    it('exports JSON, TXT, and formula-safe CSV without leaking sensitive payment credentials', () => {
      const state = {
        ...getDefaultOrganiserState(),
        jurisdictionScope: 'all_india_nch',
        purchase: {
          sellerName: 'Bharat Home Store',
          itemSummary: 'Induction cooktop',
          disputeCategory: 'goods_defect',
          purchaseDate: '2026-10-12',
          defectDate: '2026-11-01',
          amountPaidInr: '3499',
          paymentMode: 'upi',
          orderReference: 'INV-998 with CVV 456',
          issueNotes: 'Stopped heating. Card 4111 2222 3333 4444',
          reliefRequested: 'Replacement or refund',
        },
        invoices: [
          {
            id: 'inv-1',
            label: '=Tax invoice',
            docType: 'tax_invoice',
            issueDate: '2026-10-12',
            fileRef: 'invoice-masked.pdf',
            status: 'ready',
            notes: 'Masked user@okaxis',
          },
        ],
        communications: [
          {
            id: 'comm-2',
            date: '2026-11-10',
            channel: 'email',
            direction: 'sent',
            counterpart: 'Grievance Officer',
            summary: 'Sent reminder; OTP 654321 was requested earlier',
            promisedAction: 'No reply yet',
            followUpDate: '2026-11-17',
          },
        ],
        checkedIds: [
          'originals_kept',
          'credentials_removed',
          'dates_checked',
          'jurisdiction_checked',
          'limitation_checked',
        ],
      };

      const readiness = evaluateReadiness(state, '2026-12-30');
      expect(readiness.readyForReview).toBe(true);

      const summary = buildComplaintSummary(state, '2026-12-30');
      expect(summary).toContain('https://consumerhelpline.gov.in/');
      expect(summary).toContain('https://e-jagriti.gov.in/');
      expect(summary).toContain('not a government filing');
      expect(summary).not.toContain('4111 2222 3333 4444');
      expect(summary).not.toContain('456');
      expect(summary).not.toContain('654321');
      expect(summary).not.toContain('user@okaxis');

      const parsedJson = JSON.parse(exportEvidenceBundleJson(state, '2026-12-30'));
      expect(parsedJson.purchase.issueNotes).toContain('[REDACTED_CARD]');
      expect(parsedJson.sources.some((s) => s.status === 'superseded')).toBe(true);
      expect(parsedJson.sources.some((s) => s.status === 'incomplete')).toBe(true);

      const csv = exportRecordsCsv(state);
      expect(csv).toContain(`"'=Tax invoice"`);
      expect(csv).not.toContain('user@okaxis');
      expect(csv).not.toContain('654321');
    });
  });

  describe('storage recovery and failure states', () => {
    it('recovers cleanly from corrupt localStorage JSON', () => {
      const store = {
        getItem: vi.fn((k) => (k === STORAGE_KEY ? '{corrupt-json' : null)),
        setItem: vi.fn(),
        removeItem: vi.fn(),
      };
      vi.stubGlobal('window', { localStorage: store });

      const loaded = loadOrganiserState();
      expect(loaded.state.purchase.sellerName).toBe('');
      expect(loaded.warning).toContain('Could not read saved browser data');
    });

    it('falls back safely in memory when storage throws SecurityError or QuotaExceededError', () => {
      const blocked = {
        getItem: vi.fn(() => {
          throw new Error('SecurityError');
        }),
        setItem: vi.fn(() => {
          throw new Error('QuotaExceededError');
        }),
        removeItem: vi.fn(() => {
          throw new Error('SecurityError');
        }),
      };
      vi.stubGlobal('window', { localStorage: blocked });

      const saveRes = saveOrganiserState({
        ...getDefaultOrganiserState(),
        purchase: { ...getDefaultOrganiserState().purchase, sellerName: 'Safe Store' },
      });
      expect(saveRes.ok).toBe(false);
      expect(saveRes.warning).toContain('in memory');
      expect(saveRes.state.purchase.sellerName).toBe('Safe Store');

      const reloaded = loadOrganiserState();
      expect(reloaded.state.purchase.sellerName).toBe('Safe Store');
      expect(reloaded.warning).toContain('unavailable');
    });
  });
});
