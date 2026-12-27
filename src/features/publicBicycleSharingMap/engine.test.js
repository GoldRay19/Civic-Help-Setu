import { describe, it, expect } from 'vitest';
import {
  DEMO_DEFECT_REPORTS,
  DEMO_DOCK_STATIONS,
  ESCALATION_CHANNELS,
  JURISDICTION_RULES,
} from './catalog.js';
import {
  appendChangeHistory,
  buildPrintableSummary,
  canPerformAction,
  daysBetweenIso,
  detectDuplicateDefects,
  detectDuplicateDocks,
  evaluateRecordFreshness,
  filterDirectoryItems,
  groupRulesByJurisdiction,
} from './engine.js';

describe('freshness & expiry evaluation', () => {
  it('flags verified records strictly after 180 days as stale', () => {
    expect(daysBetweenIso('2026-06-30', '2026-12-27')).toBe(180);
    const exact = evaluateRecordFreshness(
      { verificationStatus: 'verified', lastVerifiedAt: '2026-06-30', publishedCapacity: 10 },
      '2026-12-27',
    );
    expect(exact.isStale).toBe(false);
    expect(exact.effectiveStatus).toBe('verified');

    const over = evaluateRecordFreshness(
      { verificationStatus: 'verified', lastVerifiedAt: '2026-06-29', publishedCapacity: 10 },
      '2026-12-27',
    );
    expect(over.isStale).toBe(true);
    expect(over.effectiveStatus).toBe('stale');
    expect(over.flags).toContain('stale');
  });

  it('flags missing verification dates as unverified and preserves special flags', () => {
    const missing = evaluateRecordFreshness({ verificationStatus: 'verified', lastVerifiedAt: '' });
    expect(missing.effectiveStatus).toBe('unverified');
    expect(missing.flags).toContain('unverified');

    const conflicting = evaluateRecordFreshness({
      verificationStatus: 'conflicting',
      lastVerifiedAt: '2026-12-20',
    });
    expect(conflicting.needsReview).toBe(true);
    expect(conflicting.flags).toContain('conflicting');
  });
});

describe('jurisdiction separation & filtering', () => {
  it('keeps national, state, district, municipal, and agency rules strictly separated', () => {
    const grouped = groupRulesByJurisdiction(JURISDICTION_RULES, '2026-12-27');
    expect(Object.keys(grouped)).toEqual(['national', 'state', 'district', 'municipal', 'agency']);
    expect(grouped.national.every((r) => r.jurisdiction === 'national')).toBe(true);
    expect(grouped.state.every((r) => r.jurisdiction === 'state')).toBe(true);
    expect(grouped.district.every((r) => r.jurisdiction === 'district')).toBe(true);
    expect(grouped.municipal.every((r) => r.jurisdiction === 'municipal')).toBe(true);
    expect(grouped.agency.every((r) => r.jurisdiction === 'agency')).toBe(true);
  });

  it('filters directory items by query, jurisdiction, status, corridor, and flagged toggle', () => {
    const byTier = filterDirectoryItems(DEMO_DOCK_STATIONS, { jurisdiction: 'agency' });
    expect(byTier.length).toBe(2);

    const byCorridor = filterDirectoryItems(DEMO_DOCK_STATIONS, { corridor: 'Market Loop' });
    expect(byCorridor.length).toBe(2);

    const onlyFlagged = filterDirectoryItems(DEMO_DOCK_STATIONS, { onlyFlagged: true });
    expect(onlyFlagged.every((d) => d.freshness.needsReview)).toBe(true);

    const none = filterDirectoryItems(DEMO_DOCK_STATIONS, { query: 'nonexistent-station-xyz' });
    expect(none).toEqual([]);
  });
});

describe('duplicate detection', () => {
  it('detects duplicate dock codes and matching name+ward entries', () => {
    const list = [
      { id: 'a', dockCode: 'PBS-01', name: 'Central Park', wardLabel: 'Ward 1' },
      { id: 'b', dockCode: 'pbs 01', name: 'Other Name', wardLabel: 'Ward 2' },
      { id: 'c', dockCode: 'PBS-03', name: 'Central Park', wardLabel: 'Ward 1' },
    ];
    const dupes = detectDuplicateDocks(list);
    expect(dupes.length).toBe(2);
    expect(dupes[0].reason).toBe('duplicate_dock_code');
    expect(dupes[1].reason).toBe('matching_name_and_ward');
  });

  it('detects duplicate defect reports within same dock, category, and 7-day window', () => {
    const matches = detectDuplicateDefects(
      {
        dockId: 'dock-d01',
        dockCode: 'PBS-DEMO-01',
        categoryId: 'dock_lock_failure',
        observedAt: '2026-12-27',
        summary: 'Bay 4 latch stuck again today',
      },
      DEMO_DEFECT_REPORTS,
    );
    expect(matches.length).toBe(1);
    expect(matches[0].existingId).toBe('def-demo-101');
  });

  it('does not flag reports from a different dock as duplicates', () => {
    const matches = detectDuplicateDefects(
      {
        dockId: 'dock-d04',
        dockCode: 'PBS-DEMO-04',
        categoryId: 'dock_lock_failure',
        observedAt: '2026-12-26',
        summary: 'Dock bay #4 latch fails to release cleanly without repeating unlock request.',
      },
      DEMO_DEFECT_REPORTS,
    );
    expect(matches).toEqual([]);
  });
});

describe('permissions & auditable change history', () => {
  it('blocks residents from modifying official verification status or audit history', () => {
    expect(canPerformAction('resident', 'create_local_draft')).toBe(true);
    expect(canPerformAction('resident', 'verify_record')).toBe(false);

    const target = JURISDICTION_RULES[2];
    const res = appendChangeHistory(target, {
      actorRole: 'resident',
      action: 'verified',
      summary: 'Attempting self verification',
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/not permitted/i);
  });

  it('allows reviewers to append redacted audit entries immutably', () => {
    const target = JURISDICTION_RULES[2];
    const prevLength = target.changeHistory.length;
    const res = appendChangeHistory(target, {
      actorRole: 'reviewer',
      action: 'verified',
      newStatus: 'verified',
      summary: 'Checked portal notice; remove phone 9876543210',
      timestamp: '2026-12-27T10:00:00Z',
    });
    expect(res.ok).toBe(true);
    expect(target.changeHistory.length).toBe(prevLength);
    expect(res.record.changeHistory.length).toBe(prevLength + 1);
    expect(res.record.verificationStatus).toBe('verified');
    expect(res.entry.summary).not.toContain('9876543210');
  });
});

describe('printable summary builder', () => {
  it('produces redacted plain-language summary with explicit non-official labels', () => {
    const summary = buildPrintableSummary({
      dock: DEMO_DOCK_STATIONS[0],
      draft: {
        dockCode: 'PBS-DEMO-01',
        categoryId: 'brake_or_steering',
        severity: 'critical_safety',
        observedAt: '2026-12-27',
        summary: 'Loose front brake; call 9876543210',
      },
      checkedEvidenceLabels: ['Dock code'],
      completedStepsCount: 3,
      totalStepsCount: 5,
      relatedRules: [JURISDICTION_RULES[0]],
      escalationChannels: ESCALATION_CHANNELS,
      asOfDate: '2026-12-27',
    });

    expect(summary).toContain('NOT a government authority');
    expect(summary).toContain('USER-ENTERED LOCAL DRAFT (UNVERIFIED');
    expect(summary).toContain('NOT CONNECTED');
    expect(summary).not.toContain('9876543210');
    expect(summary).toContain('3/5 steps completed');
  });
});
