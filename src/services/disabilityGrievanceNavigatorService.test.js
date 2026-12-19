import { describe, it, expect } from 'vitest';
import {
  DIRECTORY_STATUSES,
  DISABILITY_GRIEVANCE_OFFICES,
  OFFICE_CATEGORIES,
} from '../data/disabilityGrievanceNavigatorData.js';
import {
  NON_GUARANTEE_DISCLAIMER,
  buildNeutralComplaintSummary,
  buildSafeGrievanceShareUrl,
  evaluateOfficeChannelEligibility,
  filterGrievanceOffices,
  getEffectiveOfficeState,
  getLocalizedField,
  hasSensitivePersonalData,
  isSourceStale,
  parseGrievanceShareParams,
  recommendGrievancePathway,
  validateChannelFinderInput,
  validateOfficeProvenance,
} from './disabilityGrievanceNavigatorService.js';

const REF_DATE = new Date('2026-12-19T00:00:00Z');

describe('disabilityGrievanceNavigatorService — schema, provenance & lifecycle coverage', () => {
  it('validates every office record and every rule has authority, official URL, jurisdiction, and verified date', () => {
    expect(DISABILITY_GRIEVANCE_OFFICES.length).toBeGreaterThanOrEqual(12);
    for (const office of DISABILITY_GRIEVANCE_OFFICES) {
      expect(validateOfficeProvenance(office), office.id).toEqual([]);
    }
  });

  it('covers all office categories and all five lifecycle statuses transparently', () => {
    const categories = new Set(DISABILITY_GRIEVANCE_OFFICES.map((o) => o.officeCategory));
    for (const cat of OFFICE_CATEGORIES) {
      expect(categories.has(cat), `expected office category ${cat}`).toBe(true);
    }

    const statuses = new Set(DISABILITY_GRIEVANCE_OFFICES.map((o) => o.status));
    for (const st of DIRECTORY_STATUSES) {
      expect(statuses.has(st), `expected lifecycle status ${st}`).toBe(true);
    }
  });

  it('never invents unverified state contacts, timelines, or portal URLs', () => {
    const gujarat = DISABILITY_GRIEVANCE_OFFICES.find((o) => o.id === 'scpd-gujarat-unavailable');
    expect(gujarat.submissionPortalUrl).toBeNull();
    expect(gujarat.rules.submissionMethod.summary).toBeNull();
    expect(gujarat.rules.followUp.summary).toBeNull();
    expect(gujarat.contactDetails.helplineOrPhone).toBeNull();

    const bihar = DISABILITY_GRIEVANCE_OFFICES.find((o) => o.id === 'scpd-bihar-awaiting-verification');
    expect(bihar.submissionPortalUrl).toBeNull();
    expect(bihar.rules.requiredMaterial.summary).toBeNull();
  });
});

describe('disabilityGrievanceNavigatorService — stale sources & transparency', () => {
  it('flags sources verified more than 180 days ago as stale and blocks positive verification status', () => {
    expect(isSourceStale('2026-12-10', REF_DATE)).toBe(false);
    expect(isSourceStale('2026-04-10', REF_DATE)).toBe(true);
    expect(isSourceStale(null, REF_DATE)).toBe(true);

    const karnataka = DISABILITY_GRIEVANCE_OFFICES.find((o) => o.id === 'scpd-karnataka-stale');
    const effective = getEffectiveOfficeState(karnataka, REF_DATE);
    expect(effective.isStale).toBe(true);
    expect(effective.canShowVerifiedDetails).toBe(false);
    expect(effective.transparencyNotice).toMatch(/re-verification/i);

    const freshOnly = filterGrievanceOffices(
      DISABILITY_GRIEVANCE_OFFICES,
      { hideStale: true },
      REF_DATE
    );
    expect(freshOnly.some((o) => o.id === 'scpd-karnataka-stale')).toBe(false);
  });

  it('labels expired, paused, unavailable, and awaiting_verification offices transparently', () => {
    const expired = DISABILITY_GRIEVANCE_OFFICES.find(
      (o) => o.id === 'pwd-act-1995-commissioner-expired'
    );
    expect(getEffectiveOfficeState(expired, REF_DATE).status).toBe('expired');
    expect(getEffectiveOfficeState(expired, REF_DATE).canShowVerifiedDetails).toBe(false);

    const paused = DISABILITY_GRIEVANCE_OFFICES.find((o) => o.id === 'scpd-haryana-paused');
    expect(getEffectiveOfficeState(paused, REF_DATE).status).toBe('paused');
    expect(getEffectiveOfficeState(paused, REF_DATE).canShowVerifiedDetails).toBe(false);
  });
});

describe('disabilityGrievanceNavigatorService — jurisdiction filtering & channel eligibility', () => {
  it('filters state records accurately and respects includeNational toggle', () => {
    const mhWithNational = filterGrievanceOffices(
      DISABILITY_GRIEVANCE_OFFICES,
      { state: 'Maharashtra', includeNational: true },
      REF_DATE
    );
    expect(mhWithNational.some((o) => o.id === 'scpd-maharashtra')).toBe(true);
    expect(mhWithNational.some((o) => o.id === 'ccpd-central-channel')).toBe(true);
    expect(mhWithNational.some((o) => o.id === 'scpd-delhi')).toBe(false);

    const mhOnly = filterGrievanceOffices(
      DISABILITY_GRIEVANCE_OFFICES,
      { state: 'Maharashtra', includeNational: false },
      REF_DATE
    );
    expect(mhOnly.map((o) => o.id)).toEqual(['scpd-maharashtra']);
  });

  it('never matches an unknown-jurisdiction record when filtering by state', () => {
    const unknownOffice = {
      ...DISABILITY_GRIEVANCE_OFFICES[0],
      id: 'unknown-jurisdiction-office',
      jurisdiction: null,
    };
    expect(
      filterGrievanceOffices([unknownOffice], { state: 'Delhi' }, REF_DATE)
    ).toEqual([]);
  });

  it('validates channel finder inputs and blocks positive eligibility for expired, paused, unavailable, or stale channels', () => {
    const missingState = validateChannelFinderInput({
      respondentScope: 'state_government',
      state: 'All',
    });
    expect(missingState.valid).toBe(false);
    expect(missingState.errors.state).toMatch(/Select a State or Union Territory/i);

    const ccpd = DISABILITY_GRIEVANCE_OFFICES.find((o) => o.id === 'ccpd-central-channel');
    const ccpdForState = evaluateOfficeChannelEligibility(
      ccpd,
      { respondentScope: 'state_government', state: 'Maharashtra' },
      REF_DATE
    );
    expect(ccpdForState.outcome).toBe('outside_respondent_scope');
    expect(ccpdForState.disclaimer).toBe(NON_GUARANTEE_DISCLAIMER);

    const ccpdForCentral = evaluateOfficeChannelEligibility(
      ccpd,
      {
        respondentScope: 'central_government',
        complaintDomain: 'employment_discrimination',
        priorGroFiled: 'no',
      },
      REF_DATE
    );
    expect(ccpdForCentral.outcome).toBe('potentially_applicable_verify_officially');
    expect(ccpdForCentral.caveats.some((c) => /Section 23/i.test(c))).toBe(true);

    const staleKarnataka = DISABILITY_GRIEVANCE_OFFICES.find((o) => o.id === 'scpd-karnataka-stale');
    expect(
      evaluateOfficeChannelEligibility(
        staleKarnataka,
        { respondentScope: 'state_government', state: 'Karnataka' },
        REF_DATE
      ).outcome
    ).toBe('unverified_or_paused');

    const expired = DISABILITY_GRIEVANCE_OFFICES.find(
      (o) => o.id === 'pwd-act-1995-commissioner-expired'
    );
    expect(
      evaluateOfficeChannelEligibility(expired, { respondentScope: 'central_government' }, REF_DATE)
        .outcome
    ).toBe('expired_channel');
  });

  it('recommends primary GRO and statutory Commissioner escalation pathways without promising outcomes', () => {
    const rec = recommendGrievancePathway(
      {
        respondentScope: 'state_government',
        state: 'Delhi',
        complaintDomain: 'built_environment_accessibility',
        priorGroFiled: 'yes',
      },
      DISABILITY_GRIEVANCE_OFFICES,
      REF_DATE
    );
    expect(rec.valid).toBe(true);
    expect(rec.primaryOffices.some((o) => o.id === 'govt-establishment-gro-sec23')).toBe(true);
    expect(rec.escalationOffices.some((o) => o.id === 'scpd-delhi')).toBe(true);
    expect(rec.escalationOffices.some((o) => o.id === 'ccpd-central-channel')).toBe(false);
    expect(rec.disclaimer).toBe(NON_GUARANTEE_DISCLAIMER);
  });
});

describe('disabilityGrievanceNavigatorService — neutral summary builder, privacy & i18n fallback', () => {
  it('builds a neutral complaint summary without legal guarantees and rejects PII or invalid dates', () => {
    const empty = buildNeutralComplaintSummary({ subjectLine: '', factsSummary: '' });
    expect(empty.valid).toBe(false);

    const badDate = buildNeutralComplaintSummary({
      subjectLine: 'Accessible ramp request',
      factsSummary: 'Main entrance has steps only.',
      incidentDate: '19-12-2026',
    });
    expect(badDate.valid).toBe(false);

    const withPii = buildNeutralComplaintSummary({
      subjectLine: 'Exam scribe issue',
      factsSummary: 'Call me on 9876543210 or email citizen@example.com.',
    });
    expect(withPii.valid).toBe(false);
    expect(withPii.error).toMatch(/Remove Aadhaar, PAN, UDID numbers/i);

    const valid = buildNeutralComplaintSummary({
      targetOfficeId: 'ccpd-central-channel',
      respondentScope: 'central_government',
      state: 'Delhi',
      complaintDomain: 'education_inclusion',
      subjectLine: 'Request for accessible ground-floor exam room',
      respondentOffice: 'Central Examination Centre',
      incidentDate: '2026-12-01',
      factsSummary: 'Admit card assigned third floor without lift access.',
      accommodationRequested: 'Ground-floor seating and accessible washroom.',
      priorGroStep: 'Sent written request to centre superintendent on 2026-12-02.',
      enclosures: ['Copy of Disability Certificate / UDID card (attach directly on official portal)'],
    });
    expect(valid.valid).toBe(true);
    expect(valid.summaryText).toContain('NEUTRAL DISABILITY GRIEVANCE SUMMARY DRAFT');
    expect(valid.summaryText).toContain(NON_GUARANTEE_DISCLAIMER);
    expect(valid.markdownText).toMatch(/^# NEUTRAL DISABILITY GRIEVANCE SUMMARY DRAFT/);
  });

  it('detects PII and keeps private notes, summary drafts, and sensitive queries out of shareable URLs', () => {
    expect(hasSensitivePersonalData('1234 5678 9012')).toBe(true);
    expect(hasSensitivePersonalData('ABCDE1234F')).toBe(true);
    expect(hasSensitivePersonalData('citizen@example.in')).toBe(true);
    expect(hasSensitivePersonalData('9876543210')).toBe(true);
    expect(hasSensitivePersonalData('UDID DL0123456789012345')).toBe(true);
    expect(hasSensitivePersonalData('2026-12-02-9012')).toBe(true);
    expect(hasSensitivePersonalData('Submitted request on 2026-12-02')).toBe(false);
    expect(hasSensitivePersonalData('Rule 38')).toBe(false);

    const shared = buildSafeGrievanceShareUrl('/disability-grievance-navigator', {
      officeCategory: 'state_commissioner',
      state: 'Maharashtra',
      query: '9876543210',
      hasPrivateNotes: true,
      hasSummaryDraft: true,
    });
    expect(shared.path).toBe(
      '/disability-grievance-navigator?office=state_commissioner&state=Maharashtra'
    );
    expect(shared.path).not.toContain('9876543210');
    expect(shared.omitted).toEqual([
      'search text (blocked for privacy)',
      'private follow-up notes',
      'complaint summary builder draft',
    ]);

    const hostile = parseGrievanceShareParams(
      new URLSearchParams('office=__proto__&state=Atlantis&q=1234+5678+9012')
    );
    expect(hostile.officeCategory).toBe('all');
    expect(hostile.state).toBe('All');
    expect(hostile.query).toBe('');
    expect(hostile.queryBlockedForPrivacy).toBe(true);
  });

  it('falls back transparently to English when a record field has no translation', () => {
    const ccpd = DISABILITY_GRIEVANCE_OFFICES.find((o) => o.id === 'ccpd-central-channel');
    expect(getLocalizedField(ccpd, 'title', 'hi').isFallback).toBe(false);
    expect(getLocalizedField(ccpd, 'title', 'ta').isFallback).toBe(true);
    expect(getLocalizedField(ccpd, 'title', 'ta').text).toBe(ccpd.title);
  });
});
