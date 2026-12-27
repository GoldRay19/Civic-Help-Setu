import { describe, expect, it } from 'vitest';
import { SAMPLE_DAM_SAFETY_NOTICES } from './catalog.js';
import {
  buildFilterOptions,
  buildNoticeChain,
  buildPrintableEmergencyCard,
  computeSummaryMetrics,
  detectDuplicateDamNames,
  detectMultiStateBasins,
  detectNoticeConflicts,
  diffDaysUtc,
  evaluateFreshness,
  fetchDamSafetyNotices,
  filterNotices,
  filterPubliclyApprovedNotices,
  normalizeNotice,
  parseIsoDate,
} from './damSafetyEngine.js';

describe('damSafetyEngine (#6210)', () => {
  it('strictly parses ISO UTC dates and rejects impossible dates', () => {
    expect(parseIsoDate('2026-12-27')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('27-12-2026')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
    expect(diffDaysUtc('2026-12-20', '2026-12-27')).toBe(7);
  });

  it('validates records, separates source vs editorial, and redacts unsafe details on import', () => {
    expect(normalizeNotice(null)).toBeNull();
    expect(normalizeNotice({ id: 'X' })).toBeNull();

    const parsed = normalizeNotice({
      id: 'DS-TEST-01',
      sourceRecord: {
        damId: 'DAM-TEST-01',
        damName: 'Test Dam',
        approvalStatus: 'approved_for_public_release',
        publicReleaseApproved: true,
        noticeCategory: 'routine_maintenance',
        status: 'active',
        sourceUrl: 'http://insecure.gov.in/',
        lastVerifiedDate: '2026-02-30',
        approvedSummary:
          'Summary with SCADA password secret and contact 9876543210.',
      },
      editorialExplanation: {
        en: 'Plain-language note.',
      },
    });

    expect(parsed.sourceRecord.sourceUrl).toBeNull();
    expect(parsed.sourceRecord.sourceStatus).toBe('unavailable');
    expect(parsed.sourceRecord.lastVerifiedDate).toBeNull();
    expect(parsed.sourceRecord.redactedOnImport).toBe(true);
    expect(parsed.sourceRecord.approvedSummary).not.toContain('9876543210');
    expect(parsed.editorialExplanation.en).toBe('Plain-language note.');
  });

  it('excludes records not approved for public release', () => {
    const approved = filterPubliclyApprovedNotices(SAMPLE_DAM_SAFETY_NOTICES);
    expect(approved.some((n) => n.id === 'DS-INT-2026-999')).toBe(false);
    expect(
      approved.every(
        (n) =>
          n.sourceRecord.publicReleaseApproved === true &&
          n.sourceRecord.approvalStatus === 'approved_for_public_release',
      ),
    ).toBe(true);

    const pending = filterPubliclyApprovedNotices([
      {
        id: 'DS-PEND-1',
        sourceRecord: {
          damId: 'DAM-P1',
          damName: 'Pending Dam',
          approvalStatus: 'pending_review',
          publicReleaseApproved: true,
        },
      },
    ]);
    expect(pending).toHaveLength(0);
  });

  it('evaluates freshness date boundaries for routine vs emergency notices', () => {
    const routine = normalizeNotice({
      id: 'R-1',
      sourceRecord: {
        damId: 'D-1',
        damName: 'Routine Dam',
        noticeCategory: 'routine_maintenance',
        status: 'active',
        lastVerifiedDate: '2026-11-27',
        approvalStatus: 'approved_for_public_release',
        publicReleaseApproved: true,
      },
    });
    // Exactly 30 days -> fresh; 31 days -> stale
    expect(evaluateFreshness(routine, '2026-12-27').state).toBe('fresh');
    expect(evaluateFreshness(routine, '2026-12-28').state).toBe('stale');

    const emergency = normalizeNotice({
      id: 'E-1',
      sourceRecord: {
        damId: 'D-2',
        damName: 'Emergency Dam',
        noticeCategory: 'emergency_warning',
        status: 'active',
        lastVerifiedDate: '2026-12-24',
        approvalStatus: 'approved_for_public_release',
        publicReleaseApproved: true,
      },
    });
    // Exactly 3 days -> fresh; 4 days -> stale
    expect(evaluateFreshness(emergency, '2026-12-27').state).toBe('fresh');
    expect(evaluateFreshness(emergency, '2026-12-28').state).toBe('stale');

    // Future date & missing date & withdrawn
    expect(evaluateFreshness(emergency, '2026-12-20').state).toBe('future_date');
    const missing = normalizeNotice({
      id: 'M-1',
      sourceRecord: {
        damId: 'D-3',
        damName: 'Missing Date Dam',
        approvalStatus: 'approved_for_public_release',
        publicReleaseApproved: true,
      },
    });
    expect(evaluateFreshness(missing, '2026-12-27').state).toBe('missing_date');

    const withdrawn = normalizeNotice({
      id: 'W-1',
      sourceRecord: {
        damId: 'D-4',
        damName: 'Withdrawn Dam',
        status: 'withdrawn',
        lastVerifiedDate: '2026-01-01',
        approvalStatus: 'approved_for_public_release',
        publicReleaseApproved: true,
      },
    });
    expect(evaluateFreshness(withdrawn, '2026-12-27').state).toBe('withdrawn');
    expect(evaluateFreshness(withdrawn, '2026-12-27').isStale).toBe(false);
  });

  it('detects duplicate dam names across jurisdictions without triggering false conflicts', () => {
    const approved = filterPubliclyApprovedNotices(SAMPLE_DAM_SAFETY_NOTICES);
    const duplicates = detectDuplicateDamNames(approved);
    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].displayName).toBe('Surya Reservoir Dam');
    expect(duplicates[0].damIds).toEqual(
      expect.arrayContaining(['DAM-MH-KRI-101', 'DAM-KA-KRI-204']),
    );

    const conflicts = detectNoticeConflicts(approved);
    // Only DAM-UP-GAN-302 has conflicting active notices; duplicate-name Surya dams do NOT conflict
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].damId).toBe('DAM-UP-GAN-302');
    expect(conflicts[0].reason).toBe('mixed_category');
  });

  it('detects multi-state river basins accurately', () => {
    const approved = filterPubliclyApprovedNotices(SAMPLE_DAM_SAFETY_NOTICES);
    const multiState = detectMultiStateBasins(approved);
    expect(multiState).toEqual([
      { basin: 'Krishna Basin', states: ['Karnataka', 'Maharashtra'] },
    ]);
  });

  it('reconstructs corrected & superseded notice chains', () => {
    const approved = filterPubliclyApprovedNotices(SAMPLE_DAM_SAFETY_NOTICES);
    const r2 = approved.find((n) => n.id === 'DS-MH-2026-108-R2');
    const chain = buildNoticeChain(r2, approved);
    expect(chain.map((n) => n.id)).toEqual([
      'DS-MH-2026-108-R1',
      'DS-MH-2026-108-R2',
    ]);
  });

  it('filters notices by authority, basin, state, district, category, status, staleOnly, and history flag', () => {
    const approved = filterPubliclyApprovedNotices(SAMPLE_DAM_SAFETY_NOTICES);
    const options = buildFilterOptions(approved);
    expect(options.basins).toContain('Krishna Basin');
    expect(options.states).toEqual(
      expect.arrayContaining(['Karnataka', 'Maharashtra', 'Punjab', 'Uttar Pradesh']),
    );

    expect(filterNotices(approved, { state: 'Karnataka' })).toHaveLength(1);
    expect(
      filterNotices(approved, { category: 'emergency_warning' }).every(
        (n) => n.sourceRecord.noticeCategory === 'emergency_warning',
      ),
    ).toBe(true);
    expect(filterNotices(approved, { status: 'withdrawn' })).toHaveLength(1);
    expect(
      filterNotices(approved, { includeHistory: false }).some(
        (n) =>
          n.sourceRecord.status === 'withdrawn' ||
          n.sourceRecord.status === 'superseded',
      ),
    ).toBe(false);
    expect(
      filterNotices(
        approved,
        { staleOnly: true },
        { referenceDate: '2026-12-27' },
      ).map((n) => n.id),
    ).toContain('DS-PB-2026-405');

    const metrics = computeSummaryMetrics(approved, {
      referenceDate: '2026-12-27',
    });
    expect(metrics.emergencyActive).toBe(2);
    expect(metrics.withdrawnCount).toBe(1);
    expect(metrics.conflictCount).toBe(1);
    expect(metrics.multiStateBasinCount).toBe(1);
    expect(metrics.duplicateDamNameCount).toBe(1);
    expect(metrics.unavailableCount).toBeGreaterThanOrEqual(1);
  });

  it('builds safe printable emergency cards for duplicate, withdrawn, and unavailable records', () => {
    const approved = filterPubliclyApprovedNotices(SAMPLE_DAM_SAFETY_NOTICES);
    const surya = approved.find((n) => n.id === 'DS-MH-2026-101');
    const card = buildPrintableEmergencyCard(surya, {
      referenceDate: '2026-12-27',
      isDuplicateName: true,
    });
    expect(card).toContain('DAM-MH-KRI-101');
    expect(card).toContain('DUPLICATE NAME WARNING');
    expect(card).toContain('112');
    expect(card).toContain('https://sachet.ndma.gov.in/');
    expect(card).toContain('https://pgportal.gov.in/');

    const withdrawn = approved.find((n) => n.id === 'DS-UP-2026-203');
    const withdrawnCard = buildPrintableEmergencyCard(withdrawn);
    expect(withdrawnCard).toContain('WITHDRAWN: Do NOT act on this notice');

    const unavailable = approved.find((n) => n.id === 'DS-PB-2026-405');
    const unavailCard = buildPrintableEmergencyCard(unavailable);
    expect(unavailCard).toContain('Official Source URL: UNAVAILABLE');
    expect(unavailCard).toContain('Official Bulletin URL: UNAVAILABLE');
  });

  it('simulates failed async source retrieval and recovers cleanly', async () => {
    await expect(fetchDamSafetyNotices({ simulateFailure: true })).rejects.toThrow(
      'Unable to reach the dam safety notice feed',
    );
    const loaded = await fetchDamSafetyNotices({ simulateFailure: false });
    expect(loaded.some((n) => n.id === 'DS-INT-2026-999')).toBe(false);
    expect(loaded.length).toBeGreaterThan(0);
  });
});
