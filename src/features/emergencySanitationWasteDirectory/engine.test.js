import { describe, it, expect } from 'vitest';
import {
  INITIAL_REVIEW_QUEUE,
  OFFICIAL_SOURCES,
  SERVICE_RECORDS,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildPrintableRecordBrief,
  buildReviewQueueEntry,
  checkForUnsafeHandlingInstructions,
  classifyReportTriage,
  detectChangedServiceHours,
  detectDuplicateLocations,
  evaluateFreshness,
  evaluateServiceHourChange,
  filterServiceRecords,
  getRecordFreshness,
  normalizeLocationKey,
  partitionByTriage,
  resolveAuthorityInfo,
  sortServiceRecords,
  transitionReviewQueueStatus,
} from './engine.js';

describe('freshness and stale-source propagation', () => {
  it('classifies fresh, aging, stale, and missing dates accurately', () => {
    expect(evaluateFreshness('2026-12-30', { referenceDate: '2026-12-30' }).state).toBe('fresh');
    expect(evaluateFreshness('2026-12-25', { referenceDate: '2026-12-30' }).state).toBe('aging');
    expect(evaluateFreshness('2026-12-10', { referenceDate: '2026-12-30' }).state).toBe('stale');
    expect(evaluateFreshness(null, { referenceDate: '2026-12-30' }).state).toBe('unknown');
  });

  it('propagates linked stale official sources onto a listing', () => {
    const freshRecordWithStaleSource = {
      ...SERVICE_RECORDS[0],
      id: 'tmp-stale-src',
      lastConfirmedAt: '2026-12-30',
      status: 'verified',
      sourceIds: ['archived-relief-sanitation-ref'],
    };
    const res = getRecordFreshness(freshRecordWithStaleSource, {
      sources: OFFICIAL_SOURCES,
      referenceDate: '2026-12-30',
    });
    expect(res.state).toBe('fresh');
    expect(res.staleSourceCount).toBe(1);
    expect(res.isStale).toBe(true);
    expect(res.needsAttention).toBe(true);
  });
});

describe('duplicate location detection', () => {
  it('normalizes equivalent ward and landmark descriptions to the same key', () => {
    const a = normalizeLocationKey({
      stateId: 'odisha',
      districtId: 'balasore',
      wardLabel: 'Ward 4',
      locationText: 'Near Cyclone Relief Grounds, Main Approach Road',
    });
    const b = normalizeLocationKey({
      stateId: 'odisha',
      districtId: 'balasore',
      wardLabel: 'ward 4',
      locationText: 'cyclone relief grounds, main approach rd.',
    });
    expect(a).toBe(b);
  });

  it('detects seeded duplicate clusters and flags mismatched service hours', () => {
    const result = detectDuplicateLocations(SERVICE_RECORDS);
    expect(result.clusters.length).toBe(2);

    const ward4 = result.clusters.find((c) => c.recordIds.includes('esw-od-001'));
    expect(ward4).toBeTruthy();
    expect(ward4.recordIds).toEqual(expect.arrayContaining(['esw-od-001', 'esw-od-003']));
    expect(ward4.hasHoursMismatch).toBe(true);
    expect(result.matchesById['esw-od-001']).toContain('esw-od-003');
    expect(result.matchesById['esw-od-003']).toContain('esw-od-001');

    const ward7 = result.clusters.find((c) => c.recordIds.includes('esw-kl-003'));
    expect(ward7).toBeTruthy();
    expect(ward7.recordIds).toEqual(expect.arrayContaining(['esw-kl-003', 'esw-kl-004']));
  });

  it('detects unlinked duplicates purely by normalized location text', () => {
    const synthetic = [
      {
        id: 'dup-a',
        name: 'Site A',
        stateId: 'odisha',
        districtId: 'balasore',
        wardLabel: 'Ward 2',
        locationText: 'Near Old Bus Stand Gate',
        serviceWindow: { published: true, windowText: '06:00–18:00 IST' },
      },
      {
        id: 'dup-b',
        name: 'Site B',
        stateId: 'odisha',
        districtId: 'balasore',
        wardLabel: 'Ward 2',
        locationText: 'Opposite Old Bus Stand',
        serviceWindow: { published: true, windowText: '07:00–19:00 IST' },
      },
    ];
    const result = detectDuplicateLocations(synthetic);
    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0].hasHoursMismatch).toBe(true);
  });
});

describe('changed service hours detection', () => {
  it('detects changed service hours in seeded records and formats diff summary', () => {
    const changed = detectChangedServiceHours(SERVICE_RECORDS);
    const ids = changed.map((c) => c.record.id);
    expect(ids).toEqual(expect.arrayContaining(['esw-od-002', 'esw-kl-001', 'esw-as-003']));

    const od002 = evaluateServiceHourChange(
      SERVICE_RECORDS.find((r) => r.id === 'esw-od-002'),
    );
    expect(od002.hasChanged).toBe(true);
    expect(od002.previousWindow).toBe('06:00–20:00 IST');
    expect(od002.currentWindow).toContain('05:30–21:30 IST');
    expect(od002.summary).toContain('2026-12-28');
  });

  it('flags hours change when previousWindowText differs even without explicit boolean', () => {
    const res = evaluateServiceHourChange({
      serviceWindow: {
        published: true,
        windowText: '08:00–16:00 IST',
        previousWindowText: '06:00–20:00 IST',
        windowChangedAt: '2026-12-29',
        changedFromPrevious: false,
      },
    });
    expect(res.hasChanged).toBe(true);
  });

  it('reports no change when service window is unchanged or unpublished with no prior hours', () => {
    const res = evaluateServiceHourChange(
      SERVICE_RECORDS.find((r) => r.id === 'esw-od-001'),
    );
    expect(res.hasChanged).toBe(false);
  });
});

describe('triage separation and unsafe-instruction guard', () => {
  it('separates routine civic complaints from immediate public-health hazards', () => {
    const { routine, immediateHazards } = partitionByTriage(SERVICE_RECORDS);
    expect(immediateHazards.length).toBe(3);
    expect(routine.length).toBe(SERVICE_RECORDS.length - 3);
    expect(
      immediateHazards.every((r) => r.facilityType === 'hazardous_waste_channel'),
    ).toBe(true);

    expect(classifyReportTriage('Broken tap and missed garbage pickup').triageClass).toBe(
      'routine_civic',
    );
    const hazard = classifyReportTriage('Raw sewage overflow and discarded syringes near tap');
    expect(hazard.triageClass).toBe('immediate_hazard');
    expect(hazard.recommendedAuthorityId).toBe('spcb-pcc');
  });

  it('rejects unsafe DIY handling instructions while allowing negated warnings', () => {
    expect(checkForUnsafeHandlingInstructions('Do not touch discarded sharps or needles.').safe).toBe(
      true,
    );
    expect(checkForUnsafeHandlingInstructions('Never enter a flooded drain or septic tank.').safe).toBe(
      true,
    );
    expect(checkForUnsafeHandlingInstructions('Pick up the syringes and bag them.').safe).toBe(
      false,
    );
    expect(checkForUnsafeHandlingInstructions('Enter the septic tank to clear sludge.').safe).toBe(
      false,
    );
    expect(checkForUnsafeHandlingInstructions('Mix bleach and unknown liquids to disinfect.').safe).toBe(
      false,
    );
  });
});

describe('filtering, sorting, audit, review entries, and briefs', () => {
  it('filters by duplicates, changed hours, accessibility, stale freshness, and triage', () => {
    expect(filterServiceRecords(SERVICE_RECORDS, { onlyDuplicates: true })).toHaveLength(4);
    expect(filterServiceRecords(SERVICE_RECORDS, { onlyChangedHours: true })).toHaveLength(3);
    expect(
      filterServiceRecords(SERVICE_RECORDS, {
        requireStepFree: true,
        requireAccessibleStall: true,
      }).map((r) => r.id),
    ).toEqual(expect.arrayContaining(['esw-od-001', 'esw-kl-001']));
    expect(filterServiceRecords(SERVICE_RECORDS, { triageClass: 'immediate_hazard' })).toHaveLength(3);
    expect(filterServiceRecords(SERVICE_RECORDS, { freshness: 'stale' }).length).toBeGreaterThanOrEqual(2);
  });

  it('sorts hazards first and produces accurate audit summary', () => {
    const sorted = sortServiceRecords(SERVICE_RECORDS, 'hazard_first');
    expect(sorted[0].triageClass).toBe('immediate_hazard');

    const audit = buildDatasetAudit(SERVICE_RECORDS, OFFICIAL_SOURCES, '2026-12-30');
    expect(audit.totalRecords).toBe(SERVICE_RECORDS.length);
    expect(audit.duplicateClusterCount).toBe(2);
    expect(audit.changedHoursCount).toBe(3);
    expect(audit.staleSourcesCount).toBe(1);
    expect(audit.unavailableCount).toBe(1);
  });

  it('builds redacted checksummed review entries and transitions statuses safely', () => {
    const entry = buildReviewQueueEntry(
      {
        recordId: 'esw-od-002',
        reason: 'changed_service_hours',
        reporterRole: 'Resident',
        proposedWindow: '07:00–19:00 IST',
        referenceId: 'ULB-2026-9988',
        summary: 'Call 9876543210 or mail test@example.org about ULB-2026-9988 hours change.',
        evidenceUrl: 'https://www.osdma.org/emergency-contacts/?token=secret#frag',
        observedDate: '2026-12-29',
      },
      SERVICE_RECORDS,
    );
    expect(entry.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(entry.referenceIdMasked).toBe('••••9988');
    expect(entry.summary).not.toContain('9876543210');
    expect(entry.summary).not.toContain('test@example.org');
    expect(entry.evidenceUrl).toBe('https://www.osdma.org/emergency-contacts/');
    expect(entry.previousWindow).toContain('05:30–21:30 IST');
    expect(entry.checksum).toMatch(/^[a-f0-9]{8}$/);

    const updated = transitionReviewQueueStatus(INITIAL_REVIEW_QUEUE, 'rev-001', 'duplicate_merged');
    expect(updated.find((i) => i.id === 'rev-001').status).toBe('duplicate_merged');

    const unchanged = transitionReviewQueueStatus(INITIAL_REVIEW_QUEUE, 'rev-001', 'invalid_status');
    expect(unchanged).toBe(INITIAL_REVIEW_QUEUE);
  });

  it('resolves authority portals and builds printable plain-text brief', () => {
    const auth = resolveAuthorityInfo('kerala', 'spcb-pcc', OFFICIAL_SOURCES);
    expect(auth.portals.some((p) => p.id === 'kspcb-kerala')).toBe(true);

    const brief = buildPrintableRecordBrief(
      SERVICE_RECORDS.find((r) => r.id === 'esw-od-002'),
      OFFICIAL_SOURCES,
      '2026-12-30',
    );
    expect(brief).toContain('Hours change notice:');
    expect(brief).toContain('Illustrative sample record');
    expect(brief).toContain('https://www.osdma.org/emergency-contacts/');
  });
});
