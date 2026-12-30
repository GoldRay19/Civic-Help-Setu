import { describe, it, expect } from 'vitest';
import {
  OFFICIAL_SOURCES,
  PREPAREDNESS_CHECKLISTS,
  PROCEDURES,
} from './catalog.js';
import {
  buildAuditSummary,
  buildPrintableChecklistText,
  buildSourceReviewPacket,
  detectProcedureConflicts,
  evaluateFreshness,
  evaluateProcedureHealth,
  filterProcedures,
  sortProcedures,
} from './engine.js';

describe('schoolEmergencyReunificationGuide engine', () => {
  const sourceMap = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
  const refDate = '2026-12-30';

  it('detects conflicting school vs district procedures explicitly and implicitly', () => {
    const conflicts = detectProcedureConflicts(PROCEDURES);
    const schoolConflicts = conflicts.get('odisha-balasore-school-gate-conflict') || [];
    expect(schoolConflicts.length).toBeGreaterThanOrEqual(2);
    expect(schoolConflicts.some((c) => c.otherId === 'odisha-balasore-district-reunification')).toBe(
      true,
    );
    expect(schoolConflicts.some((c) => c.field === 'releaseLocationType')).toBe(true);
    expect(schoolConflicts.some((c) => c.field === 'travelDirective')).toBe(true);

    // Implicit mismatch without conflictsWithId
    const implicit = detectProcedureConflicts([
      {
        id: 'dist-a',
        title: 'District A',
        stateId: 's1',
        districtId: 'd1',
        scope: 'district',
        status: 'verified',
        releaseLocationType: 'offsite_designated_zone',
        travelDirective: 'wait_for_official_clearance',
        guardianIdRule: 'photo_id_or_secondary_verification',
      },
      {
        id: 'sch-a',
        title: 'School A',
        stateId: 's1',
        districtId: 'd1',
        scope: 'school',
        status: 'verified',
        releaseLocationType: 'main_campus_gate',
        travelDirective: 'wait_for_official_clearance',
        guardianIdRule: 'photo_id_strict_only',
      },
    ]);
    expect(implicit.get('sch-a').map((c) => c.field)).toEqual([
      'releaseLocationType',
      'guardianIdRule',
    ]);
  });

  it('flags stale contacts (>60d), stale linked sources, and unavailable sources', () => {
    const conflicts = detectProcedureConflicts(PROCEDURES);

    const staleRec = PROCEDURES.find((p) => p.id === 'kerala-wayanad-school-stale-contact');
    const staleHealth = evaluateProcedureHealth(staleRec, {
      sourceMap,
      conflictsById: conflicts,
      referenceDate: refDate,
    });
    expect(staleHealth.isContactStale).toBe(true);
    expect(staleHealth.contactFreshness.ageDays).toBeGreaterThan(60);
    expect(staleHealth.staleSourceIds).toContain('stale-circular-demo');
    expect(staleHealth.effectiveStatus).toBe('stale');

    const unavailableRec = PROCEDURES.find((p) => p.id === 'maharashtra-pune-school-unavailable');
    const unavailableHealth = evaluateProcedureHealth(unavailableRec, {
      sourceMap,
      conflictsById: conflicts,
      referenceDate: refDate,
    });
    expect(unavailableHealth.isUnavailable).toBe(true);
    expect(unavailableHealth.unavailableSourceIds).toContain('unavailable-school-feed-demo');
    expect(unavailableHealth.effectiveStatus).toBe('unavailable');

    expect(evaluateFreshness('2026-12-20', refDate, 30).isStale).toBe(false);
    expect(evaluateFreshness('2026-10-01', refDate, 60).isStale).toBe(true);
  });

  it('computes accurate audit counts, filters, and priority sorting', () => {
    const audit = buildAuditSummary(PROCEDURES, OFFICIAL_SOURCES, refDate);
    expect(audit.totalProcedures).toBe(PROCEDURES.length);
    expect(audit.conflictingCount).toBe(2); // school + peer district
    expect(audit.staleContactCount).toBeGreaterThanOrEqual(2);
    expect(audit.unavailableSourceCount).toBe(1);
    expect(audit.staleSourceCount).toBe(2); // stale-circular-demo (>180d) + unavailable-school-feed-demo (>30d)

    const onlyConflicts = filterProcedures(PROCEDURES, { onlyConflicts: true }, { sourceMap, referenceDate: refDate });
    expect(onlyConflicts.map((p) => p.id)).toContain('odisha-balasore-school-gate-conflict');

    const onlyStaleContacts = filterProcedures(PROCEDURES, { onlyStaleContacts: true }, { sourceMap, referenceDate: refDate });
    expect(onlyStaleContacts.map((p) => p.id)).toContain('kerala-wayanad-school-stale-contact');

    const sorted = sortProcedures(PROCEDURES, 'status_priority', { sourceMap, referenceDate: refDate });
    expect(
      evaluateProcedureHealth(sorted[0], {
        sourceMap,
        conflictsById: audit.conflictsById,
        referenceDate: refDate,
      }).effectiveStatus,
    ).toBe('conflicting');
  });

  it('builds printable checklist text and redacted local-only review packets', () => {
    const text = buildPrintableChecklistText(
      PREPAREDNESS_CHECKLISTS[1],
      PROCEDURES[0],
      OFFICIAL_SOURCES,
    );
    expect(text).toContain('LIVE INCIDENT INSTRUCTIONS');
    expect(text).toContain('Do NOT enter child names, school IDs, or guardian phone numbers');
    expect(text).toContain(PROCEDURES[0].jurisdiction);
    expect(text).toContain('https://www.ndma.gov.in/images/guidelines/School-Safety-Policy.pdf');

    const res = buildSourceReviewPacket(
      {
        procedureId: 'kerala-wayanad-school-stale-contact',
        reviewerRole: 'district_education_officer',
        finding: 'stale_contact',
        observedDate: '2026-12-30',
        referenceCode: 'DEO-2026-8811',
        evidenceUrl: 'https://sdma.kerala.gov.in/?session=abc',
        summary: 'Desk contact stale; child name: Meera Nair phone 9876543210 reported.',
        proposedAction: 'Re-verify school reunification desk contact within 7 days.',
        privacyConfirmed: true,
      },
      PROCEDURES,
    );

    expect(res.ok).toBe(true);
    expect(res.packet.reviewState).toBe('LOCAL_DRAFT_NOT_SUBMITTED');
    expect(res.packet.submittedToAuthority).toBe(false);
    expect(res.packet.referenceCodeMasked).toBe('••••8811');
    expect(res.packet.evidenceUrl).toBe('https://sdma.kerala.gov.in/');
    expect(res.packet.summary).not.toContain('Meera Nair');
    expect(res.packet.summary).not.toContain('9876543210');
    expect(res.packet.checksum).toMatch(/^[0-9a-f]{8}$/);
  });
});
