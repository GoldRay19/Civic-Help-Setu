import { describe, expect, it } from 'vitest';
import {
  buildAuditDataset,
  buildAuditWorkflowPlan,
  computeAgeDays,
  detectConflicts,
  evaluateSourceFreshness,
  isSourceExpired,
  prioritizeReviewQueue,
  validateCorrectionDraftInput,
  validateEvidenceSnapshotInput,
  validateReviewTransition,
} from './engine.js';
import { AUDIT_STATUS, DEFAULT_REFERENCE_DATE } from './schema.js';

describe('civicServiceDataFreshnessAudit engine (#7338)', () => {
  describe('freshness and health classification branching', () => {
    it('classifies fresh (<=90 days), aging (91-180 days), and stale (>180 days) boundaries accurately', () => {
      const fresh = evaluateSourceFreshness(
        {
          url: 'https://www.india.gov.in/',
          lastVerifiedDate: '2026-09-29', // exactly 90 days before 2026-12-28
          lastCheckOutcome: 'ok_200',
        },
        DEFAULT_REFERENCE_DATE,
      );
      expect(fresh.ageDays).toBe(90);
      expect(fresh.status).toBe(AUDIT_STATUS.VERIFIED_FRESH);

      const aging = evaluateSourceFreshness(
        {
          url: 'https://www.india.gov.in/',
          lastVerifiedDate: '2026-09-28', // 91 days
          lastCheckOutcome: 'ok_200',
        },
        DEFAULT_REFERENCE_DATE,
      );
      expect(aging.ageDays).toBe(91);
      expect(aging.status).toBe(AUDIT_STATUS.AGING);

      const staleBoundary = evaluateSourceFreshness(
        {
          url: 'https://www.india.gov.in/',
          lastVerifiedDate: '2026-07-01', // 180 days
          lastCheckOutcome: 'ok_200',
        },
        DEFAULT_REFERENCE_DATE,
      );
      expect(staleBoundary.ageDays).toBe(180);
      expect(staleBoundary.status).toBe(AUDIT_STATUS.AGING);

      const stale = evaluateSourceFreshness(
        {
          url: 'https://www.india.gov.in/',
          lastVerifiedDate: '2026-06-30', // 181 days
          lastCheckOutcome: 'ok_200',
        },
        DEFAULT_REFERENCE_DATE,
      );
      expect(stale.ageDays).toBe(181);
      expect(stale.status).toBe(AUDIT_STATUS.STALE);
    });

    it('detects broken links, unavailable portals, expired circulars, missing sources, and future dates', () => {
      expect(
        evaluateSourceFreshness(
          {
            url: 'https://example.gov.in/old.pdf',
            lastVerifiedDate: '2026-12-01',
            lastCheckedDate: '2026-12-22',
            lastCheckOutcome: 'not_found_404',
          },
          DEFAULT_REFERENCE_DATE,
        ).status,
      ).toBe(AUDIT_STATUS.BROKEN_LINK);

      expect(
        evaluateSourceFreshness(
          {
            url: 'https://example.gov.in/gone.pdf',
            lastVerifiedDate: '2026-12-01',
            lastCheckOutcome: 'gone_410',
          },
          DEFAULT_REFERENCE_DATE,
        ).status,
      ).toBe(AUDIT_STATUS.BROKEN_LINK);

      expect(
        evaluateSourceFreshness(
          {
            url: 'https://example.gov.in/',
            lastVerifiedDate: '2026-12-01',
            lastCheckOutcome: 'timeout',
          },
          DEFAULT_REFERENCE_DATE,
        ).status,
      ).toBe(AUDIT_STATUS.UNAVAILABLE);

      expect(
        evaluateSourceFreshness(
          {
            url: 'https://example.gov.in/',
            lastVerifiedDate: '2026-05-01',
            validUntil: '2026-08-31',
            lastCheckOutcome: 'ok_200',
          },
          DEFAULT_REFERENCE_DATE,
        ).status,
      ).toBe(AUDIT_STATUS.EXPIRED);

      expect(evaluateSourceFreshness(null, DEFAULT_REFERENCE_DATE).status).toBe(
        AUDIT_STATUS.MISSING_SOURCE,
      );

      expect(
        evaluateSourceFreshness(
          {
            url: 'https://example.gov.in/',
            lastVerifiedDate: '2027-01-10', // future date
            lastCheckOutcome: 'ok_200',
          },
          DEFAULT_REFERENCE_DATE,
        ).status,
      ).toBe(AUDIT_STATUS.MISSING_SOURCE);

      expect(computeAgeDays('not-a-date', DEFAULT_REFERENCE_DATE)).toBeNull();
      expect(isSourceExpired({ validUntil: '2026-12-28' }, '2026-12-28')).toBe(false);
      expect(isSourceExpired({ validUntil: '2026-12-27' }, '2026-12-28')).toBe(true);
    });
  });

  describe('conflict detection and no-invented-values guarantee', () => {
    it('detects both MH income fee and DL ration deadline conflicts in bundled catalog', () => {
      const { conflictGroups } = detectConflicts();
      const keys = conflictGroups.map((g) => g.key);
      expect(keys).toContain('MH::income_certificate::fee');
      expect(keys).toContain('DL::ration_card_update::deadline');
    });

    it('keeps missing values null rather than inventing defaults and flags liveIntegrationActive false', () => {
      const dataset = buildAuditDataset({ referenceDate: DEFAULT_REFERENCE_DATE });
      expect(dataset.summary.liveIntegrationActive).toBe(false);
      expect(dataset.summary.missingValueCount).toBeGreaterThanOrEqual(3);

      const kaPension = dataset.items.find((i) => i.id === 'rule_ka_pension_pdf');
      expect(kaPension.effectiveStatus).toBe(AUDIT_STATUS.BROKEN_LINK);
      expect(kaPension.hasMissingValue).toBe(true);
      expect(kaPension.displayValue).toBeNull();
      expect(kaPension.requiresCitizenWarning).toBe(true);

      const upBirthFee = dataset.items.find((i) => i.id === 'rule_up_birth_fee_missing');
      expect(upBirthFee.effectiveStatus).toBe(AUDIT_STATUS.MISSING_SOURCE);
      expect(upBirthFee.displayValue).toBeNull();
      expect(upBirthFee.source).toBeNull();

      const tnPension = dataset.items.find((i) => i.id === 'rule_tn_pension_eligibility');
      expect(tnPension.effectiveStatus).toBe(AUDIT_STATUS.UNAVAILABLE);
      expect(tnPension.displayValue).toBeNull();
    });
  });

  describe('jurisdiction-aware routing and fallback variations', () => {
    it('routes known state jurisdictions with state items plus central baseline fallbacks', () => {
      const mhPlan = buildAuditWorkflowPlan({
        jurisdictionCode: 'MH',
        serviceId: 'income_certificate',
        referenceDate: DEFAULT_REFERENCE_DATE,
      });
      expect(mhPlan.unknownJurisdictionFallback).toBe(false);
      expect(mhPlan.resolvedJurisdiction.code).toBe('MH');
      expect(mhPlan.primaryItems.length).toBeGreaterThanOrEqual(3);
      expect(mhPlan.warnings.some((w) => w.status === AUDIT_STATUS.CONFLICTING)).toBe(true);

      const dlPlan = buildAuditWorkflowPlan({
        jurisdictionCode: 'DL',
        serviceId: 'ration_card_update',
        referenceDate: DEFAULT_REFERENCE_DATE,
      });
      expect(dlPlan.resolvedJurisdiction.code).toBe('DL');
      expect(dlPlan.warnings.some((w) => w.status === AUDIT_STATUS.CONFLICTING)).toBe(true);
    });

    it('transparently falls back to Central/Union baseline for unknown jurisdiction codes', () => {
      const unknownPlan = buildAuditWorkflowPlan({
        jurisdictionCode: 'ZZ',
        serviceId: 'all',
        referenceDate: DEFAULT_REFERENCE_DATE,
      });
      expect(unknownPlan.unknownJurisdictionFallback).toBe(true);
      expect(unknownPlan.requestedJurisdictionCode).toBe('ZZ');
      expect(unknownPlan.resolvedJurisdiction.code).toBe('IN');
      expect(unknownPlan.centralFallbackItems).toHaveLength(0);
      expect(unknownPlan.followUpSteps[0]).toContain('ZZ');
    });

    it('filters and prioritizes queue items deterministically and supports empty results', () => {
      const dataset = buildAuditDataset({ referenceDate: DEFAULT_REFERENCE_DATE });
      const sorted = prioritizeReviewQueue(dataset.items, { queueState: 'actionable' });
      expect(sorted.length).toBeGreaterThan(0);
      expect(sorted[0].priorityScore).toBeGreaterThanOrEqual(sorted[sorted.length - 1].priorityScore);

      const brokenOnly = prioritizeReviewQueue(dataset.items, {
        status: AUDIT_STATUS.BROKEN_LINK,
      });
      expect(brokenOnly.every((i) => i.effectiveStatus === AUDIT_STATUS.BROKEN_LINK)).toBe(true);

      const empty = prioritizeReviewQueue(dataset.items, {
        search: 'zzz-no-matching-record-xyz',
      });
      expect(empty).toHaveLength(0);
    });
  });

  describe('review transitions, snapshots, and correction drafts validation', () => {
    const dataset = buildAuditDataset({ referenceDate: DEFAULT_REFERENCE_DATE });
    const openItem = dataset.items.find((i) => i.id === 'rule_ka_pension_pdf');

    it('rejects invalid transition, missing rationale, non-official URL, and missing resolve URL', () => {
      const badTransition = validateReviewTransition({
        item: openItem,
        currentStatus: 'verified_resolved',
        nextStatus: 'dismissed',
        reviewerRole: 'auditor',
        rationale: 'Attempting disallowed direct jump.',
        verifiedSourceUrl: 'https://sevasindhu.karnataka.gov.in/',
      });
      expect(badTransition.ok).toBe(false);

      const shortRationale = validateReviewTransition({
        item: openItem,
        currentStatus: 'open',
        nextStatus: 'in_review',
        reviewerRole: 'auditor',
        rationale: 'short',
      });
      expect(shortRationale.ok).toBe(false);

      const nonGovUrl = validateReviewTransition({
        item: openItem,
        currentStatus: 'open',
        nextStatus: 'verified_resolved',
        reviewerRole: 'auditor',
        rationale: 'Trying to resolve using an unofficial blog post.',
        verifiedSourceUrl: 'https://unofficial-blog.example.com/pension',
      });
      expect(nonGovUrl.ok).toBe(false);

      const missingUrlOnResolve = validateReviewTransition({
        item: openItem,
        currentStatus: 'open',
        nextStatus: 'verified_resolved',
        reviewerRole: 'auditor',
        rationale: 'Verified verbally without recording an official URL.',
        verifiedSourceUrl: '',
      });
      expect(missingUrlOnResolve.ok).toBe(false);
    });

    it('accepts valid transition and scrubs PII in rationale', () => {
      const res = validateReviewTransition({
        item: openItem,
        currentStatus: 'open',
        nextStatus: 'verified_resolved',
        reviewerRole: 'jurisdiction_maintainer',
        reviewerAlias: 'reviewer-01',
        rationale: 'Confirmed active PDF; reporter phone 9876543210 removed.',
        verifiedSourceUrl: 'https://sevasindhu.karnataka.gov.in/',
        referenceDate: DEFAULT_REFERENCE_DATE,
      });
      expect(res.ok).toBe(true);
      expect(res.decision.rationale).toContain('[REDACTED_PHONE]');
      expect(res.decision.rationale).not.toContain('9876543210');
    });

    it('validates evidence snapshots and correction drafts for bad inputs', () => {
      const badSnap = validateEvidenceSnapshotInput({
        itemId: '',
        sourceUrl: 'http://insecure.gov.in/',
        snapshotDate: '2026-13-45',
        checkOutcome: 'invalid_outcome',
        httpStatus: 999,
        checksumNote: 'bad checksum!!',
        excerpt: 'too short',
      });
      expect(badSnap.ok).toBe(false);
      expect(badSnap.errors.length).toBeGreaterThanOrEqual(5);

      const goodSnap = validateEvidenceSnapshotInput({
        itemId: 'rule_ka_pension_pdf',
        jurisdictionCode: 'ka',
        sourceUrl: 'https://sevasindhu.karnataka.gov.in/',
        snapshotDate: '2026-12-28',
        checkOutcome: 'ok_200',
        httpStatus: 200,
        checksumNote: 'sha256:abcdef1234',
        excerpt: 'Verified active portal landing page. Contact email citizen@example.com ignored.',
        capturedByAlias: 'auditor-ka',
      });
      expect(goodSnap.ok).toBe(true);
      expect(goodSnap.snapshot.excerpt).toContain('[REDACTED_EMAIL]');
      expect(goodSnap.snapshot.redactedCount).toBe(1);

      const badDraft = validateCorrectionDraftInput({
        jurisdictionCode: '',
        serviceId: '',
        issueType: 'unknown',
        sourceUrl: 'javascript:alert(1)',
        summary: 'short',
      });
      expect(badDraft.ok).toBe(false);
      expect(badDraft.errors.length).toBeGreaterThanOrEqual(4);
    });
  });
});
