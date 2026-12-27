import { describe, expect, it } from 'vitest';
import {
  CHECKLIST_ITEMS,
  COMPLAINT_CHANNELS,
  OFFICIAL_SOURCES,
  RECORD_LOCATOR_STEPS,
  SAMPLE_SCENARIOS,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  buildRedactedSummaryText,
  evaluateNotice,
  getRecommendedChecklistIds,
  isValidOfficialHttpsUrl,
  redactPrivateLocationDetails,
} from './records';

function getScenario(id) {
  return SAMPLE_SCENARIOS.find((scenario) => scenario.id === id).draft;
}

describe('electricityRowTreeTrimming records and evaluation logic', () => {
  it('handles emergency utility work without advising obstruction', () => {
    const result = evaluateNotice(getScenario('emergency_hazard'));
    expect(result.emergencyMode).toBe(true);
    expect(result.safetyDirectiveKey).toBe('emergency_do_not_obstruct');
    expect(result.flags.some((flag) => flag.code === 'EMERGENCY_HAZARD_WORK')).toBe(true);
    // Do not raise public-consultation or missing-written-notice warnings for immediate life-safety hazard repairs.
    expect(result.flags.some((flag) => flag.code === 'CONSULTATION_RECORD_MISSING')).toBe(false);
    expect(result.flags.some((flag) => flag.code === 'NO_WRITTEN_NOTICE_POSTED')).toBe(false);
    expect(result.authorizationConclusionForbidden).toBe(true);

    const permitFlag = result.flags.find((flag) => flag.code === 'MISSING_PERMIT_RECORD');
    expect(permitFlag.detailKey).toBe('flagEmergencyPostActionPermitDetail');

    // Ensure none of the supported language directives or emergency permit details advise obstructing crews.
    for (const { code } of SUPPORTED_LANGUAGES) {
      const directive = TRANSLATIONS[code].safetyDirectives.emergency_do_not_obstruct.toLowerCase();
      const postAction = TRANSLATIONS[code].flagEmergencyPostActionPermitDetail.toLowerCase();
      expect(directive.length).toBeGreaterThan(20);
      expect(postAction.length).toBeGreaterThan(20);
      expect(directive).not.toMatch(/\b(block|stop the crew|obstruct the repair|prevent emergency)\b/);
      expect(postAction).not.toMatch(/\b(block|stop the crew|obstruct the repair|prevent emergency)\b/);
    }
  });

  it('flags hazard keywords in descriptions even when emergency checkboxes are unchecked', () => {
    const result = evaluateNotice({
      statedReason: 'Fallen tree limb resting on live wire with sparking near corner pole',
      workType: 'routine_trimming',
      isEmergency: false,
      hasLiveHazard: false,
    });
    expect(result.hazardKeywordMatch).toBe(true);
    expect(result.flags.some((flag) => flag.code === 'HAZARD_KEYWORD_ADVISORY')).toBe(true);
  });

  it('never concludes tree removal is authorized or unauthorized across all permit and work states', () => {
    const result = evaluateNotice(getScenario('missing_permit'));
    expect(result.authorizationStatus).toBe('cannot_determine_without_permit');
    expect(result.authorizationConclusionForbidden).toBe(true);
    expect(result.flags.some((flag) => flag.code === 'MISSING_PERMIT_RECORD')).toBe(true);
    expect(result.flags.some((flag) => flag.code === 'CONSULTATION_RECORD_MISSING')).toBe(true);
    expect(result.compensationNotes.relevant).toBe(true);
    expect(result.compensationNotes.transmissionCorridor).toBe(true);
    expect(result.compensationNotes.suggestedFocusKeys).toContain('compFocusForum');
    expect(result.compensationNotes.suggestedFocusKeys).toContain('compFocusMop2026Rates');

    for (const workType of ['routine_trimming', 'tree_removal', 'emergency_hazard']) {
      for (const permitRecordStatus of ['missing', 'pending_verification', 'exempt_claimed', 'attached']) {
        const evaluated = evaluateNotice({ workType, permitRecordStatus, permitRef: 'ORD-10' });
        expect(evaluated.authorizationConclusionForbidden).toBe(true);
        const label = TRANSLATIONS.en.authStatusLabels[evaluated.authorizationStatus].toLowerCase();
        expect(label).not.toMatch(/\b(work is authorized|work is unauthorized|removal is legal|removal is illegal)\b/);
      }
    }

    const removalWithRef = evaluateNotice({
      workType: 'tree_removal',
      permitRecordStatus: 'attached',
      permitRef: 'TREE-2026-44',
    });
    expect(removalWithRef.authorizationStatus).toBe('permit_referenced_verify_felling_scope');
  });

  it('still requires verifying original order even when permit reference is supplied', () => {
    const result = evaluateNotice(getScenario('routine_with_permit'));
    expect(result.authorizationStatus).toBe('permit_referenced_verify_original');
    expect(result.authorizationConclusionForbidden).toBe(true);
    expect(result.emergencyMode).toBe(false);
    expect(result.safetyDirectiveKey).toBe('general_do_not_obstruct');
    expect(result.flags.some((flag) => flag.code === 'MISSING_PERMIT_RECORD')).toBe(false);
  });

  it('treats pending or unreferenced permits and exemption claims as unverified', () => {
    const pendingResult = evaluateNotice({
      permitRecordStatus: 'attached',
      permitRef: '   ',
    });
    expect(pendingResult.authorizationStatus).toBe('permit_unverified');
    expect(pendingResult.flags.some((flag) => flag.code === 'PERMIT_UNVERIFIED')).toBe(true);

    const exemptResult = evaluateNotice({
      permitRecordStatus: 'exempt_claimed',
      permitRef: '',
    });
    expect(exemptResult.authorizationStatus).toBe('exemption_claimed_verify_record');
    expect(exemptResult.flags.some((flag) => flag.code === 'EXEMPTION_CLAIMED_UNVERIFIED')).toBe(true);
  });

  it('flags changed, earlier, post-dated, missing, and invalid work dates', () => {
    const result = evaluateNotice(getScenario('changed_date'));
    expect(result.dateComparison.changed).toBe(true);
    expect(result.dateComparison.dayDifference).toBe(7);
    expect(result.dateComparison.earlierThanProposed).toBe(false);
    const dateFlag = result.flags.find((flag) => flag.code === 'WORK_DATE_CHANGED');
    expect(dateFlag).toBeTruthy();
    expect(dateFlag.detailKey).toBe('flagChangedDateDetail');
    expect(dateFlag.values).toEqual(['2026-12-20', '2026-12-27']);

    const earlierResult = evaluateNotice({
      proposedWorkDate: '2026-12-28',
      actualWorkDate: '2026-12-24',
    });
    expect(earlierResult.dateComparison.earlierThanProposed).toBe(true);
    expect(earlierResult.dateComparison.dayDifference).toBe(-4);
    expect(earlierResult.flags.find((flag) => flag.code === 'WORK_DATE_CHANGED').detailKey).toBe(
      'flagChangedDateEarlierDetail',
    );

    const postDatedNotice = evaluateNotice({
      noticeIssueDate: '2026-12-29',
      proposedWorkDate: '2026-12-27',
    });
    expect(postDatedNotice.flags.some((flag) => flag.code === 'NOTICE_DATED_AFTER_WORK')).toBe(true);

    const invalidDate = evaluateNotice({
      proposedWorkDate: '2026-02-31',
    });
    expect(invalidDate.flags.some((flag) => flag.code === 'INVALID_DATE_FORMAT')).toBe(true);

    const verbalNotice = evaluateNotice({
      noticeChannel: 'verbal_only',
      proposedWorkDate: '2026-12-28',
    });
    expect(verbalNotice.flags.some((flag) => flag.code === 'NO_WRITTEN_NOTICE_POSTED')).toBe(true);
  });

  it('handles missing proposed work date gracefully', () => {
    const result = evaluateNotice({ proposedWorkDate: '', actualWorkDate: '2026-12-28' });
    expect(result.dateComparison.changed).toBe(false);
    expect(result.flags.some((flag) => flag.code === 'MISSING_PROPOSED_DATE')).toBe(true);
  });

  it('detects multiple agencies and requires separate tracking', () => {
    const result = evaluateNotice(getScenario('multi_agency'));
    expect(result.agencyRouting.hasMultipleAgencies).toBe(true);
    expect(result.agencyRouting.separateTrackingRequired).toBe(true);
    expect(result.agencyRouting.agencies.length).toBeGreaterThanOrEqual(4);
    expect(result.flags.some((flag) => flag.code === 'MULTIPLE_AGENCIES_INVOLVED')).toBe(true);
  });

  it('flags incomplete tree inventories, count mismatches, and invalid negative counts', () => {
    const result = evaluateNotice(getScenario('incomplete_inventory'));
    expect(result.inventoryCheck.incomplete).toBe(true);
    expect(result.inventoryCheck.countMismatch).toBe(true);
    expect(result.inventoryCheck.noticeCount).toBe(5);
    expect(result.inventoryCheck.observedCount).toBe(9);
    expect(result.inventoryCheck.missingFields).toContain('species');
    expect(result.inventoryCheck.missingFields).toContain('tag_id');
    const flag = result.flags.find((item) => item.code === 'INCOMPLETE_TREE_INVENTORY');
    expect(flag).toBeTruthy();
    expect(flag.values).toContain('notice=5');
    expect(flag.values).toContain('observed=9');

    const badCount = evaluateNotice({
      noticeTreeCount: '-3',
      observedTreeCount: '2',
      inventoryDetailsComplete: true,
    });
    expect(badCount.inventoryCheck.incomplete).toBe(true);
    expect(badCount.flags.find((item) => item.code === 'INCOMPLETE_TREE_INVENTORY').values).toContain(
      'invalid_count',
    );
  });

  it('masks English and Devanagari private property locations, phones, IDs, and tracker details without masking public corridor names', () => {
    const sample =
      'Near House No. 42B, Plot #17, Survey No. 118/2, H. No. 9/A, PIN 411001, GPS 28.6139° N, 77.2090° E, call +919876543210 or 020-25501269, test@example.org, ID 1234-5678-9012, PAN ABCDE1234F, मकान नं. 18, सर्वे नं. 45/2';
    const redacted = redactPrivateLocationDetails(sample);
    expect(redacted.redactedCount).toBeGreaterThanOrEqual(11);
    expect(redacted.detectedTypes).toEqual(
      expect.arrayContaining([
        'coordinates',
        'email',
        'phone',
        'id_number',
        'pin_code',
        'private_property_ref',
      ]),
    );
    expect(redacted.redactedText).not.toContain('42B');
    expect(redacted.redactedText).not.toContain('28.6139');
    expect(redacted.redactedText).not.toContain('9876543210');
    expect(redacted.redactedText).not.toContain('25501269');
    expect(redacted.redactedText).not.toContain('test@example.org');
    expect(redacted.redactedText).not.toContain('1234-5678-9012');
    expect(redacted.redactedText).not.toContain('ABCDE1234F');
    expect(redacted.redactedText).not.toContain('411001');
    expect(redacted.redactedText).not.toContain('मकान नं. 18');
    expect(redacted.redactedText).not.toContain('सर्वे नं. 45/2');

    // Public corridor labels should never trigger false-positive redactions.
    const publicSafe = redactPrivateLocationDetails(
      'Public service road opposite Ward 12 Community Park near Bus Stop 4, 66 kV corridor',
    );
    expect(publicSafe.redactedCount).toBe(0);

    const evaluated = evaluateNotice({
      noticeRef: 'REF-Plot 7',
      affectedPublicArea: 'Public lane beside Flat 304 and 19.0760, 72.8777',
      statedReason: 'Line clearance near Plot 12',
    });
    expect(evaluated.flags.some((flag) => flag.code === 'PRIVATE_LOCATION_DETECTED')).toBe(true);
    const summary = buildRedactedSummaryText(
      { noticeRef: 'REF-Plot 7', affectedPublicArea: 'Flat 304' },
      evaluated,
      {
        utility: [
          {
            id: 'u1',
            reference: 'REQ-1',
            dateSent: '2026-12-25',
            channel: 'portal',
            status: 'sent_awaiting',
            followUpDate: '2027-01-02',
            notes: 'Outside House No. 55',
          },
        ],
        localAuthority: [
          {
            id: 'a1',
            reference: 'AUTH-1',
            dateSent: '2026-12-25',
            channel: 'email',
            status: 'acknowledged',
            followUpDate: '2027-01-04',
            notes: 'Email reply from user@example.com',
          },
        ],
      },
      TRANSLATIONS.en,
      ['notice_copy', 'permit_record'],
    );
    expect(summary).toContain('[REDACTED-PRIVATE-REF]');
    expect(summary).toContain('[REDACTED-COORDS]');
    expect(summary).toContain('[REDACTED-EMAIL]');
    expect(summary).not.toContain('Flat 304');
    expect(summary).not.toContain('Plot 7');
    expect(summary).not.toContain('House No. 55');
    expect(summary).not.toContain('user@example.com');
    expect(summary).not.toContain('19.0760');
    expect(summary).toContain('Checklist items checked: 2 / 10');
  });

  it('includes jurisdiction, verified HTTPS source URL, effective date, and verification status for all official sources', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(6);
    for (const source of OFFICIAL_SOURCES) {
      expect(source.jurisdiction).toBeTruthy();
      expect(isValidOfficialHttpsUrl(source.sourceUrl)).toBe(true);
      expect(source.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(source.lastCheckedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(['verified_official_portal', 'verify_local_update']).toContain(source.verificationStatus);
    }
    expect(OFFICIAL_SOURCES.find((s) => s.id === 'central-mop-row').effectiveDate).toBe('2026-10-06');
    expect(OFFICIAL_SOURCES.find((s) => s.id === 'central-cea-safety').effectiveDate).toBe('2023-06-12');
    expect(OFFICIAL_SOURCES.find((s) => s.id === 'central-electricity-act').secondarySourceUrl).toBe(
      'https://www.indiacode.nic.in/handle/123456789/20101',
    );
  });

  it('maintains full translation key parity including sources, locator steps, and complaint channels across English, Hindi, and Marathi', () => {
    const baseKeys = Object.keys(TRANSLATIONS.en).sort();
    for (const { code } of SUPPORTED_LANGUAGES) {
      const langKeys = Object.keys(TRANSLATIONS[code]).sort();
      expect(langKeys).toEqual(baseKeys);
      for (const item of CHECKLIST_ITEMS) {
        expect(TRANSLATIONS[code].checklistItems[item.id]).toBeTruthy();
      }
      for (const step of RECORD_LOCATOR_STEPS) {
        expect(TRANSLATIONS[code].locatorSteps[step.id]).toBeTruthy();
      }
      for (const channel of COMPLAINT_CHANNELS) {
        expect(TRANSLATIONS[code].complaintChannels[channel.id].title).toBeTruthy();
        expect(TRANSLATIONS[code].complaintChannels[channel.id].handles).toBeTruthy();
        expect(TRANSLATIONS[code].complaintChannels[channel.id].howToUse).toBeTruthy();
      }
      for (const source of OFFICIAL_SOURCES) {
        const localizedSource = TRANSLATIONS[code].sources[source.id];
        expect(localizedSource).toBeTruthy();
        expect(localizedSource.title).toBeTruthy();
        expect(localizedSource.jurisdiction).toBeTruthy();
        expect(localizedSource.authority).toBeTruthy();
        expect(localizedSource.scope).toBeTruthy();
        expect(localizedSource.effectiveDateNote).toBeTruthy();
        expect(localizedSource.permissionHint).toBeTruthy();
        expect(localizedSource.consultationHint).toBeTruthy();
      }
    }
  });

  it('recommends context-appropriate checklist items based on active flags', () => {
    const missingPermitDraft = getScenario('missing_permit');
    const missingPermitResult = evaluateNotice(missingPermitDraft);
    const recommended = getRecommendedChecklistIds(missingPermitResult, missingPermitDraft);
    expect(recommended).toContain('permit_record');
    expect(recommended).toContain('consultation_record');
    expect(recommended).toContain('compensation_sheet');
    expect(recommended).toContain('tree_inventory');
  });
});
