import { describe, it, expect } from 'vitest';
import {
  NON_GUARANTEE_DISCLAIMER,
  PWD_DISASTER_RULES,
  PWD_DISASTER_STATUSES,
  PWD_OFFICIAL_CONTACTS,
  PWD_STATE_PROVISIONS,
  buildSafeAnalyticsEvent,
  buildSafeShareUrl,
  evaluatePwdAssistanceGuide,
  filterOfficialContacts,
  filterPwdDisasterRules,
  filterStateProvisions,
  formatAlertSummaryText,
  getEffectiveRuleState,
  getLocalizedRuleContent,
  hasSensitiveOrMedicalData,
  isSourceStale,
  parseSafeFilterParams,
  validateRuleProvenance,
} from './pwdDisasterSupportService';

describe('pwdDisasterSupportService (#3744)', () => {
  it('validates provenance for every rule, state provision, and official contact', () => {
    for (const rule of PWD_DISASTER_RULES) {
      const check = validateRuleProvenance(rule);
      expect(check.valid, `${rule.id}: ${check.errors.join('; ')}`).toBe(true);
    }
    for (const prov of PWD_STATE_PROVISIONS) {
      const check = validateRuleProvenance(prov);
      expect(check.valid, `${prov.id}: ${check.errors.join('; ')}`).toBe(true);
    }
    for (const contact of PWD_OFFICIAL_CONTACTS) {
      const check = validateRuleProvenance(contact);
      expect(check.valid, `${contact.id}: ${check.errors.join('; ')}`).toBe(true);
    }
    expect(PWD_STATE_PROVISIONS.length).toBe(36);
  });

  it('transparently labels active, expired, paused, unavailable, unverified, and stale sources', () => {
    expect(PWD_DISASTER_STATUSES).toEqual([
      'active',
      'expired',
      'paused',
      'unavailable',
      'unverified',
    ]);

    expect(isSourceStale('2026-12-19', '2026-12-19')).toBe(false);
    expect(isSourceStale('2025-01-01', '2026-12-19')).toBe(true);

    const stale = getEffectiveRuleState(
      { status: 'active', lastVerifiedAt: '2025-01-01' },
      '2026-12-19'
    );
    expect(stale.isStale).toBe(true);
    expect(stale.effectiveLabel).toBe('needs_reverification');
    expect(stale.canShowVerifiedDetails).toBe(false);
    expect(stale.transparencyNotice).toContain('180 days');

    const expired = getEffectiveRuleState(
      { status: 'active', expiresAt: '2026-03-31', lastVerifiedAt: '2026-12-19' },
      '2026-12-19'
    );
    expect(expired.status).toBe('expired');
    expect(expired.canShowVerifiedDetails).toBe(false);

    const paused = getEffectiveRuleState(
      { status: 'paused', lastVerifiedAt: '2026-12-19' },
      '2026-12-19'
    );
    expect(paused.status).toBe('paused');
    expect(paused.transparencyNotice).toContain('Paused');

    const unavailable = getEffectiveRuleState(
      { status: 'unavailable', lastVerifiedAt: '2026-12-19' },
      '2026-12-19'
    );
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.transparencyNotice).toContain('Unavailable');

    const unverified = getEffectiveRuleState(
      { status: 'unverified', lastVerifiedAt: '2026-12-19' },
      '2026-12-19'
    );
    expect(unverified.status).toBe('unverified');
    expect(unverified.transparencyNotice).toContain('Unverified');
  });

  it('evaluates eligibility/assistance guidance integrating lost-doc and ADIP period checks', () => {
    const empty = evaluatePwdAssistanceGuide({ state: '' });
    expect(empty.status).toBe('incomplete');
    expect(empty.validationError).toBeTruthy();

    const unverifiedKerala = evaluatePwdAssistanceGuide({
      state: 'Kerala',
      supportNeed: 'mobility_wheelchair',
      disasterPhase: 'post_disaster',
      lostDocuments: 'yes',
      lostDocType: 'DOC_VOTER_ID',
      deviceDamaged: 'yes',
      referenceDate: '2026-12-19',
    });
    expect(unverifiedKerala.status).toBe('guidance_ready');
    expect(unverifiedKerala.stateStatus).toBe('unverified');
    expect(unverifiedKerala.disclaimer).toBe(NON_GUARANTEE_DISCLAIMER);
    expect(unverifiedKerala.integratedLostDocGuidance?.udidRecovery).toContain('swavlambancard.gov.in');
    expect(unverifiedKerala.integratedLostDocGuidance?.documentCheck?.requiresPoliceReport).toBe(false);
    expect(unverifiedKerala.integratedAdipStatus?.schemePeriod?.state).toBe('ended');
    expect(unverifiedKerala.integratedAdipStatus?.motorisedRule?.subsidyRs).toBe(50000);
    expect(unverifiedKerala.warnings.some((w) => w.includes('UNVERIFIED'))).toBe(true);
    expect(unverifiedKerala.warnings.some((w) => w.includes('2026-03-31'))).toBe(true);

    const puducherryExpired = evaluatePwdAssistanceGuide({
      state: 'Puducherry',
      supportNeed: 'general_caregiver',
      disasterPhase: 'preparedness',
      referenceDate: '2026-12-19',
    });
    expect(puducherryExpired.stateStatus).toBe('expired');
    expect(puducherryExpired.warnings.some((w) => w.includes('EXPIRED'))).toBe(true);
  });

  it('filters rules, state provisions, and official contacts by jurisdiction and status', () => {
    const delhiRules = filterPwdDisasterRules({
      state: 'Delhi',
      referenceDate: '2026-12-19',
    });
    expect(delhiRules.validationError).toBe('');
    expect(delhiRules.items.some((r) => r.id === 'delhi-ddma-accessible-evacuation')).toBe(true);
    expect(delhiRules.items.some((r) => r.id === 'tn-scd-assistive-device-route')).toBe(false);

    const expiredRules = filterPwdDisasterRules({
      status: 'expired',
      referenceDate: '2026-12-19',
    });
    expect(expiredRules.items.some((r) => r.id === 'adip-revised-scheme-2024-period-expired')).toBe(true);

    const tnProvisions = filterStateProvisions({
      state: 'Tamil Nadu',
      referenceDate: '2026-12-19',
    });
    expect(tnProvisions.items).toHaveLength(1);
    expect(tnProvisions.items[0].status).toBe('active');

    const tnContacts = filterOfficialContacts({
      state: 'Tamil Nadu',
      referenceDate: '2026-12-19',
    });
    expect(tnContacts.items.some((c) => c.id === 'contact-tn-scd')).toBe(true);
    expect(tnContacts.items.some((c) => c.id === 'contact-erss-112')).toBe(true);
  });

  it('blocks PII, home addresses, GPS coordinates, and medical details in search, share links, and analytics', () => {
    expect(hasSensitiveOrMedicalData('9876543210')).toBe(true);
    expect(hasSensitiveOrMedicalData('House No 42, Pin Code 226001')).toBe(true);
    expect(hasSensitiveOrMedicalData('42 Main Street')).toBe(true);
    expect(hasSensitiveOrMedicalData('28.6139, 77.2090')).toBe(true);
    expect(hasSensitiveOrMedicalData('Diagnosis: epilepsy, insulin dosage')).toBe(true);
    expect(hasSensitiveOrMedicalData('wheelchair ramp ADIP')).toBe(false);
    expect(hasSensitiveOrMedicalData('street access')).toBe(false);
    expect(hasSensitiveOrMedicalData('bus lane')).toBe(false);

    const blockedSearch = filterPwdDisasterRules({ query: 'House No 12 Sector 4 226001' });
    expect(blockedSearch.items).toEqual([]);
    expect(blockedSearch.validationError).toContain('blocked for privacy');

    const blockedContacts = filterOfficialContacts({ query: 'House No 12 Sector 4 226001' });
    expect(blockedContacts.items).toEqual([]);
    expect(blockedContacts.validationError).toContain('blocked for privacy');

    const share = buildSafeShareUrl('/pwd-disaster-support', {
      category: 'assistive_device_replacement',
      state: 'Tamil Nadu',
      q: 'diagnosis insulin 9876543210',
      privateNote: 'keep near door',
      completedChecklist: { prep_waterproof_docs: true },
      alertPreferences: { channels: ['visual_high_contrast'] },
    });
    expect(share.path).toBe('/pwd-disaster-support?category=assistive_device_replacement&state=Tamil+Nadu');
    expect(share.omitted).toEqual(
      expect.arrayContaining(['q', 'privateNote', 'completedChecklist', 'alertPreferences'])
    );

    const invalidShare = buildSafeShareUrl('/pwd-disaster-support', {
      category: 'bad_cat',
      state: 'House No 12 226001',
      status: 'invented',
      need: 'medical_diagnosis',
    });
    expect(invalidShare.path).toBe('/pwd-disaster-support');
    expect(invalidShare.omitted).toEqual(
      expect.arrayContaining(['category', 'state', 'status', 'need'])
    );

    const parsedParams = parseSafeFilterParams(
      new URLSearchParams('category=invalid&state=Delhi&status=expired&need=unknown&q=9876543210')
    );
    expect(parsedParams).toEqual({
      category: 'all',
      state: 'Delhi',
      status: 'expired',
      need: 'all',
      q: '',
      queryBlockedForPrivacy: true,
    });

    const analytics = buildSafeAnalyticsEvent('pwd_filter', {
      category: 'evacuation_support',
      state: 'Delhi',
      privateNote: 'secret note',
      homeAddress: '123 lane',
    });
    expect(analytics).toEqual({
      event: 'pwd_filter',
      category: 'evacuation_support',
      state: 'Delhi',
    });

    const smsSummary = formatAlertSummaryText({
      selectedChannels: ['visual_high_contrast', 'captioned_plain_text'],
      state: 'Delhi',
      supportNeed: 'mobility_wheelchair',
    });
    expect(smsSummary).toContain('112 (Rescue)');
    expect(smsSummary).toContain('Keep home address, Aadhaar, UDID number, and medical records out');
  });

  it('provides localized content with clean English fallback', () => {
    const rule = PWD_DISASTER_RULES[0];
    const hi = getLocalizedRuleContent(rule, 'hi', true);
    expect(hi.isFallback).toBe(false);
    expect(hi.title).not.toBe(rule.title);

    const mr = getLocalizedRuleContent(rule, 'mr', true);
    expect(mr.isFallback).toBe(true);
    expect(mr.title).toBe(rule.title);
    expect(mr.fallbackNotice).toContain('English');
  });
});
