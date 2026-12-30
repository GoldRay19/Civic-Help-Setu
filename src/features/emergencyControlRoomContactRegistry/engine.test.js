import { describe, expect, it } from 'vitest';
import { INITIAL_CONTACTS, OFFICIAL_SOURCES } from './catalog.js';
import {
  applyLocalReviewAction,
  buildDatasetAudit,
  buildSanitizedAuditExport,
  buildWithdrawalPlan,
  detectChangedNumbers,
  detectDuplicateOffices,
  evaluateFreshness,
  filterContacts,
  sortContacts,
} from './engine.js';

describe('emergencyControlRoomContactRegistry engine', () => {
  it('classifies freshness levels accurately against the reference date', () => {
    expect(evaluateFreshness('2026-12-20', '2026-12-30').level).toBe('fresh');
    expect(evaluateFreshness('2026-11-15', '2026-12-30').level).toBe('aging');
    expect(evaluateFreshness('2026-07-01', '2026-12-30').level).toBe('stale');
    expect(evaluateFreshness('', '2026-12-30').level).toBe('missing');
  });

  it('detects changed numbers and flags legacy numbers still active elsewhere', () => {
    const baseAlerts = detectChangedNumbers(INITIAL_CONTACTS);
    expect(baseAlerts.length).toBeGreaterThanOrEqual(1);
    expect(baseAlerts[0].recordId).toBe('demo-dist-a-deoc-current');
    expect(baseAlerts[0].supersededRecordIds).toContain('demo-dist-a-deoc-old');

    const withLeakedLegacy = [
      ...INITIAL_CONTACTS,
      {
        id: 'demo-leaked-old',
        officeKey: 'demo-state:demo-zeta:deoc',
        officeName: 'Demo Zeta Control Room',
        officeLevel: 'district',
        stateId: 'demo-state',
        districtId: 'demo-zeta',
        jurisdiction: 'District Zeta',
        status: 'verified',
        dataKind: 'illustrative_demo',
        lastVerifiedAt: '2026-12-28',
        channels: {
          phone: { status: 'published', value: 'DEMO-1077-OLD', allowDial: false },
        },
        sourceIds: ['ndma-main'],
      },
    ];

    const leakedAlerts = detectChangedNumbers(withLeakedLegacy);
    const hit = leakedAlerts.find((a) => a.recordId === 'demo-dist-a-deoc-current');
    expect(hit.severity).toBe('high');
    expect(hit.stillActiveElsewhereIds).toContain('demo-leaked-old');
  });

  it('detects exact office keys, similar names, and shared active phones without flagging superseded chains', () => {
    const shippedDupes = detectDuplicateOffices(INITIAL_CONTACTS);
    const betaGroup = shippedDupes.find(
      (g) => g.reason === 'exact_office_key' && g.matchKey === 'demo-state:demo-beta:deoc',
    );
    expect(betaGroup).toBeTruthy();
    expect(betaGroup.recordIds).toEqual([
      'demo-dist-b-deoc-dup-1',
      'demo-dist-b-deoc-dup-2',
    ]);
    // Valid superseded chain (demo-alpha) must NOT appear as an active duplicate.
    expect(
      shippedDupes.some((g) => g.matchKey === 'demo-state:demo-alpha:deoc'),
    ).toBe(false);

    const synthetic = [
      {
        id: 'a',
        officeKey: 'st:d1:key-a',
        officeName: 'District One Disaster Control Room',
        officeLevel: 'district',
        stateId: 'st',
        districtId: 'd1',
        status: 'verified',
        channels: { phone: { value: 'DEMO-SHARED-99' } },
      },
      {
        id: 'b',
        officeKey: 'st:d1:key-b',
        officeName: 'District One DEOC Cell',
        officeLevel: 'district',
        stateId: 'st',
        districtId: 'd1',
        status: 'verified',
        channels: { phone: { value: 'DEMO SHARED 99' } },
      },
    ];
    const extraDupes = detectDuplicateOffices(synthetic);
    expect(extraDupes.some((g) => g.reason === 'similar_office_name')).toBe(true);
    expect(extraDupes.some((g) => g.reason === 'shared_active_phone')).toBe(true);
  });

  it('builds withdrawal plans with replacement links or emergency fallback guidance', () => {
    const oldRec = INITIAL_CONTACTS.find((c) => c.id === 'demo-dist-b-deoc-dup-2');
    const keepRec = INITIAL_CONTACTS.find((c) => c.id === 'demo-dist-b-deoc-dup-1');

    const supersededPlan = buildWithdrawalPlan(oldRec, keepRec, {
      reason: 'Duplicate merged.',
      date: '2026-12-30',
    });
    expect(supersededPlan.nextStatus).toBe('superseded');
    expect(supersededPlan.supersededById).toBe(keepRec.id);
    expect(supersededPlan.fallbackChannels).toEqual([]);

    const withdrawPlan = buildWithdrawalPlan(oldRec, null, {
      reason: 'Desk closed.',
      date: '2026-12-30',
    });
    expect(withdrawPlan.nextStatus).toBe('withdrawn');
    expect(withdrawPlan.fallbackChannels.map((c) => c.number)).toContain('112');
  });

  it('applies local reviewer actions immutably across statuses', () => {
    const updated = applyLocalReviewAction(
      INITIAL_CONTACTS,
      {
        id: 'rev-1',
        contactId: 'demo-dist-b-deoc-dup-2',
        action: 'mark_superseded',
        replacementContactId: 'demo-dist-b-deoc-dup-1',
        observedDate: '2026-12-30',
        reviewerRole: 'District Registry Steward (Role)',
        summary: 'Merged duplicate office listing.',
        reviewState: 'withdrawn_local',
      },
      '2026-12-30',
    );
    const retired = updated.find((c) => c.id === 'demo-dist-b-deoc-dup-2');
    expect(retired.status).toBe('superseded');
    expect(retired.supersededById).toBe('demo-dist-b-deoc-dup-1');
    expect(retired.channels.phone.allowDial).toBe(false);
    // Active duplicate group for demo-beta should now be resolved!
    expect(
      detectDuplicateOffices(updated).some(
        (g) => g.matchKey === 'demo-state:demo-beta:deoc',
      ),
    ).toBe(false);
  });

  it('filters, sorts, audits, and exports sanitized JSON without personal data', () => {
    const activeOnly = filterContacts(INITIAL_CONTACTS, { hideObsolete: true });
    expect(activeOnly.some((c) => c.status === 'superseded')).toBe(false);
    expect(activeOnly.some((c) => c.status === 'withdrawn')).toBe(false);

    const unavailable = filterContacts(
      INITIAL_CONTACTS,
      { unavailableOnly: true },
      { sources: OFFICIAL_SOURCES },
    );
    expect(unavailable.map((c) => c.id)).toContain('demo-dist-d-unavailable');

    const sortedOldest = sortContacts(INITIAL_CONTACTS, 'oldest_verified', {
      referenceDate: '2026-12-30',
    });
    expect(sortedOldest[0].id).toBe('demo-dist-c-stale');

    const audit = buildDatasetAudit(INITIAL_CONTACTS, OFFICIAL_SOURCES, '2026-12-30');
    expect(audit.schemaValid).toBe(true);
    expect(audit.unavailableSourcesCount).toBe(1);
    expect(audit.staleCount).toBeGreaterThanOrEqual(1);

    const exportJson = buildSanitizedAuditExport(
      INITIAL_CONTACTS,
      OFFICIAL_SOURCES,
      [
        {
          id: 'rev-test',
          contactId: 'nat-erss-112',
          action: 'confirm_unchanged',
          reviewState: 'approved_local',
          observedDate: '2026-12-30',
          summary: 'Checked with Officer: John Doe 9876543210.',
        },
      ],
      '2026-12-30',
    );
    expect(exportJson).not.toContain('9876543210');
    expect(JSON.parse(exportJson).noTestCallPolicy).toBe(true);
  });
});
