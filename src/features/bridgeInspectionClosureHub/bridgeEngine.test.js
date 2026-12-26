import { describe, expect, it } from 'vitest';
import { DEFAULT_REFERENCE_DATE, SAMPLE_BRIDGE_NOTICES } from './catalog.js';
import {
  buildFilterOptions,
  buildNoticeChain,
  buildPrintableSummary,
  buildTimestampedHistory,
  computeSummaryMetrics,
  dateRangesOverlap,
  daysBetween,
  detectNoticeConflicts,
  evaluateStaleness,
  fetchBridgeNotices,
  filterNotices,
  getApprovedDetours,
  getLocalizedBridgeName,
  getSupersededDetours,
  getVerifiedEmergencyContacts,
  isNoticeEffectiveOn,
  normalizeNotice,
  parseIsoDate,
  validateNotice,
} from './bridgeEngine.js';

const normalizedSample = SAMPLE_BRIDGE_NOTICES.map(normalizeNotice);

describe('bridgeEngine — parsing, dates & validation', () => {
  it('parses valid ISO dates and rejects impossible calendar dates', () => {
    expect(parseIsoDate('2026-12-26')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('not-a-date')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('evaluates exact date boundaries and open-ended windows', () => {
    const notice = { effectiveFrom: '2026-12-20', effectiveTo: '2026-12-25' };
    expect(isNoticeEffectiveOn(notice, '2026-12-19')).toBe(false);
    expect(isNoticeEffectiveOn(notice, '2026-12-20')).toBe(true);
    expect(isNoticeEffectiveOn(notice, '2026-12-25')).toBe(true);
    expect(isNoticeEffectiveOn(notice, '2026-12-26')).toBe(false);

    const openEnded = { effectiveFrom: '2026-12-01', effectiveTo: null };
    expect(isNoticeEffectiveOn(openEnded, '2027-06-01')).toBe(true);
    expect(dateRangesOverlap(openEnded, { effectiveFrom: '2027-01-01', effectiveTo: '2027-01-05' })).toBe(true);
    expect(daysBetween('2026-12-01', '2026-12-15')).toBe(14);
  });

  it('flags overdue verification dates as stale and spares terminal historical records', () => {
    const staleNotice = normalizedSample.find((n) => n.id === 'BR-IND-2026-601');
    const staleResult = evaluateStaleness(staleNotice, '2026-12-26', 14);
    expect(staleResult.isStale).toBe(true);
    expect(staleResult.ageDays).toBe(25);

    const freshBoundary = { status: 'active', lastVerifiedDate: '2026-12-12' };
    expect(evaluateStaleness(freshBoundary, '2026-12-26', 14).isStale).toBe(false);
    expect(evaluateStaleness(freshBoundary, '2026-12-27', 14).isStale).toBe(true);

    const superseded = normalizedSample.find((n) => n.id === 'BR-IND-2026-301');
    expect(evaluateStaleness(superseded, '2026-12-26', 14).isStale).toBe(false);
  });

  it('validates required provenance fields and inverted date ranges', () => {
    expect(validateNotice(normalizedSample[0]).valid).toBe(true);

    const bad = validateNotice({
      id: '',
      bridgeName: 'Test Bridge',
      district: 'Pune',
      jurisdiction: 'Maharashtra',
      issuingAuthority: 'PWD',
      publicationDate: '2026-12-20',
      effectiveFrom: '2026-12-25',
      effectiveTo: '2026-12-20',
      officialSourceUrl: 'http://insecure.example.gov.in',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors).toContain('Missing notice id.');
    expect(bad.errors).toContain('effectiveTo cannot precede effectiveFrom.');
    expect(bad.errors).toContain('officialSourceUrl must be a valid HTTPS URL.');
  });

  it('marks unavailable official sources cleanly and strips unsafe URLs during normalization', () => {
    const sanitized = normalizeNotice({
      id: 'BAD-URL-1',
      bridgeName: 'Test',
      district: 'Test',
      jurisdiction: 'Test',
      issuingAuthority: 'PWD',
      officialSourceUrl: 'javascript:alert(1)',
      summary: 'Crack width 12mm observed. Call 9876543210.',
    });
    expect(sanitized.officialSourceUrl).toBeNull();
    expect(sanitized.sourceAvailability).toBe('unavailable');
    expect(sanitized.wasSanitized).toBe(true);
    expect(sanitized.summary).not.toContain('9876543210');
    expect(sanitized.summary).not.toContain('12mm');
  });
});

describe('bridgeEngine — detours, conflicts, chains & multi-agency scenarios', () => {
  it('returns only authority-approved detours and separates superseded detours', () => {
    const amended = normalizedSample.find((n) => n.id === 'BR-IND-2026-302');
    const approved = getApprovedDetours(amended);
    const superseded = getSupersededDetours(amended);
    expect(approved).toHaveLength(1);
    expect(approved[0].id).toBe('DET-302-NEW');
    expect(superseded).toHaveLength(1);
    expect(superseded[0].id).toBe('DET-301-OLD');

    const unpublished = normalizedSample.find((n) => n.id === 'BR-IND-2026-601');
    expect(getApprovedDetours(unpublished)).toHaveLength(0);
  });

  it('detects multi-agency contradictions without flagging properly superseded chains', () => {
    const conflicts = detectNoticeConflicts(normalizedSample);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].bridgeId).toBe('BRG-GODAVARI-BYPASS');
    expect(conflicts[0].noticeIds).toEqual(['BR-IND-2026-101', 'BR-IND-2026-102']);
    expect(conflicts[0].reasons.some((r) => r.type === 'status_contradiction')).toBe(true);
    expect(conflicts[0].reasons.some((r) => r.type === 'mode_contradiction')).toBe(true);
    expect(conflicts[0].reasons.some((r) => r.type === 'multi_agency_detour_mismatch')).toBe(true);

    // BR-IND-2026-301 / 302 share a bridge but 302 explicitly supersedes 301
    expect(conflicts.some((c) => c.noticeIds.includes('BR-IND-2026-302'))).toBe(false);
  });

  it('builds chronological notice chains and merged timestamped histories', () => {
    const amended = normalizedSample.find((n) => n.id === 'BR-IND-2026-302');
    const chain = buildNoticeChain(amended, normalizedSample);
    expect(chain.map((n) => n.id)).toEqual(['BR-IND-2026-302', 'BR-IND-2026-301']);

    const history = buildTimestampedHistory(amended, normalizedSample);
    expect(history.length).toBe(4);
    expect(Date.parse(history[0].timestamp)).toBeGreaterThanOrEqual(
      Date.parse(history[history.length - 1].timestamp),
    );
    expect(history.some((e) => e.eventType === 'detour_changed')).toBe(true);
    expect(history.some((e) => e.eventType === 'superseded')).toBe(true);
  });

  it('handles phased closure metadata and distinct mode restrictions', () => {
    const phased = normalizedSample.find((n) => n.id === 'BR-IND-2026-201');
    expect(phased.status).toBe('phased');
    expect(phased.phases).toHaveLength(3);
    expect(phased.vehicleRestrictions.pedestrian.status).toBe('allowed');
    expect(phased.vehicleRestrictions.twoWheeler.status).toBe('restricted');
    expect(phased.vehicleRestrictions.heavyVehicle.status).toBe('prohibited');
  });

  it('filters by bridge, road authority, district, jurisdiction, mode, local name, and flag state', () => {
    const conflicts = detectNoticeConflicts(normalizedSample);
    const options = buildFilterOptions(normalizedSample);
    expect(options.districts).toContain('Nashik');
    expect(options.authorities).toContain('State Public Works Department (Illustrative)');

    expect(
      filterNotices(normalizedSample, { district: 'Mysuru' }, { conflicts }).map((n) => n.id),
    ).toEqual(['BR-IND-2026-201']);

    // Multi-agency secondary road authority matches
    expect(
      filterNotices(
        normalizedSample,
        { authority: 'State Public Works Department (Illustrative)' },
        { conflicts },
      ).map((n) => n.id),
    ).toEqual(['BR-IND-2026-101']);

    // Local language query matches bridge
    expect(
      filterNotices(normalizedSample, { query: 'कावेरी' }, { conflicts }).map((n) => n.id),
    ).toEqual(['BR-IND-2026-201']);

    // Travel mode filter returns only restricted/prohibited notices for pedestrians
    expect(
      filterNotices(normalizedSample, { mode: 'pedestrian' }, { conflicts }).map((n) => n.id),
    ).toEqual(['BR-IND-2026-101']);

    // Flagged-only includes conflicts, stale, and unavailable sources
    const flaggedIds = filterNotices(
      normalizedSample,
      { flagsOnly: true },
      { conflicts, referenceDate: DEFAULT_REFERENCE_DATE },
    ).map((n) => n.id);
    expect(flaggedIds).toContain('BR-IND-2026-101');
    expect(flaggedIds).toContain('BR-IND-2026-102');
    expect(flaggedIds).toContain('BR-IND-2026-601');
    expect(flaggedIds).not.toContain('BR-IND-2026-501');

    const metrics = computeSummaryMetrics(normalizedSample, {
      conflicts,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(metrics.conflictsCount).toBe(1);
    expect(metrics.staleCount).toBe(1);
  });

  it('localizes bridge names, verifies emergency contacts, and builds printable summary with citations', () => {
    const notice = normalizedSample.find((n) => n.id === 'BR-IND-2026-101');
    expect(getLocalizedBridgeName(notice, 'hi')).toContain('रिवरफ्रंट बाईपास पुल');
    expect(getVerifiedEmergencyContacts().some((c) => c.shortNumber === '112')).toBe(true);

    const conflicts = detectNoticeConflicts(normalizedSample);
    const summary = buildPrintableSummary({ notice, conflicts, referenceDate: DEFAULT_REFERENCE_DATE });
    expect(summary).toContain('Jurisdiction: Maharashtra');
    expect(summary).toContain('https://nhai.gov.in/');
    expect(summary).toContain('CONFLICT WARNING');
    expect(summary).toContain('Old Station Link Bridge');
    expect(summary).toContain('ERSS 112');
  });

  it('supports simulated async source retrieval success and failure', async () => {
    const loaded = await fetchBridgeNotices({ simulateFailure: false });
    expect(loaded.length).toBe(SAMPLE_BRIDGE_NOTICES.length);
    await expect(fetchBridgeNotices({ simulateFailure: true })).rejects.toThrow(
      /temporarily unavailable/i,
    );
  });
});
