import { describe, it, expect, beforeEach } from 'vitest';
import {
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildChecklistCsv,
  buildChecklistForRoute,
  buildDraftExportJson,
  buildPlainTextSummary,
  evaluateSourceFreshness,
  filterSources,
  parseAndValidateDraftJson,
  parseIsoDate,
  resolveJurisdictionRouting,
  validateDecisionInput,
} from './engine.js';
import {
  MAX_IMPORT_BYTES,
  buildPublicSourceCorrectionPayload,
  detectSensitivePatterns,
  escapeCsvCell,
  isOfficialGovUrl,
  redactGroundwaterNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearOptInDraft,
  readOptInDraft,
  writeOptInDraft,
} from './storage.js';

describe('privacy safeguards (#6876)', () => {
  it('redacts personal identifiers, property IDs, rig plates, NOC refs, coords, and secrets', () => {
    const sample =
      'Call 9876543210 or mail user@example.com; Aadhaar 1234 5678 9012, PAN ABCDE1234F, ' +
      'OTP: 482910, Plot 45/B, Survey 128, NOC/2026/0091, Rig KA 01 AB 1234, ' +
      'IFSC SBIN0001234, name@oksbi, acct no 123456789012, coords 12.9716, 77.5946, ' +
      'token eyJhbGciOiJIUzI1NiJ9.payload.sig, meter 9988776655.';
    const redacted = redactGroundwaterNote(sample, { max: 800 });

    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('user@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('Plot 45/B');
    expect(redacted).not.toContain('Survey 128');
    expect(redacted).not.toContain('NOC/2026/0091');
    expect(redacted).not.toContain('KA 01 AB 1234');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('name@oksbi');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('12.9716');
    expect(redacted).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(redacted).not.toContain('9988776655');

    const findings = detectSensitivePatterns(sample);
    expect(findings.length).toBeGreaterThanOrEqual(5);
  });

  it('enforces strict HTTPS official .gov.in / .nic.in validation and strips query params', () => {
    expect(safeHttpsUrl('http://cgwb.gov.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('https://user:pass@cgwb.gov.in/')).toBe('');
    expect(isOfficialGovUrl('https://cgwa-bhuneer.mowr.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('https://chennai.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('https://example.com/gov.in')).toBe(false);
    expect(safeShareableHttpsUrl('https://cgwb.gov.in/notice?token=abc#sec')).toBe(
      'https://cgwb.gov.in/notice',
    );
  });

  it('neutralizes CSV formula injection cells', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(escapeCsvCell('@alert')).toBe('"\'@alert"');
    expect(escapeCsvCell('plain "quoted"')).toBe('"plain ""quoted"""');
  });

  it('strictly allow-lists public correction payload so private fields cannot leak', () => {
    const res = buildPublicSourceCorrectionPayload(
      {
        recordId: 'src-ka-kgwa',
        issueType: 'outdated_rule_or_date',
        summary: 'Portal notice updated; contact 9876543210 or 12.9716, 77.5946 for details.',
        sourceUrlChecked: 'https://antharjala.karnataka.gov.in/?session=secret123',
        privateNote: 'SECRET_OWNER_NOTE_DO_NOT_LEAK',
        caseLabel: 'PRIVATE_CASE_LABEL',
        ownerName: 'Private Person',
      },
      OFFICIAL_SOURCES,
      '2026-12-29',
    );

    expect(res.ok).toBe(true);
    expect(res.sensitiveFindings.length).toBeGreaterThan(0);
    const serialized = JSON.stringify(res.payload);
    expect(serialized).not.toContain('SECRET_OWNER_NOTE_DO_NOT_LEAK');
    expect(serialized).not.toContain('PRIVATE_CASE_LABEL');
    expect(serialized).not.toContain('Private Person');
    expect(serialized).not.toContain('9876543210');
    expect(serialized).not.toContain('12.9716');
    expect(serialized).not.toContain('session=secret123');
    expect(res.payload.visibility).toBe('public_sanitized_report');
    expect(res.payload.sourceUrlChecked).toBe('https://antharjala.karnataka.gov.in/');
  });

  it('rejects invalid public correction report submissions', () => {
    const bad = buildPublicSourceCorrectionPayload(
      {
        recordId: 'nonexistent',
        issueType: 'invalid_type',
        summary: 'short',
        sourceUrlChecked: 'http://insecure.gov.in/',
      },
      OFFICIAL_SOURCES,
    );
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);
  });
});

describe('source freshness & catalog integrity (#6876)', () => {
  it('validates real calendar dates strictly', () => {
    expect(parseIsoDate('2026-12-29')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('not-a-date')).toBeNull();
  });

  it('classifies current, aging, stale, expired, conflicting, unavailable, and incomplete sources', () => {
    const base = {
      issuingAuthority: 'Test Authority',
      ruleVersion: 'v1',
      url: 'https://cgwb.gov.in/',
      dataStatus: 'active',
    };
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-12-20' }, '2026-12-29').status).toBe('current');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-09-15' }, '2026-12-29').status).toBe('aging');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-04-12' }, '2026-12-29').status).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-12-01', validTo: '2026-12-10' }, '2026-12-29').status).toBe('expired');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-cgwa-so-3289')).status).toBe('conflicting');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-rj-legacy-unavailable')).status).toBe('unavailable');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-incomplete-local-byelaw')).status).toBe('incomplete');
  });

  it('keeps all live official_reference URLs strictly HTTPS .gov.in or .nic.in', () => {
    OFFICIAL_SOURCES.filter((s) => s.dataKind === 'official_reference').forEach((src) => {
      expect(isOfficialGovUrl(src.url)).toBe(true);
    });
  });

  it('filters sources accurately and returns empty array for unmatched queries', () => {
    expect(filterSources(OFFICIAL_SOURCES, { tier: 'local_body' }).some((s) => s.id === 'src-tn-cmwssb')).toBe(true);
    expect(filterSources(OFFICIAL_SOURCES, { freshness: 'stale' }).some((s) => s.id === 'src-gj-nwrws')).toBe(true);
    expect(filterSources(OFFICIAL_SOURCES, { query: 'zzz-no-match-999' })).toEqual([]);
  });
});

describe('jurisdiction-aware routing & edge cases (#6876)', () => {
  it('represents all 4 governance tiers for every jurisdiction profile', () => {
    JURISDICTION_PROFILES.forEach((profile) => {
      expect(profile.authorityStack.central).toBeTruthy();
      expect(profile.authorityStack.state).toBeTruthy();
      expect(profile.authorityStack.district).toBeTruthy();
      expect(profile.authorityStack.local_body).toBeTruthy();
    });
  });

  it('applies district/local-body override for Chennai without generalizing to rest of Tamil Nadu', () => {
    const chennai = resolveJurisdictionRouting({
      stateId: 'tamil_nadu',
      districtId: 'chennai',
      userCategory: 'domestic_household',
      activityType: 'new_borewell',
      zoneStatus: 'safe',
      dailyVolumeKld: '',
    });
    const otherTn = resolveJurisdictionRouting({
      stateId: 'tamil_nadu',
      districtId: 'other_tn',
      userCategory: 'domestic_household',
      activityType: 'new_borewell',
      zoneStatus: 'safe',
      dailyVolumeKld: '',
    });
    expect(chennai.applicableSources.some((s) => s.id === 'src-tn-cmwssb')).toBe(true);
    expect(otherTn.applicableSources.some((s) => s.id === 'src-tn-cmwssb')).toBe(false);
  });

  it('surfaces conflict notices for Maharashtra / Pune CGWA overlap', () => {
    const res = resolveJurisdictionRouting({
      stateId: 'maharashtra',
      districtId: 'pune',
      userCategory: 'industrial_mining_infra',
      activityType: 'new_borewell',
      zoneStatus: 'semi_critical',
      dailyVolumeKld: '4',
    });
    expect(res.ok).toBe(true);
    expect(res.conflicts.length).toBeGreaterThanOrEqual(2);
    expect(res.volumeNote).toContain('5 KLD');
  });

  it('flags Gujarat stale source and Rajasthan unavailable legacy source cleanly', () => {
    const gj = resolveJurisdictionRouting({
      stateId: 'gujarat',
      districtId: 'ahmedabad',
      userCategory: 'commercial_msme',
      activityType: 'new_borewell',
      zoneStatus: 'critical',
      dailyVolumeKld: '20',
    });
    expect(gj.warnings.some((w) => w.includes('Gujarat'))).toBe(true);

    const rj = resolveJurisdictionRouting({
      stateId: 'rajasthan',
      districtId: 'jaipur',
      userCategory: 'domestic_household',
      activityType: 'existing_registration',
      zoneStatus: 'over_exploited',
      dailyVolumeKld: '',
    });
    expect(rj.warnings.some((w) => w.includes('NWIC'))).toBe(true);
  });

  it('refuses to generalize rules for unlisted states/districts', () => {
    const res = resolveJurisdictionRouting({
      stateId: 'other_unlisted',
      districtId: 'unlisted_district',
      userCategory: 'domestic_household',
      activityType: 'new_borewell',
      zoneStatus: 'safe',
      dailyVolumeKld: '',
    });
    expect(res.outcomeCode).toBe('incomplete_verify_locally');
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('triggers emergency 112 notice and closure pathway for abandoned borewells', () => {
    const res = resolveJurisdictionRouting({
      stateId: 'uttar_pradesh',
      districtId: 'lucknow',
      userCategory: 'domestic_household',
      activityType: 'abandoned_borewell_closure',
      zoneStatus: 'critical',
      dailyVolumeKld: '',
    });
    expect(res.outcomeCode).toBe('mandatory_safety_closure');
    expect(res.emergencyNotice?.number).toBe('112');
    const checklist = buildChecklistForRoute({
      activityType: 'abandoned_borewell_closure',
      userCategory: 'domestic_household',
    });
    expect(checklist.some((i) => i.id === 'doc-closure-certificate')).toBe(true);
  });

  it('validates invalid volume, unknown state, and mismatched district', () => {
    expect(
      validateDecisionInput({
        stateId: 'invalid',
        districtId: 'x',
        userCategory: 'domestic_household',
        activityType: 'new_borewell',
        zoneStatus: 'safe',
        dailyVolumeKld: '-5',
      }).ok,
    ).toBe(false);
    expect(
      validateDecisionInput({
        stateId: 'karnataka',
        districtId: 'pune',
        userCategory: 'domestic_household',
        activityType: 'new_borewell',
        zoneStatus: 'safe',
        dailyVolumeKld: 'abc',
      }).ok,
    ).toBe(false);
  });

  it('treats Delhi NCT as restricted even when domestic safe is chosen', () => {
    const res = resolveJurisdictionRouting({
      stateId: 'delhi',
      districtId: 'south_delhi',
      userCategory: 'domestic_household',
      activityType: 'new_borewell',
      zoneStatus: 'safe',
      dailyVolumeKld: '',
    });
    expect(res.outcomeCode).toBe('prior_permission_likely_required');
  });
});

describe('draft export/import, summaries, and opt-in storage (#6876)', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it('exports/imports JSON safely, enforces 16KB limit, and resets checklist on revision change', () => {
    const decision = {
      stateId: 'karnataka',
      districtId: 'bengaluru_urban',
      userCategory: 'domestic_household',
      activityType: 'new_borewell',
      zoneStatus: 'over_exploited',
      dailyVolumeKld: '',
    };
    const json = buildDraftExportJson({
      decision,
      checklistStatus: { 'doc-zone-check': 'ready' },
      caseLabel: 'Well check 9876543210',
      privateNote: 'Reminder for plot 12',
    });
    expect(json).not.toContain('9876543210');

    const sameVersion = parseAndValidateDraftJson(json, GUIDE_META.guideVersion);
    expect(sameVersion.ok).toBe(true);
    expect(sameVersion.versionChanged).toBe(false);
    expect(sameVersion.data.checklistStatus['doc-zone-check']).toBe('ready');

    const oldVersion = parseAndValidateDraftJson(json, '2099.01.01-r9');
    expect(oldVersion.ok).toBe(true);
    expect(oldVersion.versionChanged).toBe(true);
    expect(oldVersion.data.checklistStatus).toEqual({});

    expect(parseAndValidateDraftJson('x'.repeat(MAX_IMPORT_BYTES + 10)).ok).toBe(false);
    expect(parseAndValidateDraftJson('{bad json').ok).toBe(false);
    expect(parseAndValidateDraftJson(JSON.stringify({ schemaVersion: 99 })).ok).toBe(false);
  });

  it('omits private notes from .txt summary and neutralizes .csv exports', () => {
    const decision = {
      stateId: 'karnataka',
      districtId: 'bengaluru_urban',
      userCategory: 'domestic_household',
      activityType: 'new_borewell',
      zoneStatus: 'over_exploited',
      dailyVolumeKld: '',
    };
    const routing = resolveJurisdictionRouting(decision);
    const checklist = buildChecklistForRoute(decision);
    const summary = buildPlainTextSummary(routing, checklist, { 'doc-zone-check': 'ready' });
    expect(summary).toContain('NOT an approval');
    expect(summary).toContain('Private notes and case labels are intentionally omitted');
    expect(summary).toContain('[READY]');

    const csv = buildChecklistCsv(checklist, { 'doc-zone-check': 'ready' }, routing);
    expect(csv).toContain('"Jurisdiction"');
    expect(csv).toContain('https://cgwb.gov.in/');
  });

  it('handles storage safely in Node environment without crashing', () => {
    expect(STORAGE_KEY).toBe('chs.groundwaterGuide6876.v1');
    const readRes = readOptInDraft();
    expect(readRes.ok).toBe(true);
    const writeRes = writeOptInDraft({
      decision: {
        stateId: 'karnataka',
        districtId: 'bengaluru_urban',
        userCategory: 'domestic_household',
        activityType: 'new_borewell',
        zoneStatus: 'over_exploited',
        dailyVolumeKld: '',
      },
      checklistStatus: {},
      caseLabel: '',
      privateNote: '',
    });
    expect(typeof writeRes.ok).toBe('boolean');
    expect(clearOptInDraft().ok).toBe(true);
  });
});
