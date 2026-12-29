import { describe, expect, it } from 'vitest';
import {
  DEMO_OFFICIAL_ADVISORIES,
  OFFICIAL_SOURCES,
  SEED_PASSENGER_REPORTS,
} from './catalog.js';
import {
  appendAuditEntry,
  applyConflictReviewTransition,
  buildFormulaSafeCsvExport,
  buildSafeJsonExport,
  detectConflicts,
  evaluateDisruptionTimeline,
  evaluateSourceFreshness,
  getAllowedTransitions,
  getPassengerRightsGuidance,
  resolveAuthorityRoute,
  verifyAuditChain,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('classifies fresh, due_for_review, stale, and missing states deterministically', () => {
    const helplineSource = {
      id: 's1',
      coverage: 'verified',
      freshnessPolicy: 'service_helpline',
      lastVerifiedDate: '2026-12-20',
    };
    expect(evaluateSourceFreshness(helplineSource, '2026-12-29').status).toBe('fresh');
    expect(evaluateSourceFreshness(helplineSource, '2027-01-15').status).toBe('due_for_review');
    expect(evaluateSourceFreshness(helplineSource, '2027-02-01').status).toBe('stale');

    const missingSource = OFFICIAL_SOURCES.find((s) => s.coverage === 'missing');
    expect(evaluateSourceFreshness(missingSource, '2026-12-29').status).toBe('missing');
  });
});

describe('resolveAuthorityRoute', () => {
  it('routes Indian Railways to RailMadad and Central RTI regardless of state selection', () => {
    const route = resolveAuthorityRoute({
      jurisdictionId: 'maharashtra',
      mode: 'long_distance_rail',
      disruptionType: 'fare_or_refund_dispute',
      priorGrievanceFiled: true,
    });
    expect(route.primaryAuthorities.map((a) => a.id)).toContain('indian-railways');
    expect(route.escalationAuthorities.map((a) => a.id)).toEqual(
      expect.arrayContaining(['cpgrams', 'nch-consumer', 'ejagriti']),
    );
    expect(route.rtiAuthority.id).toBe('rti-central');
    expect(route.nonDeterminationNotice).toMatch(/never issues official determinations/i);
  });

  it('routes Delhi metro to DMRC and flags that RailMadad and Central RTI do not apply', () => {
    const route = resolveAuthorityRoute({
      jurisdictionId: 'delhi',
      mode: 'metro_rail',
      disruptionType: 'accessibility_failure',
      hasAccessibilityImpact: true,
    });
    expect(route.primaryAuthorities.map((a) => a.id)).toContain('dmrc-delhi');
    expect(route.escalationAuthorities.map((a) => a.id)).toContain('depwd');
    expect(route.rtiAuthority.id).toBe('rti-delhi');
    expect(route.uncertaintyFlags.some((f) => f.code === 'no_railmadad_for_metro')).toBe(true);
    expect(
      route.uncertaintyFlags.some((f) => f.code === 'central_rti_unsupported_for_local_bus_metro'),
    ).toBe(true);
  });

  it('surfaces missing metro portal uncertainty without inventing unverified links', () => {
    const route = resolveAuthorityRoute({
      jurisdictionId: 'karnataka',
      mode: 'metro_rail',
    });
    expect(route.primaryAuthorities).toHaveLength(0);
    expect(route.uncertaintyFlags.some((f) => f.code === 'missing_metro_portal')).toBe(true);
    expect(route.sources.some((s) => s.coverage === 'missing' && s.safeUrl === null)).toBe(true);
  });

  it('routes Maharashtra city bus to both PMPML and BEST with rationale steps', () => {
    const route = resolveAuthorityRoute({
      jurisdictionId: 'maharashtra',
      mode: 'city_bus',
      disruptionType: 'route_diversion',
    });
    expect(route.primaryAuthorities.map((a) => a.id)).toEqual(['pmpml-pune', 'best-mumbai']);
    expect(route.rationale.length).toBeGreaterThanOrEqual(2);
    expect(route.stages).toHaveLength(5);
  });

  it('flags unsupported city bus mode under national_rail jurisdiction', () => {
    const route = resolveAuthorityRoute({
      jurisdictionId: 'national_rail',
      mode: 'city_bus',
    });
    expect(
      route.uncertaintyFlags.some((f) => f.code === 'unsupported_mode_for_jurisdiction'),
    ).toBe(true);
  });
});

describe('evaluateDisruptionTimeline', () => {
  it('detects overdue restoration independently of actual resumption', () => {
    const overdue = DEMO_OFFICIAL_ADVISORIES.find((a) => a.id === 'ADV-DEMO-101');
    const result = evaluateDisruptionTimeline(overdue, '2026-12-29');
    expect(result.status).toBe('restoration_overdue');
    expect(result.targetRestorationDate).toBe('2026-12-24');
    expect(result.daysPastTarget).toBe(5);
    expect(result.serviceResumed).toBe(false);
  });

  it('keeps open refund claim window separate from resumed rail service', () => {
    const railAdv = DEMO_OFFICIAL_ADVISORIES.find((a) => a.id === 'ADV-DEMO-103');
    const result = evaluateDisruptionTimeline(railAdv, '2026-12-29');
    expect(result.status).toBe('resumed_per_notice');
    expect(result.serviceResumed).toBe(true);
    expect(result.refundWindowStatus).toBe('open');
    expect(result.daysUntilRefundClose).toBe(7);
  });
});

describe('getPassengerRightsGuidance', () => {
  it('scopes rail grievance rights to rail modes and includes accessibility when flagged', () => {
    const busRights = getPassengerRightsGuidance({
      mode: 'city_bus',
      disruptionType: 'route_diversion',
      hasAccessibilityImpact: true,
    });
    expect(busRights.some((r) => r.id === 'right-rail-grievance')).toBe(false);
    expect(busRights.some((r) => r.id === 'right-accessibility-standards')).toBe(true);

    const railRights = getPassengerRightsGuidance({
      mode: 'long_distance_rail',
      disruptionType: 'fare_or_refund_dispute',
    });
    expect(railRights.some((r) => r.id === 'right-rail-grievance')).toBe(true);
  });
});

describe('detectConflicts and review state machine', () => {
  it('detects overdue advisories, contradictory resumption, accessibility gap, and missing advisory', () => {
    const conflicts = detectConflicts(
      DEMO_OFFICIAL_ADVISORIES,
      SEED_PASSENGER_REPORTS,
      '2026-12-29',
    );
    const types = new Set(conflicts.map((c) => c.conflictType));
    expect(types.has('route_diversion_mismatch')).toBe(true);
    expect(types.has('contradictory_resumption')).toBe(true);
    expect(types.has('accessibility_gap_unreported')).toBe(true);
    expect(types.has('missing_official_advisory')).toBe(true);
  });

  it('enforces allowed review transitions and records redacted SHA-256 hash-chained entries', () => {
    expect(getAllowedTransitions('open')).toContain('under_review');
    expect(getAllowedTransitions('open')).not.toContain('resolved_note_added');

    const bad = applyConflictReviewTransition({
      conflictId: 'CNF-1',
      currentStatus: 'open',
      nextStatus: 'resolved_note_added',
      note: 'Premature close',
    });
    expect(bad.ok).toBe(false);

    const step1 = applyConflictReviewTransition({
      conflictId: 'CNF-1',
      currentStatus: 'open',
      nextStatus: 'under_review',
      note: 'Checking notice; contact rider@example.com or 9876543210',
      timestamp: '2026-12-29T10:00:00Z',
    });
    expect(step1.ok).toBe(true);
    expect(step1.redactedCount).toBe(2);
    expect(step1.entry.note).toContain('[REDACTED_EMAIL]');
    expect(step1.entry.note).toContain('[REDACTED_PHONE]');
    expect(verifyAuditChain(step1.auditLog).valid).toBe(true);

    const tampered = step1.auditLog.map((e, i) =>
      i === 0 ? { ...e, note: 'tampered text' } : e,
    );
    expect(verifyAuditChain(tampered).valid).toBe(false);
    expect(verifyAuditChain(tampered).brokenAtIndex).toBe(0);
  });

  it('detects prevHash chain breaks across multiple audit entries', () => {
    const first = appendAuditEntry([], {
      action: 'create',
      targetId: 'CNF-1',
      fromStatus: 'open',
      toStatus: 'under_review',
      note: 'Initial triage note',
      timestamp: '2026-12-29T10:00:00Z',
    });
    const second = appendAuditEntry(first.auditLog, {
      action: 'escalate',
      targetId: 'CNF-1',
      fromStatus: 'under_review',
      toStatus: 'escalated_for_check',
      note: 'Second triage note',
      timestamp: '2026-12-29T10:05:00Z',
    });
    expect(verifyAuditChain(second.auditLog).valid).toBe(true);
    const brokenPrev = [second.auditLog[0], { ...second.auditLog[1], prevHash: 'f'.repeat(64) }];
    expect(verifyAuditChain(brokenPrev).valid).toBe(false);
    expect(verifyAuditChain(brokenPrev).brokenAtIndex).toBe(1);
  });
});

describe('formula-safe CSV and JSON exports', () => {
  it('neutralizes formula injection payloads in CSV export and preserves origin labels', () => {
    const csv = buildFormulaSafeCsvExport({
      advisories: DEMO_OFFICIAL_ADVISORIES.slice(0, 1),
      passengerReports: [
        {
          id: 'RPT-INJ',
          jurisdictionId: 'maharashtra',
          mode: 'city_bus',
          disruptionType: 'route_diversion',
          corridorLabel: '=HYPERLINK("https://evil.example","click")',
          observedDate: '2026-12-29',
          maskedRef: '+SUM(A1:A2)',
          summary: '@cmd|\' /C calc\'!A0',
        },
      ],
    });
    expect(csv).toContain(`"'=HYPERLINK`);
    expect(csv).toContain(`"'+SUM(A1:A2)"`);
    expect(csv).toContain(`"'@cmd`);
    expect(csv).toContain('"illustrative_demo"');
    expect(csv).toContain('"user_submitted_unverified"');
  });

  it('produces JSON export with disclaimer and auditChainStatus', () => {
    const raw = buildSafeJsonExport({
      jurisdictionId: 'delhi',
      mode: 'metro_rail',
      referenceDate: '2026-12-29',
      advisories: DEMO_OFFICIAL_ADVISORIES.slice(0, 1),
      passengerReports: SEED_PASSENGER_REPORTS.slice(0, 1),
      auditLog: [],
    });
    const parsed = JSON.parse(raw);
    expect(parsed.disclaimer).toMatch(/Does not constitute an official determination/i);
    expect(parsed.auditChainStatus.valid).toBe(true);
    expect(parsed.unverifiedPassengerReports[0].verificationStatus).toBe('unverified');
  });
});
