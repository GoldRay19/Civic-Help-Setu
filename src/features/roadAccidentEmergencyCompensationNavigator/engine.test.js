import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildChecklistCsv,
  buildCorrectionDraft,
  buildOfflinePrepSheet,
  estimateTimelineDates,
  evaluateAccidentPathways,
  evaluateSourceFreshness,
  filterOfficialSources,
  getJurisdictionProfile,
} from './engine.js';

describe('roadAccidentEmergencyCompensationNavigator engine', () => {
  it('halts administrative routing when emergencySignal is active_emergency', () => {
    const result = evaluateAccidentPathways({ emergencySignal: 'active_emergency' });
    expect(result.valid).toBe(true);
    expect(result.emergencyHalted).toBe(true);
    expect(result.recommended).toHaveLength(0);
    expect(result.warnings.join(' ')).toContain('112');
  });

  it('branches untraced hit-and-run grievous hurt to Hit-and-Run 2022 and not Section 164', () => {
    const result = evaluateAccidentPathways({
      emergencySignal: 'stable_post_care',
      incidentType: 'grievous_hurt',
      vehicleStatus: 'untraced_hit_and_run',
      hospitalType: 'designated_pm_jay',
      admittedWithin24h: 'yes',
    });
    const recIds = result.recommended.map((p) => p.id);
    const naIds = result.notApplicable.map((p) => p.id);
    expect(recIds).toContain('pm-rahat-cashless');
    expect(recIds).toContain('hit-and-run-2022');
    expect(recIds).not.toContain('sec-164-fixed');
    expect(naIds).toContain('sec-164-fixed');
  });

  it('branches identified insured vehicle to Section 166 and Section 164 and excludes Hit-and-Run', () => {
    const result = evaluateAccidentPathways({
      emergencySignal: 'stable_post_care',
      incidentType: 'fatal',
      vehicleStatus: 'identified_insured',
      employmentNexus: 'yes',
    });
    const recIds = result.recommended.map((p) => p.id);
    const naIds = result.notApplicable.map((p) => p.id);
    expect(recIds).toContain('sec-166-mact');
    expect(recIds).toContain('sec-164-fixed');
    expect(recIds).toContain('employment-esic-route');
    expect(naIds).toContain('hit-and-run-2022');
  });

  it('moves PM-RAHAT to secondary caveat when admission is after 24 hours', () => {
    const result = evaluateAccidentPathways({
      incidentType: 'grievous_hurt',
      vehicleStatus: 'identified_insured',
      admittedWithin24h: 'no',
    });
    const secPm = result.secondary.find((p) => p.id === 'pm-rahat-cashless');
    expect(secPm).toBeTruthy();
    expect(secPm.relevanceNote).toContain('AFTER 24 hours');
  });

  it('handles unknown vehicle status by showing both hit-and-run and MACT paths with warning', () => {
    const result = evaluateAccidentPathways({
      incidentType: 'uncertain',
      vehicleStatus: 'unknown',
    });
    const recIds = result.recommended.map((p) => p.id);
    expect(recIds).toContain('hit-and-run-2022');
    expect(recIds).toContain('sec-166-mact');
    expect(result.warnings.some((w) => w.includes('Unknown'))).toBe(true);
  });

  it('handles property damage only without surfacing bodily-injury schemes', () => {
    const result = evaluateAccidentPathways({
      incidentType: 'property_damage_only',
      vehicleStatus: 'identified_insured',
    });
    expect(result.recommended.map((p) => p.id)).toContain('private-insurance-route');
    expect(result.notApplicable.map((p) => p.id)).toContain('pm-rahat-cashless');
    expect(result.notApplicable.map((p) => p.id)).toContain('hit-and-run-2022');
  });

  it('surfaces jurisdiction differences, stale UP state warning, and Pan-India fallback', () => {
    const up = evaluateAccidentPathways({ jurisdiction: 'UP' });
    expect(up.jurisdiction.statePortalStatus).toBe('stale');
    expect(up.warnings.some((w) => w.includes('STALE'))).toBe(true);

    const ka = getJurisdictionProfile('KA');
    expect(ka.slsaLabel).toContain('KSLSA');
    expect(ka.usedFallback).toBe(false);

    const fallback = getJurisdictionProfile('XX-INVALID');
    expect(fallback.code).toBe('ALL');
    expect(fallback.usedFallback).toBe(true);
  });

  it('rejects impossible and future dates in timeline estimator and routing validation', () => {
    expect(estimateTimelineDates('2026-02-30', '2026-12-29').valid).toBe(false);
    expect(estimateTimelineDates('2027-01-10', '2026-12-29').valid).toBe(false);

    const badRoute = evaluateAccidentPathways({ accidentDate: '2027-05-01' }, '2026-12-29');
    expect(badRoute.valid).toBe(false);
    expect(badRoute.validation.fieldErrors.accidentDate).toBeTruthy();

    const validEst = estimateTimelineDates('2026-05-01', '2026-12-29');
    expect(validEst.valid).toBe(true);
    expect(validEst.pmRahatAdmissionBy).toBe('2026-05-02');
    expect(validEst.pmRahatEndBy).toBe('2026-05-08');
    expect(validEst.sec166SixMonthDate).toBe('2026-11-01');
    expect(validEst.pastSixMonthStatutoryText).toBe(true);
    expect(validEst.disclaimer).toContain('pending Supreme Court');
  });

  it('evaluates verified, stale, conflicting, expired, missing date/url, and unavailable sources transparently', () => {
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-mv-act'), '2026-12-29').status).toBe('verified');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-up-state-portal'), '2026-12-29').status).toBe('stale');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-sc-sec166-limitation'), '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-legacy-state-link'), '2026-12-29').status).toBe('unavailable');
    expect(evaluateSourceFreshness({ url: 'https://example.gov.in', lastVerifiedDate: '', dataStatus: 'verified' }, '2026-12-29').status).toBe('missing_date');
    expect(evaluateSourceFreshness({ url: 'http://insecure.example.com', lastVerifiedDate: '2026-12-29', dataStatus: 'verified' }, '2026-12-29').status).toBe('missing_url');
    expect(evaluateSourceFreshness({ url: 'https://example.gov.in', lastVerifiedDate: '2026-01-01', expiresOn: '2026-06-01', dataStatus: 'verified' }, '2026-12-29').status).toBe('expired');
  });

  it('filters official sources and returns empty array for non-matching queries', () => {
    expect(filterOfficialSources({ status: 'conflicting' }).map((s) => s.id)).toEqual(['src-sc-sec166-limitation']);
    expect(filterOfficialSources({ query: 'zzz-does-not-exist' })).toEqual([]);
  });

  it('generates privacy-safe CSV, offline prep sheet, and redacted local correction drafts', () => {
    const csv = buildChecklistCsv(['doc-mlc'], 'MH');
    expect(csv).toContain('Maharashtra');
    expect(csv).toContain('"Yes"');

    const sheet = buildOfflinePrepSheet({ vehicleStatus: 'untraced_hit_and_run' }, ['doc-mlc']);
    expect(sheet).toContain('[FILL OFFLINE]');
    expect(sheet).toContain('Hit-and-Run');

    const draft = buildCorrectionDraft({
      category: 'outdated_deadline_or_cap',
      jurisdiction: 'Karnataka',
      officialUrl: 'https://egazette.gov.in/',
      summary: 'Updated portal notice; do not store FIR 2026/9876 or phone 9876543210 or MH 12 AB 1234.',
    });
    expect(draft.valid).toBe(true);
    expect(draft.redactedWarning).toBe(true);
    expect(draft.text).not.toContain('9876543210');
    expect(draft.text).not.toContain('MH 12 AB 1234');
    expect(draft.text).toContain('LOCAL ONLY — NOT SENT');
  });
});
