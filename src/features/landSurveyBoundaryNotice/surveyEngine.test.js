import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  HEARING_VERIFICATION_WARNING,
  NON_DETERMINATION_NOTICE,
  SAMPLE_SURVEY_NOTICES,
  STATE_WORKFLOWS,
} from './catalog.js';
import {
  addMapVersion,
  addRelatedParty,
  buildNeutralSummaryPacket,
  buildNoticeChronology,
  buildPreparedChecklist,
  detectMapVersionConflicts,
  evaluateJointParcelContext,
  evaluateNoticeCompleteness,
  evaluateNoticeRecord,
  getStateWorkflow,
  normalizeNoticeRecord,
  resolveHearingStatus,
} from './surveyEngine.js';

describe('landSurveyBoundaryNotice surveyEngine (#5492)', () => {
  it('detects conflicting map versions without determining legal boundaries', () => {
    const base = normalizeNoticeRecord(SAMPLE_SURVEY_NOTICES[0]);
    const conflicts = detectMapVersionConflicts(base);

    expect(conflicts.hasConflict).toBe(true);
    expect(conflicts.versionCount).toBe(2);
    expect(conflicts.distinctAreas).toEqual(['0.84 Hectare', '0.79 Hectare']);
    expect(conflicts.nonConclusiveGuidance).toContain('does not decide which map or boundary is legally binding');

    const singleMapNotice = normalizeNoticeRecord({
      ...SAMPLE_SURVEY_NOTICES[2],
      mapVersions: [SAMPLE_SURVEY_NOTICES[2].mapVersions[0]],
    });
    expect(detectMapVersionConflicts(singleMapNotice).hasConflict).toBe(false);

    const updated = addMapVersion(singleMapNotice, {
      sourceLabel: 'Drone Resurvey Draft',
      versionDate: '2026-07-10',
      recordedArea: '0.395 Hectare',
      discrepancyNote: 'Area differs from 1991 Shajra',
    });
    expect(detectMapVersionConflicts(updated).hasConflict).toBe(true);
  });

  it('tracks rescheduled hearings chronologically and warns users to verify directly with issuing office', () => {
    const notice = normalizeNoticeRecord(SAMPLE_SURVEY_NOTICES[0]);
    const hearing = resolveHearingStatus(notice);

    expect(hearing.isRescheduled).toBe(true);
    expect(hearing.effectiveDate).toBe('2026-08-28');
    expect(hearing.history).toHaveLength(2);
    expect(hearing.history[0].date).toBe('2026-08-10');
    expect(hearing.history[1].date).toBe('2026-08-28');
    expect(hearing.verifiedWithOffice).toBe(false);
    expect(hearing.verificationWarning).toBe(HEARING_VERIFICATION_WARNING);

    const checklist = buildPreparedChecklist(notice, {});
    const hearingItem = checklist.items.find((i) => i.id === 'confirm_hearing_date_office');
    expect(hearingItem.priority).toBe('high');
  });

  it('supports joint parcels with multiple privacy-safe party labels and notice-service tracking', () => {
    const notice = normalizeNoticeRecord(SAMPLE_SURVEY_NOTICES[0]);
    const joint = evaluateJointParcelContext(notice);

    expect(joint.isJointParcel).toBe(true);
    expect(joint.coSharerCount).toBe(2);
    expect(joint.adjoiningCount).toBe(1);
    expect(joint.unservedParties).toHaveLength(1);
    expect(joint.jointGuidance).toContain('do not adjudicate legal partition or title');

    const added = addRelatedParty(notice, {
      label: 'Co-sharer C 9876543210',
      role: 'co_sharer',
      noticeServed: 'not_served',
    });
    expect(added.piiDetected).toBe(true);
    expect(added.addedParty.label).not.toContain('9876543210');
    expect(added.notice.relatedParties).toHaveLength(4);
  });

  it('flags missing notice pages and elevates full-notice verification checklist items', () => {
    const notice = normalizeNoticeRecord(SAMPLE_SURVEY_NOTICES[1]);
    const completeness = evaluateNoticeCompleteness(notice);

    expect(completeness.isIncomplete).toBe(true);
    expect(completeness.missingPageItems.map((m) => m.id)).toEqual([
      'annexure_sketch',
      'adjoining_schedule',
      'seal_signature_page',
    ]);
    expect(completeness.warnings[0]).toContain('Missing notice pages flagged');

    const checklist = buildPreparedChecklist(notice, {});
    const fullNoticeItem = checklist.items.find((i) => i.id === 'verify_full_notice');
    expect(fullNoticeItem.priority).toBe('high');
  });

  it('provides state-specific terminology and dated official portal provenance without inventing local rules', () => {
    for (const stateId of Object.keys(STATE_WORKFLOWS)) {
      const wf = getStateWorkflow(stateId);
      expect(wf.terminology.ror).toBeTruthy();
      expect(wf.terminology.map).toBeTruthy();
      expect(wf.terminology.measurement).toBeTruthy();
      expect(wf.requestSteps.length).toBeGreaterThanOrEqual(3);
      expect(wf.objectionSteps.length).toBeGreaterThanOrEqual(3);
      expect(wf.portals.length).toBeGreaterThanOrEqual(1);
      for (const portal of wf.portals) {
        expect(portal.url.startsWith('https://')).toBe(true);
        expect(portal.issuingAuthority).toBeTruthy();
        expect(portal.jurisdiction).toBeTruthy();
        expect(portal.lastVerifiedDate).toBe(CATALOG_REFERENCE_DATE);
        expect(portal.sourceStatus).toBe('official_portal_link_reviewed');
        expect(portal.publicationDate).toBeNull();
        expect(portal.effectiveDate).toBeNull();
      }
    }

    expect(getStateWorkflow('mh').terminology.ror).toContain('7/12');
    expect(getStateWorkflow('ka').terminology.measurement).toContain('Phodi');
    expect(getStateWorkflow('up').terminology.measurement).toContain('Hadbandi');
    expect(getStateWorkflow('tn').terminology.map).toContain('FMB');
    expect(getStateWorkflow('rj').terminology.ror).toContain('Jamabandi');
    expect(getStateWorkflow('unknown_state').id).toBe('other');
  });

  it('exports a neutral summary without exposing full parcel or personal identifiers by default', () => {
    const notice = normalizeNoticeRecord({
      ...SAMPLE_SURVEY_NOTICES[0],
      notes: 'Call applicant@example.com or 9876543210 about parcel.',
    });
    const chronology = buildNoticeChronology(notice, [
      {
        id: 'ev-1',
        date: '2026-08-14',
        category: 'Record Request',
        summary: 'Requested certified 1972 Tippan copy',
        note: 'Inward slip retained',
      },
    ]);
    expect(chronology.some((c) => c.summary.includes('1972 Tippan'))).toBe(true);

    const { packet, textSummary } = buildNeutralSummaryPacket({
      notices: [notice],
      activeNoticeId: notice.id,
      checkedIdsByNotice: { [notice.id]: { gather_certified_ror: true } },
      chronologyEventsByNotice: { [notice.id]: [{ date: '2026-08-14', category: 'Record Request', summary: 'Applied for Tippan' }] },
    });

    expect(packet.identifiersMasked).toBe(true);
    expect(packet.nonDeterminationStatement).toBe(NON_DETERMINATION_NOTICE);
    expect(packet.hearingVerificationWarning).toBe(HEARING_VERIFICATION_WARNING);

    const exportedNotice = packet.notices[0];
    expect(exportedNotice.identifiersMasked).toBe(true);
    expect(exportedNotice.parcelReference).toBe(notice.maskedParcelRef);
    expect(exportedNotice.surveyReference).toBe(notice.maskedSurveyRef);
    expect(textSummary).not.toContain('318/2B');
    expect(textSummary).not.toContain('4418');
    expect(textSummary).not.toContain('applicant@example.com');
    expect(textSummary).not.toContain('9876543210');
    expect(textSummary).toContain('[NON-DETERMINATION]');
    expect(textSummary).toContain('[VERIFY HEARING DATES]');
    expect(textSummary).toContain('Maharashtra');

    const evalSummary = evaluateNoticeRecord(notice);
    expect(evalSummary.mapConflicts.hasConflict).toBe(true);
    expect(evalSummary.hearing.isRescheduled).toBe(true);
    expect(evalSummary.jointParcel.isJointParcel).toBe(true);

    // Multi-notice export always masks full references, even if an older caller passes the removed option.
    const noticeWithPiiInRef = normalizeNoticeRecord({
      ...SAMPLE_SURVEY_NOTICES[1],
      rawParcelRef: 'Survey No. 74/3 9876543210',
    });
    const multiExport = buildNeutralSummaryPacket({
      notices: [notice, noticeWithPiiInRef],
      activeNoticeId: null,
      exposeFullRefs: true,
    });
    expect(multiExport.packet.notices).toHaveLength(2);
    expect(multiExport.packet.identifiersMasked).toBe(true);
    expect(multiExport.packet.notices[0].parcelReference).toBe(notice.maskedParcelRef);
    expect(multiExport.packet.notices[0].surveyReference).toBe(notice.maskedSurveyRef);
    expect(multiExport.textSummary).not.toContain('9876543210');
    expect(multiExport.textSummary).toContain('Full parcel and survey references are always masked');

    // Direct hearingDate update takes precedence over older history entry
    const editedDateNotice = normalizeNoticeRecord({
      ...SAMPLE_SURVEY_NOTICES[2],
      hearingDate: '2026-10-05',
      hearingStatus: 'rescheduled',
    });
    expect(resolveHearingStatus(editedDateNotice).effectiveDate).toBe('2026-10-05');
  });
});

describe('survey export privacy and schedule corrections', () => {
  it('keeps private labels and identifiers out of text and JSON, including chronology', () => {
    const secret = 'PrivateAlias';
    const notice = {
      id: secret, title: secret, noticeIssuer: secret, villageOrWard: secret, notes: secret,
      rawParcelRef: '***PrivateAlias/7', rawSurveyRef: '***PrivateAlias',
      relatedParties: [{ label: secret, role: 'co_sharer' }],
      mapVersions: [{ sourceLabel: secret, recordedArea: secret }, { recordedArea: '2 ha' }],
      hearingHistory: [{ date: '2026-10-02', note: secret }],
    };
    const result = buildNeutralSummaryPacket({
      notices: [notice],
      chronologyEventsByNotice: { [secret]: [{ category: 'Record Request', summary: secret }] },
    });
    expect(JSON.stringify(result)).not.toContain(secret);
    expect(result.textSummary).toContain('Party 1');
    expect(result.textSummary).toContain('Record Request');
    expect(result.textSummary).toContain('2026-10-02');
    expect(result.packet.notices[0].mapConflictDetected).toBe(true);
    expect(buildNeutralSummaryPacket({ notices: [notice], activeNoticeId: 'removed' }).packet.notices).toEqual([]);
  });

  it('does not carry confirmation from a later date to a moved or cleared hearing', () => {
    const hearingHistory = [
      { date: '2026-12-22', verifiedWithOffice: true },
      { date: '2026-12-11', status: 'rescheduled', verifiedWithOffice: false },
    ];
    const current = (hearingDate) =>
      resolveHearingStatus(normalizeNoticeRecord({ hearingDate, hearingHistory }));
    expect(current('2026-12-22').verifiedWithOffice).toBe(true);
    expect(current('2026-12-11').verifiedWithOffice).toBe(false);
    expect(current('').isUnconfirmed).toBe(true);
    expect(current('').verifiedWithOffice).toBe(false);
  });

  it('rejects malformed calendar dates and labels synthetic records in exports', () => {
    const invalidDate = normalizeNoticeRecord({
      ...SAMPLE_SURVEY_NOTICES[0],
      hearingDate: '2026-02-30',
      mapVersions: [{ versionDate: '2026-13-01' }],
    });
    expect(invalidDate.hearingDate).toBe('');
    expect(invalidDate.mapVersions[0].versionDate).toBe('');

    const { packet, textSummary } = buildNeutralSummaryPacket({ notices: [SAMPLE_SURVEY_NOTICES[0]] });
    expect(packet.notices[0].recordOrigin).toBe('synthetic_fixture');
    expect(textSummary).toContain('Synthetic sample, not a real notice');
  });
});
