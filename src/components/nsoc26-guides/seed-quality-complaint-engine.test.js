import { describe, expect, it } from 'vitest';
import {
  AUTHORITATIVE_TIMELINES,
  buildComplaintOutline,
  buildSanitizedSellerCsv,
  evaluateComplaintCase,
  getRemediesForInput,
  getSafeEvidenceChecks,
  getTimelinesForInput,
  isSafeHttpUrl,
  resolveAuthorityRoute,
} from './seed-quality-complaint-engine.js';

describe('seed-quality-complaint-engine', () => {
  describe('missing invoice handling', () => {
    it('flags missing invoice with non-blocking secondary purchase proof guidance', () => {
      const result = evaluateComplaintCase({
        inputType: 'seeds',
        stateCode: 'MH',
        invoiceStatus: 'missing',
        batchStatus: 'clear',
        sellers: [
          {
            id: 'seller-1',
            role: 'Retailer',
            name: 'Synthetic Krishi Kendra',
            location: 'Nashik Market',
            invoiceStatus: 'missing',
            packetBatch: 'LOT-2026-01',
            invoiceBatch: '',
          },
        ],
      });

      expect(result.sanitized.hasMissingInvoice).toBe(true);
      expect(result.sanitized.hasRefusedReceipt).toBe(false);
      expect(result.readinessStatus).toBe('Prepare with secondary purchase proof');
      const flag = result.flags.find((item) => item.id === 'missing_invoice_fallback');
      expect(flag).toBeTruthy();
      expect(flag.detail).toMatch(/secondary records/i);
    });

    it('treats refused fertilizer receipt as high severity referencing mandatory Form M', () => {
      const result = evaluateComplaintCase({
        inputType: 'fertilizers',
        stateCode: 'UP',
        invoiceStatus: 'refused',
        sellers: [
          {
            id: 'seller-1',
            role: 'Retailer',
            name: 'Sample Depot',
            invoiceStatus: 'refused',
          },
        ],
      });

      expect(result.sanitized.hasRefusedReceipt).toBe(true);
      const flag = result.flags.find((item) => item.id === 'receipt_refused');
      expect(flag).toBeTruthy();
      expect(flag.severity).toBe('high');
      expect(flag.detail).toMatch(/Form M/i);
    });
  });

  describe('multiple sellers handling', () => {
    it('flags multi-seller supply-chain separation even when batches match', () => {
      const result = evaluateComplaintCase({
        inputType: 'seeds',
        stateCode: 'KA',
        invoiceStatus: 'available',
        batchStatus: 'clear',
        sellers: [
          {
            id: 'seller-1',
            role: 'Retailer',
            name: 'First Shop',
            packetBatch: 'SEED-1001',
            invoiceBatch: 'SEED-1001',
          },
          {
            id: 'seller-2',
            role: 'Wholesaler / Distributor',
            name: 'Second Distributor',
            packetBatch: 'SEED-1001',
            invoiceBatch: 'SEED-1001',
          },
        ],
      });

      expect(result.sanitized.hasMultipleSellers).toBe(true);
      expect(result.sanitized.hasCrossSellerBatchConflict).toBe(false);
      expect(result.readinessStatus).toBe('Prepare separate seller evidence bundles');
      const flag = result.flags.find((item) => item.id === 'multiple_sellers_attribution');
      expect(flag).toBeTruthy();
      expect(flag.severity).toBe('medium');
      expect(flag.detail).toMatch(/separate evidence chains/i);
    });

    it('escalates to high severity and batch ambiguity when multiple sellers carry conflicting batches', () => {
      const result = evaluateComplaintCase({
        inputType: 'pesticides',
        stateCode: 'PB',
        invoiceStatus: 'available',
        batchStatus: 'clear',
        sellers: [
          {
            id: 'seller-1',
            role: 'Retailer',
            name: 'Retailer A',
            packetBatch: 'BATCH-A111',
            invoiceBatch: 'BATCH-A111',
          },
          {
            id: 'seller-2',
            role: 'Cooperative Society / PACS',
            name: 'Society B',
            packetBatch: 'BATCH-B222',
            invoiceBatch: 'BATCH-B222',
          },
        ],
      });

      expect(result.sanitized.hasCrossSellerBatchConflict).toBe(true);
      expect(result.sanitized.hasBatchAmbiguity).toBe(true);
      const multiFlag = result.flags.find((item) => item.id === 'multiple_sellers_attribution');
      expect(multiFlag.severity).toBe('high');
      const batchFlag = result.flags.find((item) => item.id === 'batch_ambiguity_action');
      expect(batchFlag).toBeTruthy();
      expect(batchFlag.detail).toMatch(/different batch numbers appear across sellers/i);
    });
  });

  describe('product batch ambiguity handling', () => {
    it('flags missing tag and partially legible labels without guessing lot numbers', () => {
      for (const batchStatus of ['partially_legible', 'missing_tag', 'conflicting', 'mixed_packets']) {
        const result = evaluateComplaintCase({
          inputType: 'seeds',
          batchStatus,
        });
        expect(result.sanitized.hasBatchAmbiguity).toBe(true);
        const flag = result.flags.find((item) => item.id === 'batch_ambiguity_action');
        expect(flag).toBeTruthy();
        expect(flag.detail).toMatch(/Do not guess smudged digits/i);
      }
    });

    it('detects packet batch vs invoice batch mismatch on a single seller even if overall status is clear', () => {
      const result = evaluateComplaintCase({
        inputType: 'seeds',
        batchStatus: 'clear',
        sellers: [
          {
            id: 'seller-1',
            role: 'Retailer',
            name: 'Example Dealer',
            packetBatch: 'LOT-PKT-9981',
            invoiceBatch: 'LOT-INV-7742',
          },
        ],
      });

      expect(result.sanitized.sellers[0].hasPacketInvoiceMismatch).toBe(true);
      expect(result.sanitized.hasBatchAmbiguity).toBe(true);
      const outline = buildComplaintOutline({
        inputType: 'seeds',
        stateCode: 'TN',
        batchStatus: 'clear',
        sellers: [
          {
            id: 'seller-1',
            role: 'Retailer',
            name: 'Example Dealer',
            packetBatch: 'LOT-PKT-9981',
            invoiceBatch: 'LOT-INV-7742',
          },
        ],
      });
      expect(outline).toContain('[MISMATCH: verify separately]');
      expect(outline).not.toContain('LOT-PKT-9981');
      expect(outline).not.toContain('LOT-INV-7742');
    });
  });

  describe('state-specific authority routing', () => {
    it('routes known states to their verified official .gov.in/.nic.in portals and officer roles', () => {
      const mhSeedRoute = resolveAuthorityRoute('MH', 'seeds');
      expect(mhSeedRoute.isFallback).toBe(false);
      expect(mhSeedRoute.inspectorTitle).toMatch(/Seed Inspector/i);
      expect(mhSeedRoute.inspectorTitle).toMatch(/Superintendent Agriculture Officer/i);
      expect(mhSeedRoute.stateSources.some((s) => s.url.includes('agri.maharashtra.gov.in'))).toBe(true);
      expect(mhSeedRoute.centralSources.some((s) => s.url.includes('seedtrace.gov.in'))).toBe(true);

      const kaFertRoute = resolveAuthorityRoute('KA', 'fertilizers');
      expect(kaFertRoute.inspectorTitle).toMatch(/Fertiliser Inspector/i);
      expect(kaFertRoute.stateSources.some((s) => s.url.includes('raitamitra.karnataka.gov.in'))).toBe(true);
      expect(kaFertRoute.centralSources.some((s) => s.url.includes('seedtrace.gov.in'))).toBe(false);
    });

    it('falls back safely to the national State/UT portal directory for unknown codes', () => {
      const fallback = resolveAuthorityRoute('UNKNOWN_STATE', 'pesticides');
      expect(fallback.isFallback).toBe(true);
      expect(fallback.stateCode).toBe('OTHER');
      expect(fallback.inspectorTitle).toMatch(/Insecticide Inspector/i);
      expect(
        fallback.stateSources.some((s) =>
          s.url.includes('india.gov.in/official-website-states-and-union-territories'),
        ),
      ).toBe(true);
    });
  });

  describe('authoritative timelines, remedies, and safety checks', () => {
    it('keeps only source-backed timelines and flags variable State Seed Analyst timing honestly', () => {
      const seedTimelines = getTimelinesForInput('seeds');
      expect(seedTimelines.some((t) => t.id === 'seeds-csl-report' && /1 month/i.test(t.period))).toBe(true);
      expect(
        seedTimelines.some(
          (t) =>
            t.id === 'seeds-state-analyst' &&
            t.confidence === 'no_fixed_statutory_days' &&
            /as soon as may be/i.test(t.period),
        ),
      ).toBe(true);
      expect(seedTimelines.some((t) => t.id === 'cpa-limitation' && /2 years/i.test(t.period))).toBe(true);

      const fertTimelines = getTimelinesForInput('fertilizers');
      expect(fertTimelines.some((t) => t.id === 'fco-sample-dispatch' && /7 days/i.test(t.period))).toBe(true);

      const pestTimelines = getTimelinesForInput('pesticides');
      expect(pestTimelines.some((t) => t.id === 'insecticides-analyst-report' && /30 days/i.test(t.period))).toBe(true);
      expect(pestTimelines.some((t) => t.id === 'insecticides-controversion-notice' && /28 days/i.test(t.period))).toBe(true);
      expect(AUTHORITATIVE_TIMELINES.every((t) => Boolean(t.statute && t.sectionOrClause && t.sourceId))).toBe(true);
    });

    it('separates statutory inspection enforcement from consumer compensation and adds PPE check for pesticides', () => {
      const remedies = getRemediesForInput('seeds');
      const inspection = remedies.find((r) => r.id === 'statutory-inspection');
      const commission = remedies.find((r) => r.id === 'consumer-commission');
      expect(inspection.cannotDo).toMatch(/crop-loss compensation/i);
      expect(commission.canDo).toMatch(/compensation/i);

      expect(getSafeEvidenceChecks('seeds').some((c) => c.id === 'ppe_safety')).toBe(false);
      expect(getSafeEvidenceChecks('pesticides').some((c) => c.id === 'ppe_safety')).toBe(true);
    });
  });

  describe('privacy safeguards and URL validation', () => {
    it('redacts sensitive personal identifiers, flags OTP keywords without echoing raw values, and masks references', () => {
      const rawAadhaar = '2345 6789 0123';
      const rawPhone = '9876543210';
      const rawEmail = 'farmer@example.com';
      const rawUpi = 'buyer@oksbi';
      const rawInvoice = 'INV-2026-88421';

      const input = {
        inputType: 'seeds',
        stateCode: 'BR',
        issueSummary: `Contact ${rawPhone} or ${rawEmail}, Aadhaar ${rawAadhaar}, UPI ${rawUpi}, OTP 1234`,
        acknowledgementRef: 'ACK-2026-99102',
        sellers: [
          {
            id: 'seller-1',
            role: 'Retailer',
            name: 'Demo Shop',
            invoiceRef: rawInvoice,
            licenceRef: 'BR-LIC-44512',
            packetBatch: 'LOT-AB-3321',
            invoiceBatch: 'LOT-AB-3321',
          },
        ],
      };

      const assessment = evaluateComplaintCase(input);
      expect(assessment.privacyScan.hasSensitiveData).toBe(true);
      expect(assessment.readinessStatus).toBe('Review privacy redactions before sharing');

      const privacyFlag = assessment.flags.find((item) => item.id === 'privacy_redaction_required');
      expect(privacyFlag).toBeTruthy();
      expect(privacyFlag.detail).not.toContain(rawAadhaar);
      expect(privacyFlag.detail).not.toContain(rawPhone);
      expect(privacyFlag.detail).not.toContain(rawEmail);
      expect(privacyFlag.detail).not.toContain(rawUpi);

      const outline = buildComplaintOutline(input);
      expect(outline).not.toContain(rawAadhaar);
      expect(outline).not.toContain(rawPhone);
      expect(outline).not.toContain(rawEmail);
      expect(outline).not.toContain(rawUpi);
      expect(outline).not.toContain(rawInvoice);
      expect(outline).toContain('8421');
      expect(outline).toContain('[REDACTED-AADHAAR]');
      expect(outline).toContain('[REDACTED-PHONE]');
      expect(outline).toContain('[REDACTED-EMAIL]');
      expect(outline).toContain('[REDACTED-UPI]');
    });

    it('neutralizes spreadsheet formula injection in CSV exports', () => {
      const csv = buildSanitizedSellerCsv({
        sellers: [
          {
            id: 'seller-1',
            role: 'Retailer',
            name: '=CMD|calc!A0',
            location: '+123',
            invoiceStatus: 'missing',
          },
        ],
      });
      expect(csv).toContain(`"'=CMD|calc!A0"`);
      expect(csv).toContain(`"'+123"`);
    });

    it('allows only http and https URLs', () => {
      expect(isSafeHttpUrl('https://seedtrace.gov.in/')).toBe(true);
      expect(isSafeHttpUrl('http://example.org/')).toBe(true);
      expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    });
  });
});
