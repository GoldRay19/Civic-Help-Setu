import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  MANAGING_AUTHORITIES,
  OFFICIAL_NOTICES,
  REVIEW_STATES,
  SENSITIVITY_CLASSIFICATIONS,
  WATERBODY_SITES,
  buildWaterbodySafetyBrief,
  createWaterbodySafetyGovernanceEngine,
  detectSensitiveLocationExposure,
  detectSupersededNotices,
  evaluateActivityRestrictions,
  evaluateImmediateDanger,
  evaluateNoticeFreshness,
  hasForbiddenWaterbodyPII,
  migrateWaterbodySafetyState,
  rollbackWaterbodySafetyState,
  sanitizePublicWaterbodyProjection,
  searchAndFilterWaterbodyDirectory,
  validateCommunityObservationSubmission,
  validateNoticeSubmission,
} from './waterbodySafetyService.js';
import { setCurrentActor } from './accessControl.js';
import {
  PII_LEAK_OBSERVATION,
  SENSITIVE_COORDINATE_OBSERVATION,
  STALE_EXPIRED_NOTICE,
  VALID_COMMUNITY_OBSERVATION,
  VALID_OFFICIAL_NOTICE_SUBMISSION,
} from '../data/__fixtures__/waterbodySafetyFixtures.js';

describe('waterbodySafetyService (#4903)', () => {
  beforeEach(() => {
    setCurrentActor(null);
  });

  it('maps waterbodies to multiple authorities, activity types, and jurisdictions', () => {
    const res = searchAndFilterWaterbodyDirectory({ referenceDate: DEFAULT_REFERENCE_DATE });
    expect(res.totalSites).toBe(WATERBODY_SITES.length);

    const sukhna = res.filteredSites.find((s) => s.id === 'wb-sukhna-lake-chd');
    expect(sukhna).toBeDefined();
    expect(sukhna.jurisdiction).toBe('Chandigarh');
    expect(sukhna.managingAuthorities.length).toBeGreaterThanOrEqual(3);
    expect(sukhna.activityRestrictions.boating_kayaking).toBeDefined();
    expect(sukhna.activityRestrictions.bathing_swimming.status).toBe('closed');
  });

  it('detects explicit and contextual superseded notices while preserving full notice history', () => {
    const sukhnaNotices = detectSupersededNotices(
      OFFICIAL_NOTICES.filter((n) => n.waterbodyId === 'wb-sukhna-lake-chd'),
      DEFAULT_REFERENCE_DATE
    );
    const oldClosure = sukhnaNotices.find((n) => n.id === 'ntc-sukhna-2026-08-closure');
    const reopening = sukhnaNotices.find((n) => n.id === 'ntc-sukhna-2026-10-reopen');

    expect(oldClosure).toBeDefined();
    expect(oldClosure.superseded).toBe(true);
    expect(oldClosure.supersededBy).toBe('ntc-sukhna-2026-10-reopen');
    expect(oldClosure.lifecycleState).toBe('superseded');
    expect(reopening.superseded).toBe(false);
    // Preserved history: old superseded notice remains in timeline
    expect(sukhnaNotices.some((n) => n.id === 'ntc-sukhna-2026-08-closure')).toBe(true);
  });

  it('prevents a non-dam authority reopening from silently superseding an active immediate_danger notice', () => {
    const tehriSite = WATERBODY_SITES.find((s) => s.id === 'wb-tehri-koti-reservoir');
    const tehriRestrictions = evaluateActivityRestrictions(
      tehriSite,
      OFFICIAL_NOTICES,
      DEFAULT_REFERENCE_DATE,
      MANAGING_AUTHORITIES
    );
    expect(tehriRestrictions.boating_kayaking.status).toBe('immediate_danger');
    expect(tehriRestrictions.boating_kayaking.authorityConflict).toBe(true);
    expect(tehriRestrictions.boating_kayaking.immediateDanger).toBe(true);
  });

  it('flags stale and expired notices and never silently treats them as current or open', () => {
    const expiredFreshness = evaluateNoticeFreshness(STALE_EXPIRED_NOTICE, DEFAULT_REFERENCE_DATE);
    expect(expiredFreshness.stale).toBe(true);
    expect(expiredFreshness.expired).toBe(true);
    expect(expiredFreshness.freshnessStatus).toBe('expired_stale');

    const bhopalSite = WATERBODY_SITES.find((s) => s.id === 'wb-upper-lake-bhopal');
    const bhopalRestrictions = evaluateActivityRestrictions(bhopalSite, OFFICIAL_NOTICES, DEFAULT_REFERENCE_DATE);
    expect(bhopalRestrictions.fishing_recreation.staleFlagged).toBe(true);
    expect(bhopalRestrictions.fishing_recreation.status).toBe('unconfirmed_stale');
    expect(bhopalRestrictions.fishing_recreation.status).not.toBe('open');

    const chilikaSite = WATERBODY_SITES.find((s) => s.id === 'wb-chilika-rambha-od');
    const chilikaRestrictions = evaluateActivityRestrictions(chilikaSite, OFFICIAL_NOTICES, DEFAULT_REFERENCE_DATE);
    expect(chilikaRestrictions.water_sports.staleFlagged).toBe(true);
    expect(chilikaRestrictions.water_sports.status).toBe('unconfirmed_stale');
  });

  it('activates immediate danger emergency guidance and authority contacts when active', () => {
    const tehriSite = sanitizePublicWaterbodyProjection(
      WATERBODY_SITES.find((s) => s.id === 'wb-tehri-koti-reservoir')
    );
    const restrictions = evaluateActivityRestrictions(tehriSite, OFFICIAL_NOTICES, DEFAULT_REFERENCE_DATE);
    const danger = evaluateImmediateDanger(tehriSite, restrictions, OFFICIAL_NOTICES, DEFAULT_REFERENCE_DATE);

    expect(danger.active).toBe(true);
    expect(danger.dangerNotices.length).toBe(1);
    expect(danger.guidance).toContain('IMMEDIATE DANGER');
    expect(danger.emergencyAuthorities.some((c) => c.phone === '112')).toBe(true);
    expect(danger.emergencyAuthorities.some((c) => c.phone === '01376-234793')).toBe(true);
  });

  it('redacts exact coordinates on ecologically sensitive and restricted zones and blocks sensitive coordinate leaks', () => {
    const rawSensitiveSite = {
      ...WATERBODY_SITES.find((s) => s.id === 'wb-chilika-rambha-od'),
      latitude: 19.5123,
      longitude: 85.1098,
      nestingSiteCoords: '19.6890, 85.3112',
    };
    const projected = sanitizePublicWaterbodyProjection(rawSensitiveSite);
    expect(projected.coordinatesRedacted).toBe(true);
    expect(projected.geoPrecision).toBe('zone_only');
    expect(projected.sensitivityClassification).toBe(SENSITIVITY_CLASSIFICATIONS.ECOLOGICALLY_SENSITIVE);
    expect(projected.latitude).toBeUndefined();
    expect(projected.longitude).toBeUndefined();
    expect(projected.nestingSiteCoords).toBeUndefined();

    const coordCheck = detectSensitiveLocationExposure(SENSITIVE_COORDINATE_OBSERVATION);
    expect(coordCheck.exposed).toBe(true);
    const obsValidation = validateCommunityObservationSubmission(SENSITIVE_COORDINATE_OBSERVATION);
    expect(obsValidation.valid).toBe(false);
    expect(obsValidation.code).toBe('sensitive_location_rejected');
  });

  it('rejects PII and raw binary fields in notice and community observation submissions', () => {
    expect(hasForbiddenWaterbodyPII(PII_LEAK_OBSERVATION)).toBe(true);
    const obsRes = validateCommunityObservationSubmission(PII_LEAK_OBSERVATION);
    expect(obsRes.valid).toBe(false);
    expect(obsRes.code).toBe('personal_data_rejected');

    const badUrlNotice = validateNoticeSubmission({
      ...VALID_OFFICIAL_NOTICE_SUBMISSION,
      sourceUrl: 'http://bit.ly/unsafe',
    });
    expect(badUrlNotice.valid).toBe(false);

    const validNotice = validateNoticeSubmission(VALID_OFFICIAL_NOTICE_SUBMISSION);
    expect(validNotice.valid).toBe(true);

    const validObs = validateCommunityObservationSubmission(VALID_COMMUNITY_OBSERVATION);
    expect(validObs.valid).toBe(true);
    expect(validObs.normalized.official).toBe(false);
  });

  it('enforces RBAC on governance review queue and audit log and supports migration/rollback', () => {
    const engine = createWaterbodySafetyGovernanceEngine({ enforceClientPermission: true });
    const subNotice = engine.submitNoticeLead(VALID_OFFICIAL_NOTICE_SUBMISSION);
    expect(subNotice.ok).toBe(true);
    expect(subNotice.notice.verificationStatus).toBe(REVIEW_STATES.AWAITING_VERIFICATION);

    const dupNotice = engine.submitNoticeLead(VALID_OFFICIAL_NOTICE_SUBMISSION);
    expect(dupNotice.ok).toBe(false);
    expect(dupNotice.code).toBe('duplicate_submission');

    const subObs = engine.submitCommunityObservation(VALID_COMMUNITY_OBSERVATION);
    expect(subObs.ok).toBe(true);
    expect(subObs.observation.official).toBe(false);
    expect(subObs.observation.moderationStatus).toBe(REVIEW_STATES.AWAITING_VERIFICATION);

    setCurrentActor({ id: 'u1', role: 'citizen' });
    expect(() => engine.getReviewQueue({ id: 'u1', role: 'citizen' })).toThrow();

    const adminActor = { id: 'a1', role: 'admin' };
    setCurrentActor(adminActor);
    const modResult = engine.moderateItem(adminActor, {
      targetKind: 'observation',
      targetId: subObs.observation.id,
      decision: REVIEW_STATES.APPROVED,
      reason: 'Confirmed non-PII public gate signage report',
    });
    expect(modResult.ok).toBe(true);
    expect(engine.getAuditLog(adminActor).length).toBe(1);

    const migrated = migrateWaterbodySafetyState({
      selectedSite: 'wb-powai-lake-mum',
      watchlist: ['wb-powai-lake-mum'],
      checkedItems: { 'chk-activity-status': true },
    });
    expect(migrated.schemaVersion).toBe('1.0.0');
    expect(migrated.selectedWaterbodyId).toBe('wb-powai-lake-mum');
    const rolledBack = rollbackWaterbodySafetyState(migrated);
    expect(rolledBack.schemaVersion).toBe('0.9.0');
    expect(rolledBack.selectedSite).toBe('wb-powai-lake-mum');

    const directory = searchAndFilterWaterbodyDirectory({ referenceDate: DEFAULT_REFERENCE_DATE });
    const site = directory.filteredSites.find((s) => s.id === 'wb-tehri-koti-reservoir');
    const brief = buildWaterbodySafetyBrief({ ...site, site, referenceDate: DEFAULT_REFERENCE_DATE });
    expect(brief).toContain('IMMEDIATE DANGER ALERT');
    expect(brief).toContain('NON-OFFICIAL');
  });
});
