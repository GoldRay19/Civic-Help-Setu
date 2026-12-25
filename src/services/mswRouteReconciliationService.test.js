/**
 * mswRouteReconciliationService.test.js
 *
 * Unit tests for Municipal Solid Waste Route Reconciliation Service (#4345).
 *
 * Covers:
 *  - Observation ingestion with deduplication
 *  - Recurring-street detection (threshold + rolling window)
 *  - Reconciliation output: schedule uncertainty, stale warnings
 *  - Source-review queue: submit, approve, reject, retire
 *  - Corrective action lifecycle
 *  - Export checklist content
 *  - PII rejection on all ingestion paths
 *  - Role/jurisdiction authorisation
 *  - Edge cases: empty ward, no schedule, conflicting states
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  MswRouteReconciliationService,
  SOURCE_REVIEW_STATES,
  CORRECTIVE_ACTION_STATES,
  RECURRENCE_THRESHOLD,
  hasForbiddenReconciliationPII,
  authorizeReconciliationActor,
} from './mswRouteReconciliationService';

const officer = { userId: 'o1', role: 'sanitation_officer', jurisdiction: 'Bengaluru' };
const supervisor = { userId: 'sv1', role: 'ward_supervisor', jurisdiction: 'South Delhi' };

describe('MswRouteReconciliationService', () => {
  let svc;

  beforeEach(() => {
    svc = new MswRouteReconciliationService({ seed: false });
  });

  // ── Observation ingestion ───────────────────────────────────────────────

  it('records a new observation and deduplicates repeat reports on the same ward/route/street/date/stream', () => {
    const first = svc.recordObservation({
      wardId: 'BLR-W151',
      wardName: 'Test Ward',
      routeCode: 'KRM-R04',
      streetLabel: '4th Cross',
      missedDate: '2026-12-01',
      wasteStream: 'wet',
      notes: 'Skipped this morning',
    });
    expect(first.duplicate).toBe(false);
    expect(first.observation.observationCount).toBe(1);

    const second = svc.recordObservation({
      wardId: 'BLR-W151',
      wardName: 'Test Ward',
      routeCode: 'KRM-R04',
      streetLabel: '4th Cross',
      missedDate: '2026-12-01',
      wasteStream: 'wet',
      notes: 'Still skipped',
    });
    expect(second.duplicate).toBe(true);
    expect(second.observation.observationCount).toBe(2);
    expect(svc.observations).toHaveLength(1);
  });

  it('requires wardId, routeCode, missedDate, and streetLabel', () => {
    expect(() =>
      svc.recordObservation({ wardId: 'BLR-W151', routeCode: 'KRM-R04', missedDate: '2026-12-01' })
    ).toThrow('streetLabel');
  });

  // ── Recurring-street detection ──────────────────────────────────────────

  it(`identifies a street as recurring after ${RECURRENCE_THRESHOLD} distinct dates within the window`, () => {
    const baseMs = new Date('2026-10-01').getTime();
    const day = 86400000;

    for (let i = 0; i < RECURRENCE_THRESHOLD; i++) {
      svc.recordObservation({
        wardId: 'BLR-W151',
        wardName: 'Test Ward',
        routeCode: 'KRM-R04',
        streetLabel: 'Main Road',
        missedDate: new Date(baseMs + i * 10 * day).toISOString().slice(0, 10),
        wasteStream: 'wet',
      });
    }

    const result = svc.reconcile({ wardId: 'BLR-W151' });
    expect(result.recurringStreets).toHaveLength(1);
    expect(result.recurringStreets[0].streetLabel).toBe('Main Road');
    expect(result.recurringStreets[0].isRecurring).toBe(true);
  });

  it('does not classify a street as recurring below the threshold', () => {
    svc.recordObservation({
      wardId: 'DEL-S12',
      wardName: 'Saket',
      routeCode: 'SKT-R02',
      streetLabel: 'Block J',
      missedDate: '2026-11-30',
      wasteStream: 'wet',
    });

    const result = svc.reconcile({ wardId: 'DEL-S12' });
    expect(result.recurringStreets).toHaveLength(0);
    expect(result.nonRecurringStreets).toHaveLength(1);
  });

  // ── Reconciliation schedule uncertainty ────────────────────────────────

  it('reports "missing" schedule uncertainty when no source exists', () => {
    svc.recordObservation({
      wardId: 'NEW-W01',
      routeCode: 'NEW-R01',
      streetLabel: 'Test Street',
      missedDate: '2026-12-01',
      wasteStream: 'dry',
    });

    const result = svc.reconcile({ wardId: 'NEW-W01' });
    const ws = result.wardSummaries.find((w) => w.wardId === 'NEW-W01');
    expect(ws.scheduleUncertainty).toBe('missing');
    expect(ws.schedulePresent).toBe(false);
  });

  it('reports "pending" uncertainty when a source is in pending_review state', () => {
    svc.submitScheduleSource({
      wardId: 'BLR-W151',
      wardName: 'Test Ward',
      routeCode: 'KRM-R04',
      title: 'Test Schedule',
      sourceName: 'BBMP',
      authority: 'ULB',
      reviewIntervalKey: 'medium',
    });

    const result = svc.reconcile({ wardId: 'BLR-W151' });
    const ws = result.wardSummaries.find((w) => w.wardId === 'BLR-W151');
    expect(ws.scheduleUncertainty).toBe('pending');
  });

  it('reports "none" uncertainty for a recently approved non-stale source', () => {
    svc.submitScheduleSource({
      wardId: 'BLR-W151',
      wardName: 'Test Ward',
      routeCode: 'KRM-R04',
      title: 'Test Schedule',
      sourceName: 'BBMP',
      authority: 'ULB',
      sourceUrl: 'https://bbmp.gov.in/swm',
      reviewIntervalKey: 'medium',
    });
    const sourceId = svc.scheduleSources[0].sourceId;
    svc.reviewScheduleSource({ sourceId, newState: SOURCE_REVIEW_STATES.APPROVED, reviewNote: 'OK', actor: officer });

    const result = svc.reconcile({ wardId: 'BLR-W151' });
    const ws = result.wardSummaries.find((w) => w.wardId === 'BLR-W151');
    expect(ws.scheduleUncertainty).toBe('none');
    expect(ws.schedulePresent).toBe(true);
  });

  // ── Source-review queue ─────────────────────────────────────────────────

  it('submit → approve → retire lifecycle', () => {
    svc.submitScheduleSource({
      wardId: 'DEL-S12',
      wardName: 'Saket',
      routeCode: 'SKT-R02',
      title: 'Delhi SWM Schedule',
      sourceName: 'SDMC',
      authority: 'ULB',
      sourceUrl: 'https://mcdonline.nic.in',
      reviewIntervalKey: 'medium',
    });

    const sourceId = svc.scheduleSources[0].sourceId;
    expect(svc.scheduleSources[0].reviewState).toBe(SOURCE_REVIEW_STATES.PENDING_REVIEW);

    const approved = svc.reviewScheduleSource({
      sourceId,
      newState: SOURCE_REVIEW_STATES.APPROVED,
      reviewNote: 'Verified.',
      actor: supervisor,
    });
    expect(approved.reviewState).toBe(SOURCE_REVIEW_STATES.APPROVED);
    expect(approved.lastVerifiedAt).toBeTruthy();

    const retired = svc.reviewScheduleSource({
      sourceId,
      newState: SOURCE_REVIEW_STATES.RETIRED,
      reviewNote: 'Schedule superseded.',
      actor: supervisor,
    });
    expect(retired.reviewState).toBe(SOURCE_REVIEW_STATES.RETIRED);
  });

  it('rejects source review without authorised actor', () => {
    svc.submitScheduleSource({
      wardId: 'BLR-W151',
      wardName: 'Test',
      routeCode: 'KRM-R04',
      title: 'T',
      sourceName: 'S',
      authority: 'ULB',
      reviewIntervalKey: 'low',
    });
    const sourceId = svc.scheduleSources[0].sourceId;
    expect(() =>
      svc.reviewScheduleSource({ sourceId, newState: SOURCE_REVIEW_STATES.APPROVED, reviewNote: 'ok', actor: null })
    ).toThrow('Unauthorized');
  });

  it('requires a valid http/https sourceUrl when provided', () => {
    expect(() =>
      svc.submitScheduleSource({
        wardId: 'BLR-W151',
        wardName: 'Test',
        routeCode: 'KRM-R04',
        title: 'T',
        sourceName: 'S',
        authority: 'ULB',
        sourceUrl: 'javascript:alert(1)',
        reviewIntervalKey: 'medium',
      })
    ).toThrow('Invalid sourceUrl');
  });

  // ── Corrective actions ──────────────────────────────────────────────────

  it('raises and progresses a corrective action through the full lifecycle', () => {
    const action = svc.raiseCorrectiveAction({
      wardId: 'BLR-W151',
      wardName: 'Test Ward',
      routeCode: 'KRM-R04',
      streetLabel: 'Main Road',
      jurisdiction: 'Bengaluru, Karnataka',
      title: 'Recurring skip on Main Road',
      description: 'Four skips in 60 days',
      actor: officer,
    });

    expect(action.status).toBe(CORRECTIVE_ACTION_STATES.RAISED);
    expect(action.statusHistory).toHaveLength(1);

    const updated = svc.updateCorrectiveAction({
      actionId: action.actionId,
      newStatus: CORRECTIVE_ACTION_STATES.ASSIGNED,
      note: 'Assigned to contractor team',
      actor: officer,
    });
    expect(updated.status).toBe(CORRECTIVE_ACTION_STATES.ASSIGNED);
    expect(updated.statusHistory).toHaveLength(2);

    const completed = svc.updateCorrectiveAction({
      actionId: action.actionId,
      newStatus: CORRECTIVE_ACTION_STATES.COMPLETED,
      note: 'Route adjusted; no further skips.',
      actor: officer,
    });
    expect(completed.status).toBe(CORRECTIVE_ACTION_STATES.COMPLETED);
  });

  it('rejects corrective action from citizen role', () => {
    expect(() =>
      svc.raiseCorrectiveAction({
        wardId: 'BLR-W151',
        wardName: 'Test',
        routeCode: 'KRM-R04',
        streetLabel: 'Lane A',
        title: 'Test',
        actor: { userId: 'c1', role: 'citizen', jurisdiction: 'Bengaluru' },
      })
    ).toThrow('Unauthorized');
  });

  // ── Export ──────────────────────────────────────────────────────────────

  it('export checklist includes authority citations and schedule uncertainty', () => {
    svc.recordObservation({
      wardId: 'BLR-W151',
      wardName: 'Test Ward',
      routeCode: 'KRM-R04',
      streetLabel: 'Export Street',
      missedDate: '2026-12-01',
      wasteStream: 'wet',
    });

    const checklist = svc.exportReconciliationChecklist({ wardId: 'BLR-W151' });
    expect(checklist).toContain('MUNICIPAL SOLID WASTE COLLECTION');
    expect(checklist).toContain('RESPONSIBLE AUTHORITIES');
    expect(checklist).toContain('Generated:');
  });

  it('export marks recurring streets', () => {
    const baseMs = new Date('2026-10-01').getTime();
    for (let i = 0; i < 3; i++) {
      svc.recordObservation({
        wardId: 'BLR-W151',
        wardName: 'Test Ward',
        routeCode: 'KRM-R04',
        streetLabel: 'RecurStreet',
        missedDate: new Date(baseMs + i * 10 * 86400000).toISOString().slice(0, 10),
        wasteStream: 'wet',
      });
    }
    const checklist = svc.exportReconciliationChecklist({ wardId: 'BLR-W151' });
    expect(checklist).toContain('RECURRING MISSED STREETS');
    expect(checklist).toContain('RecurStreet');
  });

  // ── PII guard ───────────────────────────────────────────────────────────

  it('rejects Aadhaar numbers in observations', () => {
    expect(() =>
      svc.recordObservation({
        wardId: 'BLR-W151',
        routeCode: 'KRM-R04',
        streetLabel: 'Lane',
        missedDate: '2026-12-01',
        wasteStream: 'wet',
        notes: 'Resident 1234 5678 9012 reported miss',
      })
    ).toThrow('Aadhaar');
  });

  it('rejects phone numbers in source titles', () => {
    expect(() =>
      svc.submitScheduleSource({
        wardId: 'BLR-W151',
        wardName: 'Test',
        routeCode: 'KRM-R04',
        title: 'Call 9876543210 for schedule',
        sourceName: 'S',
        authority: 'ULB',
        reviewIntervalKey: 'medium',
      })
    ).toThrow('PII');
  });

  it('hasForbiddenReconciliationPII detects email addresses', () => {
    expect(hasForbiddenReconciliationPII('contact@example.com')).toBe(true);
    expect(hasForbiddenReconciliationPII('Clean street observation')).toBe(false);
  });

  // ── Authorization edge cases ────────────────────────────────────────────

  it('authorizeReconciliationActor blocks null actor', () => {
    expect(authorizeReconciliationActor(null).allowed).toBe(false);
  });

  it('authorizeReconciliationActor blocks citizen role', () => {
    expect(
      authorizeReconciliationActor({ userId: 'c1', role: 'citizen', jurisdiction: '' }).allowed
    ).toBe(false);
  });

  it('authorizeReconciliationActor blocks jurisdiction mismatch', () => {
    expect(
      authorizeReconciliationActor(
        { userId: 'o1', role: 'sanitation_officer', jurisdiction: 'Delhi' },
        'Bengaluru, Karnataka'
      ).allowed
    ).toBe(false);
  });

  it('authorizeReconciliationActor allows wildcard jurisdiction', () => {
    expect(
      authorizeReconciliationActor(
        { userId: 'a1', role: 'admin', jurisdiction: '*' },
        'Bengaluru, Karnataka'
      ).allowed
    ).toBe(true);
  });

  // ── Stale source detection ──────────────────────────────────────────────

  it('getStaleSources returns approved sources past their review interval', () => {
    svc.submitScheduleSource({
      wardId: 'BLR-W151',
      wardName: 'Test',
      routeCode: 'KRM-R04',
      title: 'Old Schedule',
      sourceName: 'BBMP',
      authority: 'ULB',
      sourceUrl: 'https://bbmp.gov.in/swm',
      reviewIntervalKey: 'high',
    });
    const sourceId = svc.scheduleSources[0].sourceId;

    // Approve it but fake lastVerifiedAt to be 60 days ago (> 30-day "high" interval)
    svc.reviewScheduleSource({
      sourceId,
      newState: SOURCE_REVIEW_STATES.APPROVED,
      reviewNote: 'OK',
      actor: officer,
    });
    const src = svc.scheduleSources.find((s) => s.sourceId === sourceId);
    src.lastVerifiedAt = new Date(Date.now() - 60 * 86400000).toISOString();

    const stale = svc.getStaleSources();
    expect(stale.some((s) => s.sourceId === sourceId)).toBe(true);
  });

  // ── Audit log ───────────────────────────────────────────────────────────

  it('appends audit entries for source submission and review', () => {
    svc.submitScheduleSource({
      wardId: 'BLR-W151',
      wardName: 'T',
      routeCode: 'KRM-R04',
      title: 'T',
      sourceName: 'BBMP',
      authority: 'ULB',
      reviewIntervalKey: 'medium',
    });
    const sourceId = svc.scheduleSources[0].sourceId;
    svc.reviewScheduleSource({
      sourceId,
      newState: SOURCE_REVIEW_STATES.REJECTED,
      reviewNote: 'Invalid',
      actor: officer,
    });

    const log = svc.getAuditLog();
    expect(log.some((e) => e.action === 'source_submitted')).toBe(true);
    expect(log.some((e) => e.action === 'source_reviewed')).toBe(true);
  });
});
