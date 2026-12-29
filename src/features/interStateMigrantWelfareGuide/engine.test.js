import { describe, it, expect } from 'vitest';
import {
  evaluateSourceFreshness,
  resolveStateProfile,
  resolveGuidancePlan,
  filterSources,
  buildRedactedExport,
  buildCorrectionDraft,
  getSourceById,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('marks recent verified HTTPS source as verified', () => {
    const res = evaluateSourceFreshness(getSourceById('src-eshram'), '2026-12-30');
    expect(res.status).toBe('verified');
    expect(res.isTrustworthy).toBe(true);
    expect(res.needsReverification).toBe(false);
  });

  it('marks UPBOCW source (>180 days old) as stale', () => {
    const res = evaluateSourceFreshness(getSourceById('src-state-up'), '2026-12-30');
    expect(res.status).toBe('stale');
    expect(res.needsReverification).toBe(true);
    expect(res.ageDays).toBeGreaterThan(180);
  });

  it('handles conflicting, expired, unavailable, and missing-metadata records transparently', () => {
    expect(evaluateSourceFreshness(getSourceById('src-edge-conflicting-bocw'), '2026-12-30').status).toBe('conflicting');
    expect(evaluateSourceFreshness(getSourceById('src-edge-expired-circular'), '2026-12-30').status).toBe('expired');
    expect(evaluateSourceFreshness(getSourceById('src-edge-unavailable-subportal'), '2026-12-30').status).toBe('unavailable');
    expect(evaluateSourceFreshness(null, '2026-12-30').status).toBe('unavailable');

    const missingDate = evaluateSourceFreshness(
      { id: 'x', url: 'https://labour.gov.in/', lastVerifiedDate: '', dataStatus: 'verified' },
      '2026-12-30',
    );
    expect(missingDate.status).toBe('missing_metadata');
    expect(missingDate.needsReverification).toBe(true);
  });
});

describe('resolveStateProfile & corridor branching', () => {
  it('falls back safely when state is unknown', () => {
    const res = resolveStateProfile('unknown-state');
    expect(res.usedFallback).toBe(true);
    expect(res.profile.id).toBe('other-fallback');
  });

  it('builds inter-state construction + contractor guidance with BOCW conflict warning', () => {
    const plan = resolveGuidancePlan({
      originStateId: 'bihar',
      destinationStateId: 'maharashtra',
      sectorId: 'construction',
      hiringMode: 'contractor',
      rationCardType: 'nfsa-phh-aay',
      daysAtDestination: '95',
      hasEshramUan: true,
      hasOriginBocw: true,
    });

    expect(plan.meta.isInterState).toBe(true);
    expect(plan.meta.isFallbackCorridor).toBe(false);
    expect(plan.registrationTracks.some((t) => t.id === 'track-bocw')).toBe(true);
    expect(plan.registrationTracks.some((t) => t.id === 'track-ismw')).toBe(true);
    expect(plan.registrationTracks[0].title).toContain('Do NOT Re-register');
    expect(plan.rationGuidance.status).toBe('eligible_to_try');
    expect(plan.transparencyWarnings.some((w) => w.includes('BOCW portability'))).toBe(true);
  });

  it('distinguishes same-state intra-state scenario and non-construction sectors', () => {
    const plan = resolveGuidancePlan({
      originStateId: 'maharashtra',
      destinationStateId: 'maharashtra',
      sectorId: 'factory-msme',
      hiringMode: 'direct',
      rationCardType: 'state-only',
    });

    expect(plan.meta.isInterState).toBe(false);
    expect(plan.registrationTracks.some((t) => t.id === 'track-bocw')).toBe(false);
    expect(plan.registrationTracks.some((t) => t.id === 'track-epfo-esic')).toBe(true);
    expect(plan.registrationTracks.some((t) => t.id === 'track-ismw')).toBe(false);
    expect(plan.rationGuidance.status).toBe('limited_portability');
    expect(plan.validation.warnings.some((w) => w.includes('same state'))).toBe(true);
  });

  it('handles missing ration card and unsupported fallback corridor transparently', () => {
    const plan = resolveGuidancePlan({
      originStateId: 'uttar-pradesh',
      destinationStateId: 'other-fallback',
      sectorId: 'domestic',
      hiringMode: 'self-employed',
      rationCardType: 'none-unsure',
    });

    expect(plan.meta.isFallbackCorridor).toBe(true);
    expect(plan.rationGuidance.status).toBe('missing_card');
    expect(plan.transparencyWarnings.some((w) => w.includes('Uttar Pradesh'))).toBe(true);
    expect(plan.transparencyWarnings.some((w) => w.includes('fallback'))).toBe(true);
  });

  it('surfaces emergency and safeguard alerts accurately', () => {
    const plan = resolveGuidancePlan({
      originStateId: 'bihar',
      destinationStateId: 'delhi',
      sectorId: 'construction',
      hiringMode: 'contractor',
      rationCardType: 'nfsa-phh-aay',
      immediateDanger: true,
      medicalEmergency: true,
      documentsWithheld: true,
      unpaidWages: true,
      agentFeeDemanded: true,
    });

    expect(plan.urgentAlerts.length).toBe(5);
    const numbers = plan.urgentAlerts.flatMap((a) => a.helplines);
    expect(numbers).toContain('112');
    expect(numbers).toContain('108');
    expect(numbers).toContain('1098');
    expect(numbers).toContain('15100');
    expect(numbers).toContain('14445');
  });
});

describe('filterSources, exports & correction drafts', () => {
  it('filters sources by status and search text', () => {
    const staleOnly = filterSources({ statusFilter: 'stale' });
    expect(staleOnly.length).toBeGreaterThan(0);
    expect(staleOnly.every((s) => s.freshness.status === 'stale')).toBe(true);

    const none = filterSources({ query: 'zzzz-no-match-999' });
    expect(none).toEqual([]);
  });

  it('redacts sensitive notes in txt, json, and csv exports and guards CSV formulas', () => {
    const input = {
      originStateId: 'bihar',
      destinationStateId: 'maharashtra',
      sectorId: 'construction',
      hiringMode: 'contractor',
      rationCardType: 'nfsa-phh-aay',
      notes: '=SUM(A1:A2) Aadhaar 1234 5678 9012 Phone 9876543210 OTP 4321',
    };

    const txt = buildRedactedExport(input, 'txt', '2026-12-30');
    expect(txt.content).not.toContain('1234 5678 9012');
    expect(txt.content).not.toContain('9876543210');
    expect(txt.content).not.toContain('4321');

    const json = buildRedactedExport(input, 'json', '2026-12-30');
    const parsed = JSON.parse(json.content);
    expect(parsed.redactedNotes).not.toContain('9876543210');

    const csv = buildRedactedExport(input, 'csv', '2026-12-30');
    expect(csv.content).toContain("'=SUM(A1:A2)");
  });

  it('builds sanitized correction drafts and rejects invalid URLs', () => {
    const bad = buildCorrectionDraft({
      issueType: 'broken_link',
      jurisdiction: 'Maharashtra',
      topic: 'Moved portal',
      officialUrl: 'javascript:alert(1)',
    });
    expect(bad.valid).toBe(false);

    const good = buildCorrectionDraft({
      issueType: 'stale',
      jurisdiction: 'Uttar Pradesh',
      topic: 'Updated UPBOCW circular',
      officialUrl: 'https://upbocw.in/',
      details: 'Call 9876543210 about Aadhaar 1234 5678 9012',
    });
    expect(good.valid).toBe(true);
    expect(good.text).not.toContain('9876543210');
    expect(good.text).not.toContain('1234 5678 9012');
  });
});
