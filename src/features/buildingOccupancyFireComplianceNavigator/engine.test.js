import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  appendAuditEvent,
  applyConflictReview,
  buildBriefText,
  buildChecklist,
  buildExportCsv,
  buildExportJsonBundle,
  buildSourceCorrectionDraft,
  createAuditEvent,
  createLocalObservationNote,
  evaluateEmergencyTriage,
  evaluateRecordCrossCheck,
  evaluateSourceFreshness,
  filterSourcesDirectory,
  navigateComplianceRecords,
} from './engine.js';
import { DATA_KINDS, MAX_AUDIT_EVENTS } from './schema.js';

describe('engine: freshness & emergency triage', () => {
  it('flags outdated (>180 days), conflicting, incomplete, and unavailable sources accurately', () => {
    const bis = OFFICIAL_SOURCES.find((s) => s.id === 'src-bis-nbc');
    const dfs = OFFICIAL_SOURCES.find((s) => s.id === 'src-delhi-dfs');
    const unavail = OFFICIAL_SOURCES.find((s) => s.id === 'src-demo-unavailable');
    const conflict = OFFICIAL_SOURCES.find((s) => s.id === 'src-demo-conflict');

    expect(evaluateSourceFreshness(bis, '2026-12-29').effectiveState).toBe('outdated');
    expect(evaluateSourceFreshness(dfs, '2026-12-29').effectiveState).toBe('verified_current');
    expect(evaluateSourceFreshness(unavail, '2026-12-29').effectiveState).toBe('unavailable');
    expect(evaluateSourceFreshness(conflict, '2026-12-29').effectiveState).toBe('conflicting');
  });

  it('activates emergency triage immediately when life-safety triggers are selected', () => {
    expect(evaluateEmergencyTriage([]).isEmergency).toBe(false);
    const active = evaluateEmergencyTriage(['active_fire_smoke']);
    expect(active.isEmergency).toBe(true);
    expect(active.contacts.map((c) => c.number)).toEqual(['101', '112']);
  });
});

describe('engine: cross-record conflict detection & explainable navigation', () => {
  it('detects OC vs Final Fire NOC, Part-OC, RERA vs OC, open memo, and change-of-use conflicts', () => {
    const res = evaluateRecordCrossCheck(
      {
        sanction_plan: 'verified_present',
        provisional_fire_noc: 'verified_present',
        final_fire_noc: 'missing_or_untraceable',
        occupancy_certificate: 'provisional_or_part',
        fire_renewal_filing: 'verified_present',
        rera_disclosure: 'verified_present',
        inspection_deficiency_memo: 'pending_inspection',
      },
      'commercial_in_residential'
    );
    expect(res.hasConflicts).toBe(true);
    const ids = res.conflicts.map((c) => c.id);
    expect(ids).toContain('conflict-part-oc-fire-gap');
    expect(ids).toContain('conflict-provisional-treated-as-final');
    expect(ids).toContain('conflict-rera-vs-oc');
    expect(ids).toContain('conflict-open-memo-vs-renewal');
    expect(ids).toContain('conflict-change-of-use');
  });

  it('builds a deterministic, explainable 5-step decisionPath with uncertainty states', () => {
    const nav = navigateComplianceRecords(
      {
        jurisdictionId: 'delhi_nct',
        goalId: 'cross_check_oc_fire',
        occupancyId: 'educational',
        heightBandId: 'unsure',
        buildingUseId: 'unsure',
      },
      {
        referenceDate: '2026-12-29',
        recordStatuses: {
          occupancy_certificate: 'verified_present',
          final_fire_noc: 'expired_or_lapsed',
        },
      }
    );

    expect(nav.liveIntegration).toBe(false);
    expect(nav.dataKind).toBe(DATA_KINDS.DERIVED_GUIDANCE);
    expect(nav.decisionPath).toHaveLength(5);
    expect(nav.decisionPath.map((s) => s.step)).toEqual([1, 2, 3, 4, 5]);
    expect(nav.uncertaintyFlags.some((f) => f.code === 'HEIGHT_UNCONFIRMED')).toBe(true);
    expect(nav.uncertaintyFlags.some((f) => f.code === 'USE_UNCONFIRMED')).toBe(true);
    expect(nav.uncertaintyFlags.some((f) => f.code === 'FEES_AND_SLA_UNVERIFIED')).toBe(true);
    expect(nav.detectedConflicts.some((c) => c.id === 'conflict-oc-without-final-fire')).toBe(true);
    expect(nav.disclaimer).toContain('does not submit government applications');
  });

  it('handles conflict review transitions, redacted local notes, and bounded audit log', () => {
    const review = applyConflictReview(
      {},
      {
        conflictId: 'conflict-oc-without-final-fire',
        status: 'resolved_by_official_record',
        note: 'Verified register at District Fire Office for Flat 101 NOC-2026-5511.',
      },
      '2026-12-29'
    );
    expect(review.ok).toBe(true);
    expect(review.entry.redactedSensitiveInput).toBe(true);
    expect(review.entry.note).not.toContain('NOC-2026-5511');
    expect(review.auditEvent.eventType).toBe('conflict_review_updated');

    const noteRes = createLocalObservationNote(
      {
        buildingLabel: 'Ward 9 Market Complex',
        recordTypeId: 'fire_renewal_filing',
        observedDate: '2026-12-29',
        observationText: 'Corrupt builder? No, lobby display board omits renewal date. Call 9876543210.',
      },
      [],
      '2026-12-29'
    );
    expect(noteRes.ok).toBe(true);
    expect(noteRes.note.dataKind).toBe(DATA_KINDS.LOCAL_REPORT_UNVERIFIED);
    expect(noteRes.note.verifiedByGovernment).toBe(false);
    expect(noteRes.note.observationText).not.toContain('9876543210');
    expect(noteRes.warnings.length).toBeGreaterThanOrEqual(2);

    let history = [];
    for (let i = 0; i < MAX_AUDIT_EVENTS + 10; i += 1) {
      history = appendAuditEvent(history, createAuditEvent('test', `Event ${i}`));
    }
    expect(history).toHaveLength(MAX_AUDIT_EVENTS);
  });

  it('filters sources, builds checklist/drafts, and exports TXT, JSON, and formula-safe CSV', () => {
    const nav = navigateComplianceRecords(
      {
        jurisdictionId: 'maharashtra',
        goalId: 'verify_public_records',
        occupancyId: 'mixed_use',
        heightBandId: 'high_rise',
        buildingUseId: 'matches_sanctioned',
      },
      { referenceDate: '2026-12-29' }
    );
    const checklist = buildChecklist(nav, ['chk_plan_ref']);
    expect(checklist.doneCount).toBe(1);

    const demoOnly = filterSourcesDirectory(OFFICIAL_SOURCES, {
      dataKindFilter: DATA_KINDS.ILLUSTRATIVE_EDGE_CASE,
    });
    expect(demoOnly.length).toBe(2);

    const draft = buildSourceCorrectionDraft({
      jurisdictionId: 'maharashtra',
      issueType: 'updated_renewal_rule',
      proposedUrl: 'https://mahafireservice.gov.in/',
      effectiveDate: '2026-12-29',
      details: 'Updated Form B reference guidance posted on state portal.',
    });
    expect(draft.ok).toBe(true);
    expect(draft.draft.status).toBe('LOCAL_UNSENT_DRAFT');
    expect(draft.draft.liveSubmission).toBe(false);

    const brief = buildBriefText(nav, {}, []);
    expect(brief).toContain('DECISION TRACE:');
    expect(brief).toContain('LOCAL ONLY');

    const json = JSON.parse(
      buildExportJsonBundle(
        { inputs: {}, recordStatuses: {}, conflictReviews: {}, localNotes: [], auditHistory: [] },
        nav,
        '2026-12-29'
      )
    );
    expect(json.liveIntegration).toBe(false);

    const csv = buildExportCsv(
      nav,
      [
        {
          id: 'n-1',
          dataKind: DATA_KINDS.LOCAL_REPORT_UNVERIFIED,
          buildingLabel: '=1+1',
          observedDate: '2026-12-29',
          observationText: 'Lobby missing display',
        },
      ],
      {}
    );
    expect(csv).toContain('"\'=1+1"');
  });
});
