import { describe, expect, it } from 'vitest';
import { SCHOOL_MEAL_SOURCE_CATALOG } from '../data/schoolMealCatalog.js';
import { SCHOOL_MEAL_EDGE_FIXTURES } from '../data/schoolMealFixtures.js';
import {
  addSchoolMealProcessEvent,
  computeRecordDiff,
  evaluateSchoolMealFreshness,
  evaluateSchoolMealObservation,
  generateSchoolMealSummary,
  getSchoolMealCatalog,
  importSchoolMealSourceBatch,
  mapSchoolMealToAuthorities,
  scanForSensitiveInput,
  searchSchoolMealRecords,
  validateCorrectionPayload,
  validateCorrectionResolution,
  validateReviewTransition,
  validateSchoolMealRecord,
} from './schoolMealOversightEngine.js';

describe('schoolMealOversightEngine — catalog validation, freshness, mapping & workflows', () => {
  it('validates the entire bundled multi-state catalog cleanly with zero duplicate conflicts', () => {
    const res = importSchoolMealSourceBatch(SCHOOL_MEAL_SOURCE_CATALOG);
    expect(res.ok).toBe(true);
    expect(res.conflictingIds).toEqual([]);
    expect(res.validationErrors).toEqual([]);
    expect(res.accepted.length).toBe(SCHOOL_MEAL_SOURCE_CATALOG.length);
  });

  it('skips identical duplicates on refresh and rejects conflicting IDs, bad dates, missing fields, and unsafe URLs', () => {
    const base = [SCHOOL_MEAL_EDGE_FIXTURES.validMinimal];
    const dupSame = importSchoolMealSourceBatch([SCHOOL_MEAL_EDGE_FIXTURES.duplicateIdentical], base);
    expect(dupSame.ok).toBe(true);
    expect(dupSame.identicalSkipped).toEqual(['MDM-TEST-VALID-001']);
    expect(dupSame.accepted).toEqual([]);

    const dupConflict = importSchoolMealSourceBatch(
      [SCHOOL_MEAL_EDGE_FIXTURES.duplicateConflicting],
      base
    );
    expect(dupConflict.ok).toBe(false);
    expect(dupConflict.conflictingIds).toEqual(['MDM-TEST-VALID-001']);

    for (const bad of [
      SCHOOL_MEAL_EDGE_FIXTURES.missingFields,
      SCHOOL_MEAL_EDGE_FIXTURES.invalidDate,
      SCHOOL_MEAL_EDGE_FIXTURES.unsafeUrl,
    ]) {
      expect(validateSchoolMealRecord(bad).valid).toBe(false);
    }
  });

  it('enforces configurable volatility-based freshness intervals and blocks stale/future dates from current verified presentation', () => {
    const staleEval = evaluateSchoolMealFreshness(
      SCHOOL_MEAL_EDGE_FIXTURES.staleSource,
      new Date('2026-12-26T00:00:00Z')
    );
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.freshnessState).toBe('stale');
    expect(staleEval.canPresentAsCurrentVerified).toBe(false);

    const futureEval = evaluateSchoolMealFreshness(
      SCHOOL_MEAL_EDGE_FIXTURES.futureVerifiedDate,
      new Date('2026-12-26T00:00:00Z')
    );
    expect(futureEval.isStale).toBe(true);
    expect(futureEval.freshnessState).toBe('future_dated');
    expect(futureEval.canPresentAsCurrentVerified).toBe(false);

    const customStrictPolicy = {
      portal_helpline: 2,
      state_grievance_portal: 2,
      menu_schedule_notice: 2,
      statutory_rules: 2,
    };
    const customEval = evaluateSchoolMealFreshness(
      SCHOOL_MEAL_EDGE_FIXTURES.validMinimal,
      new Date('2026-12-26T00:00:00Z'),
      customStrictPolicy
    );
    expect(customEval.isStale).toBe(true);
    expect(customEval.canPresentAsCurrentVerified).toBe(false);
  });

  it('maps Central, State, District, Municipal, and Institutional tiers and explicitly flags missing & unlisted states', () => {
    const upMap = mapSchoolMealToAuthorities({
      issueType: 'meal_not_served',
      state: 'Uttar Pradesh',
      schoolType: 'govt_school',
    });
    const tiers = new Set(upMap.steps.map((s) => s.authorityLevel));
    expect(tiers).toEqual(new Set(['institutional', 'municipal', 'district', 'state', 'central']));
    expect(upMap.hasStateSpecificPortal).toBe(true);
    expect(upMap.steps.find((s) => s.authorityLevel === 'district').status).toBe('missing');
    expect(upMap.steps.find((s) => s.authorityLevel === 'municipal').status).toBe('missing');

    const unlisted = mapSchoolMealToAuthorities(SCHOOL_MEAL_EDGE_FIXTURES.unavailableStateCase);
    expect(unlisted.hasStateSpecificPortal).toBe(false);
    expect(unlisted.unavailableNotice).toContain('Assam');
    expect(unlisted.steps.some((s) => s.status === 'unavailable_state_specific')).toBe(true);

    const rtiMap = mapSchoolMealToAuthorities({
      issueType: 'social_audit_or_smc_record',
      state: 'Maharashtra',
      schoolType: 'govt_school',
    });
    expect(rtiMap.steps.some((s) => s.record?.id === 'MDM-IN-RTI-007')).toBe(true);

    const privateMap = mapSchoolMealToAuthorities({
      issueType: 'hygiene_or_water_utensils',
      state: 'Delhi',
      schoolType: 'private_unaided',
    });
    expect(privateMap.steps[0].status).toBe('unsupported');
    expect(privateMap.steps.some((s) => s.record?.id === 'MDM-IN-FOSCOS-005')).toBe(true);
  });

  it('performs deterministic multi-filter search with explicit ranking description', () => {
    const catalog = getSchoolMealCatalog({ referenceDate: new Date('2026-12-26T00:00:00Z') });
    const search1 = searchSchoolMealRecords(catalog, {
      query: 'jansunwai',
      state: 'Uttar Pradesh',
      sortBy: 'relevance',
    });
    expect(search1.items[0].id).toBe('MDM-UP-JANSUN-002');
    expect(search1.rankingDescription).toContain('Ranked deterministically');

    const byId = searchSchoolMealRecords(catalog, { recordId: 'MDM-IN-FSSAI-004' });
    expect(byId.items).toHaveLength(1);
    expect(byId.items[0].source.url).toContain('eatrightindia.gov.in');

    const sortedAlpha = searchSchoolMealRecords(catalog, { sortBy: 'id_asc' }).items.map(
      (i) => i.id
    );
    expect(sortedAlpha).toEqual([...sortedAlpha].sort((a, b) => a.localeCompare(b, 'en')));
  });

  it('keeps conflicting school vs community accounts neutral via dayOutcome and guards holidays/menus', () => {
    const conflictObs = evaluateSchoolMealObservation(
      {
        issueType: 'meal_not_served',
        schoolType: 'govt_school',
        observationDate: '2026-12-20',
        calendarDay: 'scheduled_meal_day',
        observedStatus: 'notServed',
        schoolAccount: 'served',
        menuSource: 'school_notice',
        menuEffectiveDate: '2026-12-20',
        expectedItem: 'rice',
        servedItem: 'rice',
      },
      '2026-12-26'
    );
    expect(conflictObs.dayOutcome).toBe('conflict');
    expect(conflictObs.observationStatusLabel).toContain('unresolved');
    expect(conflictObs.nextSteps.join(' ')).toContain('Accounts differ'.replace('Accounts differ', 'differ'));

    const holidayObs = evaluateSchoolMealObservation(
      {
        issueType: 'meal_not_served',
        observationDate: '2026-12-20',
        calendarDay: 'holiday_or_closure',
        observedStatus: 'notServed',
      },
      '2026-12-26'
    );
    expect(holidayObs.nextSteps.join(' ')).toContain('holiday');
  });

  it('detects PII & student roll identifiers and blocks them in timeline, corrections, and maintainer reviews', () => {
    expect(scanForSensitiveInput(SCHOOL_MEAL_EDGE_FIXTURES.piiContaminatedNote).hasSensitiveData).toBe(
      true
    );
    expect(
      scanForSensitiveInput(SCHOOL_MEAL_EDGE_FIXTURES.childHealthContaminatedNote).hasSensitiveData
    ).toBe(true);

    const piiEvent = addSchoolMealProcessEvent([], {
      date: '2026-12-20',
      stage: 'school_head_contacted',
      actor: 'community_member_note',
      note: 'Spoke about Roll No 14 on 9876543210',
    });
    expect(piiEvent.valid).toBe(false);

    const goodEvent = addSchoolMealProcessEvent(
      [],
      {
        date: '2026-12-20',
        stage: 'school_head_contacted',
        actor: 'community_member_note',
        note: 'Requested dated Monday menu check with Headmaster.',
      },
      { referenceToday: '2026-12-26' }
    );
    expect(goodEvent.valid).toBe(true);
    const dupEvent = addSchoolMealProcessEvent(
      goodEvent.events,
      {
        date: '2026-12-20',
        stage: 'school_head_contacted',
        actor: 'community_member_note',
        note: 'Requested dated Monday menu check with Headmaster.',
      },
      { referenceToday: '2026-12-26' }
    );
    expect(dupEvent.duplicate).toBe(true);
  });

  it('validates corrections, classification appeals, maintainer diffs, and generates cited non-submission summaries', () => {
    const appealCheck = validateCorrectionPayload({
      submissionKind: 'classification_appeal',
      appealTarget: 'authority_mapping',
      recordId: 'CASE-CLASSIFICATION',
      reason: 'wrong_classification_or_advice',
      note: 'Block contact escalation path needs state basic education clarification.',
    });
    expect(appealCheck.valid).toBe(true);

    const badRes = validateCorrectionResolution({
      receiptCode: 'INVALID',
      resolution: 'resolved',
      reason: 'ok',
    });
    expect(badRes.valid).toBe(false);

    const reviewCheck = validateReviewTransition(
      {
        recordId: 'MDM-HP-PORTAL-001',
        action: 'correct',
        reason: 'Updated verified verification date after checking official listing.',
        correctedLastVerifiedDate: '2026-12-26',
        expectedRevision: 0,
      },
      null,
      '2026-12-27'
    );
    expect(reviewCheck.valid).toBe(true);

    const diff = computeRecordDiff(
      { statusOverride: 'partial', revision: 0 },
      { statusOverride: 'verified', correctedLastVerifiedDate: '2026-12-26', revision: 1 }
    );
    expect(diff).toEqual(
      expect.arrayContaining([
        { field: 'statusOverride', from: 'partial', to: 'verified' },
        { field: 'correctedLastVerifiedDate', from: null, to: '2026-12-26' },
      ])
    );

    const summary = generateSchoolMealSummary({
      caseForm: {
        issueType: 'meal_not_served',
        state: 'Uttar Pradesh',
        schoolType: 'govt_school',
        observationDate: '2026-12-20',
      },
      referenceToday: '2026-12-26',
    });
    expect(summary).toContain('UNVERIFIED OBSERVATION');
    expect(summary).toContain('https://jansunwai.up.nic.in/');
    expect(summary).toContain('does NOT submit grievances');
  });
});
