import { afterEach, describe, expect, it } from 'vitest';
import { setCurrentActor } from '../../services/accessControl.js';
import {
  DIRECTORY_META,
  FACILITY_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildPrintableChecklist,
  computeDistanceKm,
  evaluateNoticeFreshness,
  evaluateSourceFreshness,
  findReferralAlternatives,
  mergePublishedUpdates,
  searchFacilities,
} from './engine.js';
import {
  detectSensitiveHealthContent,
  redactUserText,
  safeEmergencyTelHref,
  safeOfficialUrl,
} from './privacy.js';
import {
  findForbiddenFields,
  validateFacilityProfile,
  validateOfficialSource,
  validateReferralOrGapRecord,
} from './schema.js';
import { createEmptyContinuityState } from './storage.js';
import {
  approvePendingDraft,
  checkContinuityPublisherPermission,
  createPendingUpdateDraft,
  publishVerifiedServiceUpdate,
  readAuditEvents,
  recordInformationGap,
  recordReferralLog,
  resolveInformationGap,
} from './workflow.js';

const ADMIN_ACTOR = {
  id: 'reviewer-mh-01',
  role: 'admin',
  healthJurisdictions: ['maharashtra:pune'],
};

const OTHER_DISTRICT_ADMIN = {
  id: 'reviewer-kl-01',
  role: 'admin',
  healthJurisdictions: ['kerala:ernakulam'],
};

const CITIZEN_ACTOR = {
  id: 'citizen-01',
  role: 'citizen',
};

afterEach(() => {
  setCurrentActor(null);
});

describe('publicHealthFacilityContinuityNavigator schema & dataset', () => {
  it('validates all official sources and facility profiles with zero forbidden patient/clinical fields', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    OFFICIAL_SOURCES.forEach((src) => {
      expect(validateOfficialSource(src).valid).toBe(true);
    });
    FACILITY_PROFILES.forEach((facility) => {
      const result = validateFacilityProfile(facility, sourceIds);
      expect(result.valid, `${facility.id}: ${result.errors.join(', ')}`).toBe(true);
      expect(findForbiddenFields(facility)).toEqual([]);
    });
  });

  it('rejects records containing patient medical records or live clinical counts', () => {
    const badRecord = {
      serviceId: 'opd',
      locality: 'Aundh',
      patientName: 'Test Person',
      abhaId: '12-3456-7890-1234',
      diagnosis: 'Acute issue',
      bedsAvailable: 5,
    };
    const result = validateReferralOrGapRecord(badRecord);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('patientName');
    expect(result.errors[0]).toContain('abhaId');
    expect(result.errors[0]).toContain('diagnosis');
    expect(result.errors[0]).toContain('bedsAvailable');
  });
});

describe('search by service, facility, and locality', () => {
  it('filters by locality, facility name, and service status', () => {
    const byLocality = searchFacilities(FACILITY_PROFILES, { query: 'Edappally' });
    expect(byLocality.map((f) => f.id)).toEqual(['fac-kl-phc-edappally']);

    // Searching a diverted locality ("Baner") also surfaces the disrupted origin facility referencing it.
    const byDivertedLocality = searchFacilities(FACILITY_PROFILES, { query: 'Baner' });
    expect(byDivertedLocality.map((f) => f.id)).toContain('fac-pune-uhc-baner');
    expect(byDivertedLocality.map((f) => f.id)).toContain('fac-pune-dh-aundh');

    const byFacility = searchFacilities(FACILITY_PROFILES, { query: 'Jan Aushadhi' });
    expect(byFacility).toHaveLength(1);
    expect(byFacility[0].id).toBe('fac-pune-pmbjp-pashan');

    const byServiceAndState = searchFacilities(FACILITY_PROFILES, {
      serviceId: 'medicine_counter',
      stateId: 'maharashtra',
      statusFilter: 'operational',
    });
    expect(byServiceAndState.map((f) => f.id)).toContain('fac-pune-uhc-baner');
    expect(byServiceAndState.map((f) => f.id)).toContain('fac-pune-pmbjp-pashan');
    expect(byServiceAndState.map((f) => f.id)).not.toContain('fac-pune-dh-aundh');
  });

  it('filters disrupted, incomplete, and stale records cleanly', () => {
    const disrupted = searchFacilities(FACILITY_PROFILES, { statusFilter: 'disrupted' });
    expect(disrupted.map((f) => f.id)).toContain('fac-pune-dh-aundh');

    const incomplete = searchFacilities(FACILITY_PROFILES, { statusFilter: 'incomplete' });
    expect(incomplete.map((f) => f.id)).toContain('fac-pune-uhc-baner');
    expect(incomplete.map((f) => f.id)).toContain('fac-kl-phc-edappally');

    const stale = searchFacilities(FACILITY_PROFILES, { statusFilter: 'stale' });
    expect(stale.map((f) => f.id)).toContain('fac-pune-chc-kothrud');
  });
});

describe('stale notice and source freshness handling', () => {
  it('flags notices older than 48h, missing timestamps, and future timestamps as stale', () => {
    expect(
      evaluateNoticeFreshness('2026-12-30T14:30:00+05:30', {
        referenceTimestamp: DIRECTORY_META.referenceTimestamp,
      }).isStale,
    ).toBe(false);

    const stale = evaluateNoticeFreshness('2026-12-26T10:00:00+05:30', {
      referenceTimestamp: DIRECTORY_META.referenceTimestamp,
    });
    expect(stale.state).toBe('stale');
    expect(stale.isStale).toBe(true);

    expect(evaluateNoticeFreshness('').state).toBe('missing');
    expect(evaluateNoticeFreshness('2027-01-05T10:00:00+05:30').state).toBe('future_invalid');
  });

  it('flags parent sources older than 30 days as stale', () => {
    const srcFresh = evaluateSourceFreshness('2026-12-28', {
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(srcFresh.state).toBe('fresh');

    const srcStale = evaluateSourceFreshness('2026-11-18', {
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(srcStale.state).toBe('stale');
  });
});

describe('referral routing and location-based alternatives', () => {
  it('ranks non-stale verified alternatives by distance and excludes stale/suspended sites', () => {
    const routing = findReferralAlternatives(FACILITY_PROFILES, {
      originFacilityId: 'fac-pune-dh-aundh',
      serviceId: 'medicine_counter',
      referenceTimestamp: DIRECTORY_META.referenceTimestamp,
    });

    expect(routing.alternatives.map((a) => a.facilityId)).toEqual([
      'fac-pune-uhc-baner',
      'fac-pune-pmbjp-pashan',
    ]);
    expect(routing.alternatives[0].distanceKm).toBeLessThanOrEqual(
      routing.alternatives[1].distanceKm,
    );
    expect(routing.alternatives[0].sourceLabel).toBeTruthy();
    expect(routing.alternatives[0].lastVerifiedAt).toBeTruthy();
    expect(routing.excludedStale.map((e) => e.facilityId)).toContain('fac-pune-chc-kothrud');
    expect(routing.infoCompleteness).toBe('partial');
    expect(routing.clinicalDisclaimer).toMatch(/no diagnosis/i);
  });

  it('reports incomplete coverage when no non-stale verified alternative exists', () => {
    const routing = findReferralAlternatives(FACILITY_PROFILES, {
      originFacilityId: 'fac-kl-dh-ernakulam',
      serviceId: 'emergency_desk',
      referenceTimestamp: DIRECTORY_META.referenceTimestamp,
    });
    expect(routing.alternatives).toHaveLength(1);
    expect(routing.alternatives[0].status).toBe('reduced');
    expect(routing.alternatives[0].uncertaintyNote).toBeTruthy();
    expect(routing.infoCompleteness).toBe('partial');

    const distance = computeDistanceKm(
      { lat: 18.559, lng: 73.8077 },
      { lat: 18.5596, lng: 73.7868 },
    );
    expect(distance).toBeGreaterThan(1.5);
    expect(distance).toBeLessThan(3.5);
  });

  it('builds printable checklist containing source timestamps and no patient record prompts', () => {
    const text = buildPrintableChecklist(
      FACILITY_PROFILES[0],
      findReferralAlternatives(FACILITY_PROFILES, {
        originFacilityId: 'fac-pune-dh-aundh',
        serviceId: 'medicine_counter',
      }).alternatives,
    );
    expect(text).toContain('Aundh District Public Hospital');
    expect(text).toContain('Last verified:');
    expect(text).toContain('No diagnosis or treatment advice');
    expect(text).toContain('112');
  });
});

describe('access control for publishing verified status and audit logs', () => {
  it('denies unauthenticated users, citizens, and wrong-jurisdiction admins', () => {
    const baseState = createEmptyContinuityState();
    const payload = {
      facilityId: 'fac-pune-dh-aundh',
      departmentId: 'opd',
      status: 'operational',
      hours: '08:30–13:30 IST',
      sourceUrl: 'https://arogya.maharashtra.gov.in/',
      verifiedAt: '2026-12-30T16:00:00+05:30',
      note: 'OPD restored after electrical check.',
    };

    expect(
      publishVerifiedServiceUpdate(baseState, payload, {
        actor: null,
        facilities: FACILITY_PROFILES,
      }).code,
    ).toBe('unauthenticated');

    expect(
      publishVerifiedServiceUpdate(baseState, payload, {
        actor: CITIZEN_ACTOR,
        facilities: FACILITY_PROFILES,
      }).code,
    ).toBe('forbidden');

    expect(
      publishVerifiedServiceUpdate(baseState, payload, {
        actor: OTHER_DISTRICT_ADMIN,
        facilities: FACILITY_PROFILES,
      }).code,
    ).toBe('forbidden');

    expect(readAuditEvents(baseState, { actor: CITIZEN_ACTOR }).ok).toBe(false);
    expect(checkContinuityPublisherPermission({ actor: CITIZEN_ACTOR })).toBe('forbidden');
  });

  it('allows authorised reviewer to publish fresh verified updates and approve drafts', () => {
    const baseState = createEmptyContinuityState();
    setCurrentActor(ADMIN_ACTOR);

    const draftRes = createPendingUpdateDraft(
      baseState,
      {
        facilityId: 'fac-pune-dh-aundh',
        departmentId: 'opd',
        status: 'operational',
        hours: '08:30–13:30 IST',
        sourceUrl: 'https://arogya.maharashtra.gov.in/',
        note: 'Electrical safety clearance received.',
      },
      { facilities: FACILITY_PROFILES, now: '2026-12-30T15:30:00+05:30' },
    );
    expect(draftRes.ok).toBe(true);
    expect(draftRes.draft.reviewState).toBe('pending_review');

    // Draft must not alter live merged facility before approval
    const beforeApproval = mergePublishedUpdates(FACILITY_PROFILES, draftRes.state.publications);
    expect(beforeApproval.find((f) => f.id === 'fac-pune-dh-aundh').departments.opd.status).toBe(
      'suspended',
    );

    const approveRes = approvePendingDraft(draftRes.state, draftRes.draft.id, {
      facilities: FACILITY_PROFILES,
      referenceTimestamp: DIRECTORY_META.referenceTimestamp,
      now: '2026-12-30T16:15:00+05:30',
    });
    expect(approveRes.ok).toBe(true);

    const afterApproval = mergePublishedUpdates(FACILITY_PROFILES, approveRes.state.publications);
    expect(afterApproval.find((f) => f.id === 'fac-pune-dh-aundh').departments.opd.status).toBe(
      'operational',
    );

    const audit = readAuditEvents(approveRes.state);
    expect(audit.ok).toBe(true);
    expect(audit.events).toHaveLength(1);
    expect(audit.events[0].action).toBe('publish_verified_status');
  });

  it('rejects stale timestamps and non-official source URLs even for authorised admins', () => {
    const baseState = createEmptyContinuityState();
    const staleRes = publishVerifiedServiceUpdate(
      baseState,
      {
        facilityId: 'fac-pune-dh-aundh',
        departmentId: 'opd',
        status: 'operational',
        sourceUrl: 'https://arogya.maharashtra.gov.in/',
        verifiedAt: '2026-12-20T10:00:00+05:30',
      },
      { actor: ADMIN_ACTOR, facilities: FACILITY_PROFILES },
    );
    expect(staleRes.ok).toBe(false);
    expect(staleRes.code).toBe('stale_timestamp');

    const badSourceRes = publishVerifiedServiceUpdate(
      baseState,
      {
        facilityId: 'fac-pune-dh-aundh',
        departmentId: 'opd',
        status: 'operational',
        sourceUrl: 'https://random-blog.example.com/update',
        verifiedAt: '2026-12-30T16:00:00+05:30',
      },
      { actor: ADMIN_ACTOR, facilities: FACILITY_PROFILES },
    );
    expect(badSourceRes.ok).toBe(false);
    expect(badSourceRes.code).toBe('invalid_source');
  });
});

describe('privacy redaction, safe links, and gap/referral tracking', () => {
  it('redacts personal identifiers, medical-record phrases, and unsafe URLs', () => {
    const sample =
      'Call 9876543210 or email patient@example.com ABHA-1234-5678 UHID:998877 OTP 443322 diagnosed with diabetes REF:1234';
    const check = detectSensitiveHealthContent(sample);
    expect(check.changed).toBe(true);
    expect(check.hasClinicalPhrase).toBe(true);
    expect(check.redacted).not.toContain('9876543210');
    expect(check.redacted).not.toContain('patient@example.com');
    expect(check.redacted).not.toContain('ABHA-1234-5678');
    expect(check.redacted).not.toContain('UHID:998877');
    expect(check.redacted).not.toContain('443322');
    expect(check.redacted).not.toContain('diagnosed with');

    expect(redactUserText('OPD closed for wiring')).toBe('OPD closed for wiring');
    expect(safeOfficialUrl('https://mohfw.gov.in/notice?token=secret#top')).toBe(
      'https://mohfw.gov.in/notice',
    );
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeEmergencyTelHref('108')).toBe('tel:108');
  });

  it('tracks referrals and gaps without patient data and gates gap resolution', () => {
    const baseState = createEmptyContinuityState();
    const refRes = recordReferralLog(
      baseState,
      {
        originFacilityId: 'fac-pune-dh-aundh',
        targetFacilityId: 'fac-pune-uhc-baner',
        serviceId: 'medicine_counter',
        locality: 'Aundh',
        note: 'Resident contact 9876543210 diverted to Baner counter.',
      },
      { now: '2026-12-30T16:10:00+05:30' },
    );
    expect(refRes.ok).toBe(true);
    expect(refRes.entry.note).not.toContain('9876543210');

    const gapRes = recordInformationGap(
      refRes.state,
      {
        facilityId: 'fac-pune-uhc-baner',
        serviceId: 'emergency_desk',
        locality: 'Baner',
        reason: 'Emergency desk hours missing from noticeboard.',
      },
      { now: '2026-12-30T16:12:00+05:30' },
    );
    expect(gapRes.ok).toBe(true);

    expect(
      resolveInformationGap(gapRes.state, gapRes.gap.id, {
        actor: CITIZEN_ACTOR,
        facilities: FACILITY_PROFILES,
      }).code,
    ).toBe('forbidden');

    const resolved = resolveInformationGap(gapRes.state, gapRes.gap.id, {
      actor: ADMIN_ACTOR,
      facilities: FACILITY_PROFILES,
      now: '2026-12-30T16:20:00+05:30',
    });
    expect(resolved.ok).toBe(true);
    expect(resolved.state.gaps.find((g) => g.id === gapRes.gap.id).status).toBe('resolved');
  });
});
