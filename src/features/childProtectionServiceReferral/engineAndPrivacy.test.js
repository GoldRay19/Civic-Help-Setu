import { describe, expect, it } from 'vitest';
import {
  CHECKLIST_GROUPS,
  JURISDICTION_PROFILES,
  LOCAL_BODY_SETTINGS,
  SOURCE_CATALOG,
  SOURCE_MAP,
} from './catalog.js';
import {
  buildIssueReportTemplate,
  buildPreparationPacket,
  buildPublicSafePreview,
  computeChecklistProgress,
  daysBetween,
  evaluateSourceFreshness,
  filterChecklistGroups,
  filterSources,
  filterStatuses,
  getEnrichedSources,
  resolveJurisdictionRouting,
  validateWorkflowInputs,
} from './engine.js';
import {
  FORBIDDEN_PUBLIC_KEYS,
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  sanitizePublicRecord,
  validateMaskedReference,
} from './privacy.js';
import { STATUS_EXPLANATIONS } from './catalog.js';

describe('Child Protection Service Referral — catalog & provenance invariants', () => {
  it('ensures every non-null source URL uses HTTPS on an allowlisted official host', () => {
    SOURCE_CATALOG.forEach((source) => {
      if (source.url) {
        expect(safeOfficialHttpsUrl(source.url)).toBeTruthy();
      }
      if (source.replacementUrl) {
        expect(safeOfficialHttpsUrl(source.replacementUrl)).toBeTruthy();
      }
      expect(source.issuingAuthority.length).toBeGreaterThan(3);
      expect(source.applicableGeography.length).toBeGreaterThan(3);
      expect(source.ruleVersion.length).toBeGreaterThan(3);
    });
  });

  it('rejects insecure HTTP, credentialed, malformed, and non-allowlisted URLs', () => {
    expect(safeOfficialHttpsUrl('http://dwcd.kar.nic.in:8080/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@wcd.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://example.com/child-help')).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeOfficialHttpsUrl('not-a-url')).toBeNull();
    expect(safeOfficialHttpsUrl('https://wcd.gov.in/')).toBe('https://wcd.gov.in/');
  });

  it('evaluates age-based freshness degradation accurately', () => {
    const activeSource = SOURCE_MAP['mwcd-portal'];
    expect(evaluateSourceFreshness(activeSource, '2026-12-29').status).toBe('active');
    expect(evaluateSourceFreshness(activeSource, '2027-07-15').status).toBe('stale');
    expect(evaluateSourceFreshness(activeSource, '2027-07-15').degradedByAge).toBe(true);
    expect(evaluateSourceFreshness(activeSource, '2028-02-01').status).toBe('expired');
    expect(evaluateSourceFreshness(SOURCE_MAP['jj-act-2021-rule-conflict'], '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceFreshness(SOURCE_MAP['karnataka-dwcd-https'], '2026-12-29').status).toBe('incomplete');
    expect(evaluateSourceFreshness(SOURCE_MAP['district-cwc-rosters-unavailable'], '2026-12-29').status).toBe('unavailable');
    expect(evaluateSourceFreshness(SOURCE_MAP['wcd-legacy-nic'], '2026-12-29').status).toBe('superseded');
    expect(evaluateSourceFreshness(SOURCE_MAP['tamilnadu-dsd-cpimms'], '2026-12-29').status).toBe('unverified');
    expect(daysBetween('2026-01-01', '2026-01-11')).toBe(10);
    expect(daysBetween('2026-02-30', '2026-03-01')).toBeNull();
  });
});

describe('Child Protection Service Referral — jurisdiction & local-body variations', () => {
  it('resolves central, state/UT, district, and local-body combinations without universalizing rules', () => {
    const mhRural = resolveJurisdictionRouting({
      profileId: 'mh-state',
      localBodySettingId: 'rural-panchayat',
      categoryId: 'care-protection',
    });
    expect(mhRural.profile.stateName).toBe('Maharashtra');
    expect(mhRural.localSetting.localAuthority).toContain('VLCPC');
    expect(mhRural.alerts.some((a) => a.id === 'childline-transition')).toBe(true);

    const adoption = resolveJurisdictionRouting({
      profileId: 'dl-nct',
      localBodySettingId: 'urban-municipal',
      categoryId: 'adoption-dm-oversight',
    });
    expect(adoption.alerts.some((a) => a.id === 'jj-2021-dm-conflict')).toBe(true);
    expect(adoption.category.decisionPrompt).toContain('DM/ADM');

    const karnataka = resolveJurisdictionRouting({
      profileId: 'ka-state',
      localBodySettingId: 'urban-municipal',
      categoryId: 'care-protection',
    });
    expect(karnataka.alerts.some((a) => a.id === 'state-portal-incomplete')).toBe(true);
    expect(karnataka.sources.find((s) => s.id === 'karnataka-dwcd-https')?.freshness.safeUrl).toBeNull();

    const tamilNadu = resolveJurisdictionRouting({
      profileId: 'tn-state',
      localBodySettingId: 'school-institution',
      categoryId: 'institutional-safeguarding',
    });
    expect(tamilNadu.alerts.some((a) => a.id === 'state-portal-unverified')).toBe(true);
    expect(tamilNadu.alerts.some((a) => a.id === 'mandatory-reporting-boundary')).toBe(true);

    const fallback = resolveJurisdictionRouting({
      profileId: 'unknown-state-id',
      localBodySettingId: 'unsure',
      categoryId: 'immediate-safety',
    });
    expect(fallback.profile.id).toBe('other-unverified');
    expect(fallback.alerts.some((a) => a.id === 'state-rules-not-preloaded')).toBe(true);
    expect(fallback.alerts.some((a) => a.id === 'emergency-first')).toBe(true);
  });

  it('covers all pre-loaded jurisdiction profiles and local-body settings', () => {
    expect(JURISDICTION_PROFILES.length).toBeGreaterThanOrEqual(8);
    expect(LOCAL_BODY_SETTINGS.length).toBe(6);
    const enriched = getEnrichedSources('2026-12-29');
    expect(filterSources(enriched, { status: 'conflicting' }).length).toBe(1);
    expect(filterSources(enriched, { query: 'no-such-source-xyz' })).toEqual([]);
    expect(filterStatuses(STATUS_EXPLANATIONS, 'transferred').length).toBe(1);
    expect(filterStatuses(STATUS_EXPLANATIONS, 'zzz-empty')).toEqual([]);
    expect(filterChecklistGroups(CHECKLIST_GROUPS, { query: 'zzz-none' })).toEqual([]);
    expect(computeChecklistProgress(CHECKLIST_GROUPS, { j1: true, d1: true }).completed).toBe(2);
  });
});

describe('Child Protection Service Referral — privacy safeguards & validation', () => {
  it('detects and redacts child-identifying, credential, financial, and contact patterns', () => {
    const sample =
      'Child: Aarav Kumar, School: Public High, Address: 12 MG Road, Master Rohan Sharma, Aadhaar 1234 5678 9012, PAN ABCDE1234F, email test@example.com, upi help@okaxis, phone 9876543210, OTP=445566, Passport A1234567, IFSC SBIN0001234, Acct 12345678901234';
    const detection = detectSensitiveData(sample);
    expect(detection.hasSensitive).toBe(true);
    expect(detection.types).toEqual(
      expect.arrayContaining(['aadhaar', 'pan', 'email', 'upi', 'phone', 'credential', 'passport', 'ifsc', 'labeled_identity', 'honorific_name']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('Aarav Kumar');
    expect(redacted).not.toContain('Public High');
    expect(redacted).not.toContain('12 MG Road');
    expect(redacted).not.toContain('Rohan Sharma');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('help@okaxis');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('445566');
    expect(redacted).not.toContain('A1234567');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('12345678901234');
  });

  it('validates optional masked reference labels strictly', () => {
    expect(validateMaskedReference('').valid).toBe(true);
    expect(validateMaskedReference('REF-MH-2026-XX04').valid).toBe(true);
    expect(validateMaskedReference('ab').valid).toBe(false);
    expect(validateMaskedReference('9876543210').valid).toBe(false);
    expect(validateMaskedReference('child@mail.com').valid).toBe(false);
    expect(validateMaskedReference('CASE-123456789').valid).toBe(false);
    expect(validateMaskedReference('Master Rohan').valid).toBe(false);
  });

  it('strips all forbidden keys from public-safe previews', () => {
    const raw = {
      jurisdictionTier: 'Maharashtra',
      childName: 'Hidden',
      schoolName: 'Hidden School',
      homeAddress: 'Hidden Street',
      maskedReference: 'REF-MH-2026-XX04',
      summaryNotes: 'Private note phone 9876543210',
      nested: {
        aadhaar: '1234 5678 9012',
        safeNote: 'Contact: helper@example.com',
      },
    };
    const sanitized = sanitizePublicRecord(raw);
    FORBIDDEN_PUBLIC_KEYS.forEach((key) => {
      expect(Object.prototype.hasOwnProperty.call(sanitized, key)).toBe(false);
    });
    expect(sanitized.nested.aadhaar).toBeUndefined();
    expect(sanitized.nested.safeNote).not.toContain('helper@example.com');

    const preview = buildPublicSafePreview(
      {
        profileId: 'mh-state',
        localBodySettingId: 'urban-municipal',
        categoryId: 'care-protection',
        stageId: 'safe-intake',
        maskedReference: 'REF-MH-2026-XX04',
        localDistrictNote: 'Pune',
        nonIdentifyingSummary: 'child: Secret Name',
        childName: 'Secret Name',
        schoolName: 'Secret School',
        homeAddress: 'Secret Lane',
      },
      null,
      { j1: true },
    );
    expect(preview.jurisdictionTier).toBe('Maharashtra');
    expect(preview.checklistProgress).toBe('1/16');
    expect(preview.childName).toBeUndefined();
    expect(preview.schoolName).toBeUndefined();
    expect(preview.homeAddress).toBeUndefined();
    expect(preview.maskedReference).toBeUndefined();
    expect(preview.localDistrictNote).toBeUndefined();
    expect(preview.nonIdentifyingSummary).toBeUndefined();
  });

  it('validates required inputs, dates, privacy warnings, packet redaction, and report templates', () => {
    const invalid = validateWorkflowInputs(
      {
        profileId: '',
        localBodySettingId: '',
        categoryId: '',
        stageId: '',
        maskedReference: '9876543210',
        lastContactDate: '2027-01-15',
        nonIdentifyingSummary: 'phone 9876543210',
      },
      '2026-12-29',
    );
    expect(invalid.isValid).toBe(false);
    expect(Object.keys(invalid.fieldErrors)).toEqual(
      expect.arrayContaining(['profileId', 'localBodySettingId', 'categoryId', 'stageId', 'maskedReference', 'lastContactDate']),
    );
    expect(invalid.privacyWarnings.length).toBe(1);

    const packet = buildPreparationPacket(
      {
        profileId: 'mh-state',
        localBodySettingId: 'railway-transit',
        categoryId: 'labour-trafficking',
        stageId: 'acknowledgement',
        maskedReference: 'REF-MH-2026-XX09',
        lastContactDate: '2026-12-20',
        localDistrictNote: 'Address: 14 Station Road, Thane',
        nonIdentifyingSummary: 'Minor: Hidden Name, Aadhaar 1234 5678 9012',
      },
      { j1: true },
      null,
      '2026-12-29',
    );
    expect(packet).toContain('REF-MH-2026-XX09');
    expect(packet).toContain('JJ Act Section 74');
    expect(packet).not.toContain('14 Station Road');
    expect(packet).not.toContain('Hidden Name');
    expect(packet).not.toContain('1234 5678 9012');

    const report = buildIssueReportTemplate({
      sourceId: 'karnataka-dwcd-https',
      issueType: 'incomplete',
      details: 'Email me at admin@example.com about broken link',
      replacementUrl: 'http://insecure.example.com/',
      referenceDate: '2026-12-29',
    });
    expect(report).not.toContain('admin@example.com');
    expect(report).toContain('[Withheld — provide an official HTTPS .gov.in/.nic.in URL only]');
  });
});
