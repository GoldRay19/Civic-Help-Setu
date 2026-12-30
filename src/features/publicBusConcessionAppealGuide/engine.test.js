import { describe, expect, it } from 'vitest';
import {
  buildAppealSummaryText,
  evaluateSource,
  getChecklistProgress,
  getGuideSnapshot,
  getSourceAgeDays,
  validateAppealPrepInput,
} from './engine.js';

describe('publicBusConcessionAppealGuide engine', () => {
  it('computes source age days and rejects malformed or impossible dates', () => {
    expect(getSourceAgeDays('2026-12-20', '2026-12-30')).toBe(10);
    expect(getSourceAgeDays('2026-02-31', '2026-12-30')).toBeNull();
    expect(getSourceAgeDays('', '2026-12-30')).toBeNull();
  });

  it('flags stale sources (>90 days) and blocks unsafe/non-HTTPS URLs', () => {
    const stale = evaluateSource(
      {
        id: 'old',
        title: 'Old source',
        url: 'https://upsrtc.up.gov.in/',
        lastVerifiedDate: '2026-06-15',
        dataStatus: 'verified',
      },
      '2026-12-30',
    );
    expect(stale.effectiveStatus).toBe('stale');
    expect(stale.statusLabel).toBe('Outdated — re-verify');

    const unsafe = evaluateSource(
      {
        id: 'bad-url',
        title: 'Bad link',
        url: 'javascript:alert(1)',
        lastVerifiedDate: '2026-12-30',
        dataStatus: 'verified',
      },
      '2026-12-30',
    );
    expect(unsafe.hasSafeUrl).toBe(false);
    expect(unsafe.effectiveStatus).toBe('unavailable');
    expect(unsafe.url).toBe('');

    const missing = evaluateSource(null, '2026-12-30');
    expect(missing.effectiveStatus).toBe('unavailable');
    expect(missing.hasSafeUrl).toBe(false);
  });

  it('handles unlisted operators honestly without inventing URLs or rules', () => {
    const snap = getGuideSnapshot({
      operatorId: 'other_unlisted',
      categoryId: 'senior_citizen',
      reasonId: 'age_or_domicile',
      cardStatus: 'expired',
    });

    expect(snap.primarySource.effectiveStatus).toBe('unavailable');
    expect(snap.primarySource.url).toBe('');
    expect(snap.warnings.some((w) => w.severity === 'unavailable')).toBe(true);
    expect(snap.renewalSteps.some((s) => /Locate your actual official transport portal/i.test(s.title))).toBe(true);
    expect(snap.renewalSteps.some((s) => /Expired pass/i.test(s.title))).toBe(true);
  });

  it('adds stale warning for UPSRTC and modal-boundary warning for rail/metro mismatch', () => {
    const upsrtc = getGuideSnapshot({ operatorId: 'uttar_pradesh_upsrtc' });
    expect(upsrtc.primarySource.effectiveStatus).toBe('stale');
    expect(upsrtc.warnings.some((w) => w.severity === 'stale')).toBe(true);

    const rail = getGuideSnapshot({
      operatorId: 'delhi_dtc',
      reasonId: 'rail_metro_mismatch',
    });
    expect(rail.warnings.some((w) => w.id === 'warn-modal-boundary')).toBe(true);
  });

  it('tracks checklist completion and validates/redacts sensitive input', () => {
    const snap = getGuideSnapshot({ operatorId: 'karnataka_bmtc_ksrtc', categoryId: 'disability' });
    const progress = getChecklistProgress(snap.evidenceChecklist, [
      snap.evidenceChecklist[0].id,
      snap.evidenceChecklist[1].id,
    ]);
    expect(progress.completed).toBe(2);
    expect(progress.total).toBe(snap.evidenceChecklist.length);
    expect(progress.percent).toBe(Math.round((2 / snap.evidenceChecklist.length) * 100));

    const badDate = validateAppealPrepInput({
      incidentDate: '2027-01-05',
      referenceDate: '2026-12-30',
      summary: 'Valid note',
    });
    expect(badDate.isValid).toBe(false);
    expect(badDate.errors.incidentDate).toContain('2026-12-30');

    const sensitive = validateAppealPrepInput({
      incidentDate: '2026-12-28',
      referenceDate: '2026-12-30',
      routeHint: 'Route 12 card no: ABC123456',
      summary: 'Call 9876543210 or Aadhaar 1234 5678 9012, otp: 482910',
    });
    expect(sensitive.isValid).toBe(true);
    expect(sensitive.sensitiveFindings.length).toBeGreaterThan(0);
    expect(sensitive.redactedSummary).not.toContain('9876543210');
    expect(sensitive.redactedSummary).not.toContain('1234 5678 9012');
    expect(sensitive.redactedSummary).not.toContain('482910');

    const text = buildAppealSummaryText({
      snapshot: snap,
      checkedIds: [snap.evidenceChecklist[0].id],
      prepInput: {
        incidentDate: '2026-12-28',
        routeHint: 'Route 12 card no: ABC123456',
        summary: 'Rejected; call 9876543210',
      },
    });
    expect(text).toContain('BMTC & KSRTC');
    expect(text).toContain('Does not guarantee');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('ABC123456');
    expect(text).not.toMatch(/Level 5/);
  });
});
