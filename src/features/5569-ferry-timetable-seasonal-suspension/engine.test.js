import { describe, it, expect } from 'vitest';
import {
  addPublicRecord,
  addReviewerNote,
  buildPrintableSummary,
  buildRecord,
  buildVersionChain,
  classifyReviewFlags,
  detectConflicts,
  detectDuplicates,
  evaluateFreshness,
  filterRecords,
  getProgress,
  groupRulesByJurisdiction,
  matchesQuery,
} from './engine.js';
import {
  AUTHORITY_SOURCES,
  CATALOG_REFERENCE_DATE,
  EVIDENCE_CHECKLIST,
  FERRY_ROUTES,
  JURISDICTION_RULES,
  SAFETY_NOTICES,
} from './catalog.js';

describe('ferry timetable workspace helpers', () => {
  it('calculates progress for empty and populated lists', () => {
    expect(getProgress([{ id: 'a' }, { id: 'b' }], ['a']).percent).toBe(50);
    expect(getProgress([], []).percent).toBe(0);
  });

  it('searches checklist text case-insensitively', () => {
    expect(matchesQuery({ label: 'Seasonal notice', detail: 'Suspension dates' }, 'SUSPENSION')).toBe(true);
    expect(matchesQuery({ label: 'Fare', detail: 'Refund terms' }, 'terminal')).toBe(false);
  });

  it('creates a note without claiming live service status', () => {
    const value = buildRecord({
      title: 'Ferry',
      place: 'Island route',
      date: '',
      authority: 'Port office',
      category: 'No notice checked',
      notes: 'Check resumption date',
      completed: ['Review notices'],
    });
    expect(value).toContain('Island route');
    expect(value).toContain('Review notices');
    expect(value).toContain('not a live timetable');
  });
});

describe('ferry verification engine (#6106)', () => {
  it('keeps official authority sources valid and free of stale dates at catalog reference date', () => {
    for (const auth of AUTHORITY_SOURCES) {
      const freshness = evaluateFreshness(auth, { referenceDate: CATALOG_REFERENCE_DATE });
      expect(freshness.isStale).toBe(false);
      expect(auth.dataKind).toBe('official_reference');
    }
  });

  it('detects stale, missing, invalid, and future verification dates', () => {
    expect(
      evaluateFreshness(
        { recordType: 'route', lastVerifiedAt: '2026-05-15' },
        { referenceDate: '2026-12-27' },
      ).status,
    ).toBe('stale');

    expect(
      evaluateFreshness(
        { recordType: 'notice', lastVerifiedAt: '2026-11-01' },
        { referenceDate: '2026-12-27' },
      ).status,
    ).toBe('stale');

    expect(evaluateFreshness({ recordType: 'route', lastVerifiedAt: '' }).status).toBe('missing_date');
    expect(evaluateFreshness({ recordType: 'route', lastVerifiedAt: 'not-a-date' }).status).toBe('invalid_date');
    expect(
      evaluateFreshness(
        { recordType: 'route', lastVerifiedAt: '2027-01-10' },
        { referenceDate: '2026-12-27' },
      ).status,
    ).toBe('future_date');
  });

  it('detects duplicate clusters and conflicting schedules on same terminal pair', () => {
    const duplicates = detectDuplicates(FERRY_ROUTES);
    expect(duplicates.some((d) => d.recordIds.includes('route-river-east-conflict-a'))).toBe(true);
    expect(duplicates.some((d) => d.recordIds.includes('route-river-east-conflict-b'))).toBe(true);

    const conflicts = detectConflicts(FERRY_ROUTES);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].recordIds).toContain('route-river-east-conflict-a');
    expect(conflicts[0].recordIds).toContain('route-river-east-conflict-b');
  });

  it('classifies review flags for stale, superseded, conflicting, incomplete, and unavailable entries', () => {
    const all = [...FERRY_ROUTES, ...SAFETY_NOTICES];
    const duplicateIds = new Set(detectDuplicates(all).flatMap((d) => d.recordIds));
    const conflictIds = new Set(detectConflicts(all).flatMap((c) => c.recordIds));
    const ctx = { referenceDate: CATALOG_REFERENCE_DATE, duplicateIds, conflictIds };

    expect(classifyReviewFlags(FERRY_ROUTES.find((r) => r.id === 'route-coastal-main-v1'), ctx)).toContain('superseded');
    expect(classifyReviewFlags(FERRY_ROUTES.find((r) => r.id === 'route-island-monsoon-v1'), ctx)).toContain('stale');
    expect(classifyReviewFlags(FERRY_ROUTES.find((r) => r.id === 'route-estuary-incomplete-v1'), ctx)).toContain('incomplete');
    expect(classifyReviewFlags(FERRY_ROUTES.find((r) => r.id === 'route-delta-unavailable-v1'), ctx)).toContain('unavailable');
    expect(classifyReviewFlags(FERRY_ROUTES.find((r) => r.id === 'route-river-east-conflict-a'), ctx)).toContain('conflicting');
  });

  it('filters routes cleanly across jurisdiction, accessibility, and superseded toggles', () => {
    const stateOnly = filterRecords(FERRY_ROUTES, { jurisdiction: 'state' });
    expect(stateOnly.every((r) => r.jurisdiction === 'state')).toBe(true);

    const noSuperseded = filterRecords(FERRY_ROUTES, { includeSuperseded: false });
    expect(noSuperseded.some((r) => r.id === 'route-coastal-main-v1')).toBe(false);

    const accessible = filterRecords(FERRY_ROUTES, { accessibilityOnly: true });
    expect(accessible.some((r) => r.id === 'route-backwater-west-v1')).toBe(true);
  });

  it('separates jurisdiction rules into all 5 distinct tiers', () => {
    const grouped = groupRulesByJurisdiction(JURISDICTION_RULES);
    expect(grouped.national.length).toBeGreaterThanOrEqual(1);
    expect(grouped.state.length).toBeGreaterThanOrEqual(1);
    expect(grouped.district.length).toBeGreaterThanOrEqual(1);
    expect(grouped.municipal.length).toBeGreaterThanOrEqual(1);
    expect(grouped.agency.length).toBeGreaterThanOrEqual(1);
  });

  it('builds cycle-safe version chains from oldest to newest revision', () => {
    const chain = buildVersionChain('route-coastal-main-v2', FERRY_ROUTES);
    expect(chain.map((c) => c.id)).toEqual(['route-coastal-main-v1', 'route-coastal-main-v2']);

    const cyclic = [
      { id: 'a', supersedesId: 'b', supersededById: 'b' },
      { id: 'b', supersedesId: 'a', supersededById: 'a' },
    ];
    expect(buildVersionChain('a', cyclic).length).toBe(2);
  });

  it('enforces reviewer permission checks and creates auditable history entries', () => {
    const denied = addReviewerNote({
      role: 'citizen',
      recordId: 'route-coastal-main-v2',
      note: 'Attempted unauthorized note',
    });
    expect(denied.ok).toBe(false);
    expect(denied.error).toContain('Permission denied');

    const allowed = addReviewerNote({
      role: 'reviewer',
      recordId: 'route-coastal-main-v2',
      note: 'Checked against official notice. Email ops@example.org removed.',
      decision: 'stale',
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.entry.note).not.toContain('ops@example.org');
    expect(allowed.auditLog[0].action).toBe('reviewer_note_added');
  });

  it('blocks duplicate IDs and invalid records when adding public records', () => {
    const duplicate = addPublicRecord({
      role: 'reviewer',
      existingRecords: FERRY_ROUTES,
      record: {
        id: 'route-coastal-main-v2',
        title: 'Duplicate ID route',
        issuingAuthority: 'MMB',
        jurisdiction: 'state',
        sourceUrl: 'https://mahammb.maharashtra.gov.in',
        publicationDate: '2026-12-01',
        effectiveDate: '2026-12-02',
        lastVerifiedAt: '2026-12-20',
        verificationStatus: 'unverified',
        dataKind: 'illustrative_demo',
      },
    });
    expect(duplicate.ok).toBe(false);
    expect(duplicate.error).toContain('Duplicate record ID');

    const added = addPublicRecord({
      role: 'reviewer',
      existingRecords: FERRY_ROUTES,
      record: {
        id: 'route-new-check-v1',
        title: 'New Harbour Route',
        origin: 'Harbour Point Jetty',
        destination: 'East Cove Terminal',
        issuingAuthority: 'Maharashtra Maritime Board',
        jurisdiction: 'state',
        sourceUrl: 'https://mahammb.maharashtra.gov.in',
        publicationDate: '2026-12-10',
        effectiveDate: '2026-12-15',
        lastVerifiedAt: '2026-12-20',
        verificationStatus: 'unverified',
        dataKind: 'illustrative_demo',
      },
    });
    expect(added.ok).toBe(true);
    expect(added.duplicates.length).toBeGreaterThanOrEqual(1);
    expect(added.auditLog[0].action).toBe('add_public_record');
  });

  it('generates printable summary clearly separating official/demo data from user notes', () => {
    const summary = buildPrintableSummary({
      selectedRoute: FERRY_ROUTES[0],
      checklistItems: EVIDENCE_CHECKLIST,
      completedIds: ['route'],
      draft: { route: 'Harbour Point', notes: 'Call 9876543210' },
      userNotes: [
        {
          id: 'u1',
          routeLabel: 'Harbour Point',
          note: 'Board looked faded today',
          createdAt: '2026-12-27',
        },
      ],
      relevantNotices: SAFETY_NOTICES.slice(0, 1),
    });
    expect(summary).toContain('SECTION A: REFERENCE RECORD');
    expect(summary).toContain('SECTION D: USER-ENTERED DRAFT & PERSONAL NOTES (UNVERIFIED');
    expect(summary).not.toContain('9876543210');
    expect(summary).toContain('Board looked faded today');
  });
});
