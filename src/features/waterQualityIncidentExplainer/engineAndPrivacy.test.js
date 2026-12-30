import { describe, expect, it } from 'vitest';
import { SOURCE_CATALOG } from './catalog.js';
import {
  evaluateSourceFreshness,
  explainLabParameter,
  isValidCalendarDate,
  resolveJurisdictionRouting,
  validateIncidentForm,
  validateSourceCatalog,
} from './engine.js';
import {
  buildCorrectionReportDraft,
  buildPrivateSessionPacket,
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  safeShareableOfficialUrl,
  sanitizePublicSummaryRecord,
} from './privacy.js';

const TODAY = '2026-12-29';

describe('catalog integrity', () => {
  it('passes source catalog validation with zero issues', () => {
    expect(validateSourceCatalog(SOURCE_CATALOG)).toEqual([]);
  });

  it('flags duplicate IDs, bad URLs, inverted dates, missing tier, and invalid status', () => {
    const broken = [
      {
        id: 'dup',
        title: 'One',
        authority: 'Auth',
        tier: 'Central',
        geography: 'India',
        ruleVersion: 'v1',
        url: 'http://cpcb.nic.in/',
        publishedDate: '2026-12-30',
        lastVerifiedDate: '2026-12-28',
        status: 'active',
      },
      {
        id: 'dup',
        title: 'Two',
        authority: 'Auth',
        tier: 'Central',
        geography: 'India',
        ruleVersion: 'v1',
        url: 'https://cpcb.nic.in/',
        publishedDate: null,
        lastVerifiedDate: '2026-02-30',
        status: 'active',
      },
      {
        id: 'bad-meta',
        title: 'Three',
        authority: 'Auth',
        geography: 'India',
        ruleVersion: 'v1',
        url: 'https://cpcb.nic.in/',
        publishedDate: null,
        lastVerifiedDate: '2026-12-28',
        status: 'draft',
      },
    ];
    const issues = validateSourceCatalog(broken);
    expect(issues.length).toBeGreaterThanOrEqual(5);
    expect(issues.some((i) => i.reason.includes('tier'))).toBe(true);
    expect(issues.some((i) => i.reason.includes('Invalid source status'))).toBe(true);
  });
});

describe('jurisdiction routing variations', () => {
  it('matches Delhi DJB only when DJB service area is selected', () => {
    const matched = resolveJurisdictionRouting(
      { stateId: 'delhi', localBodyId: 'djb_served', areaType: 'urban' },
      { today: TODAY },
    );
    expect(matched.routingStatus).toBe('matched');
    expect(matched.sources.some((s) => s.id === 'djb-water-quality')).toBe(true);

    const other = resolveJurisdictionRouting(
      { stateId: 'delhi', localBodyId: 'delhi_other', areaType: 'urban' },
      { today: TODAY },
    );
    expect(other.routingStatus).toBe('unavailable');
    expect(other.sources.some((s) => s.id === 'djb-water-quality')).toBe(false);
    expect(other.sources.some((s) => s.id === 'india-gov-state-directory')).toBe(true);
  });

  it('never applies BMC, BWSSB, CMWSSB, or KWA outside their boundaries', () => {
    const mhOther = resolveJurisdictionRouting(
      { stateId: 'maharashtra', localBodyId: 'maharashtra_other', areaType: 'urban' },
      { today: TODAY },
    );
    expect(mhOther.routingStatus).toBe('unavailable');
    expect(mhOther.sources.some((s) => s.id.startsWith('bmc-'))).toBe(false);

    const kaOther = resolveJurisdictionRouting(
      { stateId: 'karnataka', localBodyId: 'karnataka_other', areaType: 'urban' },
      { today: TODAY },
    );
    expect(kaOther.routingStatus).toBe('unavailable');
    expect(kaOther.sources.some((s) => s.id.startsWith('bwssb-'))).toBe(false);

    const tnOther = resolveJurisdictionRouting(
      { stateId: 'tamil-nadu', localBodyId: 'tn_other', areaType: 'urban' },
      { today: TODAY },
    );
    expect(tnOther.routingStatus).toBe('unavailable');
    expect(tnOther.sources.some((s) => s.id.startsWith('cmwssb-'))).toBe(false);

    const klLocal = resolveJurisdictionRouting(
      { stateId: 'kerala', localBodyId: 'kerala_local_scheme', areaType: 'rural' },
      { today: TODAY },
    );
    expect(klLocal.routingStatus).toBe('unavailable');
    expect(klLocal.sources.some((s) => s.id === 'kwa-kerala')).toBe(false);
  });

  it('handles rural, chemical suspect, escalation, and unlisted state routing', () => {
    const ruralChem = resolveJurisdictionRouting(
      {
        stateId: 'rajasthan',
        localBodyId: 'phed_rajasthan',
        areaType: 'rural',
        categoryId: 'chemical_or_industrial_suspect',
        stageId: 'appeal_or_oversight',
      },
      { today: TODAY },
    );
    expect(ruralChem.routingStatus).toBe('matched');
    expect(ruralChem.sources.some((s) => s.id === 'jjm-wqmis-reports')).toBe(true);
    expect(ruralChem.sources.some((s) => s.id === 'cpcb-spcb-directory')).toBe(true);
    expect(ruralChem.sources.some((s) => s.id === 'cpgrams-portal')).toBe(true);
    expect(ruralChem.processStages.find((s) => s.id === 'appeal_or_oversight')?.active).toBe(true);

    const unlisted = resolveJurisdictionRouting({ stateId: 'other' }, { today: TODAY });
    expect(unlisted.routingStatus).toBe('unavailable');
    expect(unlisted.fallbackSources.length).toBeGreaterThanOrEqual(2);
  });

  it('withholds clickable links when conflicting, expired, or unavailable simulation is active', () => {
    for (const mode of ['conflicting', 'expired', 'unavailable']) {
      const result = resolveJurisdictionRouting(
        { stateId: 'delhi', localBodyId: 'djb_served' },
        { today: TODAY, simulateStatus: mode },
      );
      expect(result.routingStatus).toBe(mode);
      expect(result.sources.every((s) => s.freshness.linkAllowed === false)).toBe(true);
    }
  });

  it('degrades routing status from real catalog flags, guards mismatched localBodyId, and warns on rural+urban utility pairing', () => {
    const conflictedCatalog = SOURCE_CATALOG.map((src) =>
      src.id === 'djb-water-quality'
        ? { ...src, status: 'conflicting', conflictNote: 'Conflicting advisory under review.' }
        : src,
    );
    const conflictRoute = resolveJurisdictionRouting(
      { stateId: 'delhi', localBodyId: 'djb_served' },
      { catalog: conflictedCatalog, today: TODAY },
    );
    expect(conflictRoute.routingStatus).toBe('conflicting');
    expect(conflictRoute.sources.find((s) => s.id === 'djb-water-quality')?.freshness.linkAllowed).toBe(false);

    const expiredCatalog = SOURCE_CATALOG.map((src) =>
      src.id === 'bwssb-charter' ? { ...src, status: 'expired' } : src,
    );
    const expiredRoute = resolveJurisdictionRouting(
      { stateId: 'karnataka', localBodyId: 'bwssb_bengaluru' },
      { catalog: expiredCatalog, today: TODAY },
    );
    expect(expiredRoute.routingStatus).toBe('expired');

    const staleCatalog = SOURCE_CATALOG.map((src) =>
      src.id === 'djb-water-quality' ? { ...src, status: 'stale' } : src,
    );
    const staleRoute = resolveJurisdictionRouting(
      { stateId: 'delhi', localBodyId: 'djb_served' },
      { catalog: staleCatalog, today: TODAY },
    );
    expect(staleRoute.routingStatus).toBe('matched');
    expect(staleRoute.advisories.some((a) => /stale/i.test(a))).toBe(true);

    const unavailCatalog = SOURCE_CATALOG.map((src) =>
      src.id.startsWith('cmwssb-') ? { ...src, status: 'unavailable' } : src,
    );
    const unavailRoute = resolveJurisdictionRouting(
      { stateId: 'tamil-nadu', localBodyId: 'cmwssb_chennai' },
      { catalog: unavailCatalog, today: TODAY },
    );
    expect(unavailRoute.routingStatus).toBe('unavailable');

    const crossState = resolveJurisdictionRouting(
      { stateId: 'maharashtra', localBodyId: 'djb_served' },
      { today: TODAY },
    );
    expect(crossState.routingStatus).toBe('unavailable');
    expect(crossState.sources.some((s) => s.id.startsWith('bmc-'))).toBe(false);
    expect(crossState.advisories.some((a) => /does not match/i.test(a))).toBe(true);

    const ruralUrbanMismatch = resolveJurisdictionRouting(
      {
        stateId: 'maharashtra',
        localBodyId: 'bmc_mumbai',
        areaType: 'rural',
        urgencyId: 'acute_health_or_contamination',
      },
      { today: TODAY },
    );
    expect(ruralUrbanMismatch.advisories.some((a) => /Rural area type is paired with an urban municipal/i.test(a))).toBe(true);
    expect(ruralUrbanMismatch.escalationPlan[0].when).toContain('112');
  });
});

describe('freshness evaluation edge cases', () => {
  const sample = SOURCE_CATALOG[0];

  it('validates calendar dates strictly', () => {
    expect(isValidCalendarDate('2026-12-28')).toBe(true);
    expect(isValidCalendarDate('2026-02-30')).toBe(false);
    expect(isValidCalendarDate('not-a-date')).toBe(false);
  });

  it('returns active, stale, and unverified accurately', () => {
    expect(evaluateSourceFreshness(sample, { today: '2026-12-29' }).status).toBe('active');
    const stale = evaluateSourceFreshness(sample, { today: '2027-07-15' });
    expect(stale.status).toBe('stale');
    expect(stale.linkAllowed).toBe(true);

    const future = evaluateSourceFreshness(
      { ...sample, lastVerifiedDate: '2027-01-10' },
      { today: TODAY },
    );
    expect(future.status).toBe('unverified');
    expect(future.linkAllowed).toBe(false);

    const inverted = evaluateSourceFreshness(
      { ...sample, publishedDate: '2026-12-29', lastVerifiedDate: '2026-12-28' },
      { today: TODAY },
    );
    expect(inverted.status).toBe('unverified');
    expect(inverted.linkAllowed).toBe(false);

    const badHost = evaluateSourceFreshness(
      { ...sample, url: 'https://cpcb.nic.in.evil.example/notice' },
      { today: TODAY },
    );
    expect(badHost.status).toBe('unverified');
    expect(badHost.linkAllowed).toBe(false);

    const manualStale = evaluateSourceFreshness(
      { ...sample, status: 'stale' },
      { today: TODAY },
    );
    expect(manualStale.status).toBe('stale');
    expect(manualStale.linkAllowed).toBe(true);

    const unknownStatus = evaluateSourceFreshness(
      { ...sample, status: 'draft' },
      { today: TODAY },
    );
    expect(unknownStatus.status).toBe('unverified');
    expect(unknownStatus.linkAllowed).toBe(false);
  });
});

describe('laboratory result explainer edge cases', () => {
  it('evaluates BIS IS 10500:2012 limits accurately without claiming overall safety', () => {
    const phOk = explainLabParameter(
      { parameterId: 'ph', rawValue: '7.2', unit: 'pH units', sampleDate: '2026-12-20' },
      { today: TODAY },
    );
    expect(phOk.status).toBe('within_acceptable');
    expect(phOk.summary.toLowerCase()).toContain('other untested parameters');

    const phLow = explainLabParameter(
      { parameterId: 'ph', rawValue: '6.1', unit: 'pH units' },
      { today: TODAY },
    );
    expect(phLow.status).toBe('exceeds_limit');

    const turbMid = explainLabParameter(
      { parameterId: 'turbidity', rawValue: '3.2', unit: 'NTU' },
      { today: TODAY },
    );
    expect(turbMid.status).toBe('between_acceptable_and_permissible');

    const turbHigh = explainLabParameter(
      { parameterId: 'turbidity', rawValue: '6', unit: 'NTU' },
      { today: TODAY },
    );
    expect(turbHigh.status).toBe('exceeds_limit');

    const nitrateFail = explainLabParameter(
      { parameterId: 'nitrate', rawValue: '46', unit: 'mg/L' },
      { today: TODAY },
    );
    expect(nitrateFail.status).toBe('exceeds_limit');
    expect(nitrateFail.statusLabel.toLowerCase()).toContain('no relaxation');
  });

  it('refuses silent unit conversion and flags ambiguous qualifiers', () => {
    const ugMismatch = explainLabParameter(
      { parameterId: 'arsenic', rawValue: '10', unit: 'µg/L' },
      { today: TODAY },
    );
    expect(ugMismatch.status).toBe('insufficient_or_ambiguous');
    expect(ugMismatch.statusLabel).toContain('Unit mismatch');

    const ppmMismatch = explainLabParameter(
      { parameterId: 'tds', rawValue: '450', unit: 'ppm' },
      { today: TODAY },
    );
    expect(ppmMismatch.status).toBe('insufficient_or_ambiguous');
    expect(ppmMismatch.summary).toContain('1 ppm is approximately 1 mg/L');

    const noUnit = explainLabParameter(
      { parameterId: 'iron', rawValue: '0.2', unit: '' },
      { today: TODAY },
    );
    expect(noUnit.status).toBe('insufficient_or_ambiguous');

    const bdl = explainLabParameter(
      { parameterId: 'arsenic', rawValue: 'BDL', unit: 'mg/L' },
      { today: TODAY },
    );
    expect(bdl.status).toBe('insufficient_or_ambiguous');

    const wideQual = explainLabParameter(
      { parameterId: 'iron', rawValue: '<0.5', unit: 'mg/L' },
      { today: TODAY },
    );
    expect(wideQual.status).toBe('insufficient_or_ambiguous');

    const tightQual = explainLabParameter(
      { parameterId: 'arsenic', rawValue: '<0.01', unit: 'mg/L' },
      { today: TODAY },
    );
    expect(tightQual.status).toBe('within_acceptable');

    const negative = explainLabParameter(
      { parameterId: 'turbidity', rawValue: '-1', unit: 'NTU' },
      { today: TODAY },
    );
    expect(negative.status).toBe('insufficient_or_ambiguous');

    const commaTds = explainLabParameter(
      { parameterId: 'tds', rawValue: '1,200', unit: 'mg/L' },
      { today: TODAY },
    );
    expect(commaTds.status).toBe('insufficient_or_ambiguous');
    expect(commaTds.summary).toContain('thousands commas');

    const ecoliNegQual = explainLabParameter(
      { parameterId: 'e_coli', rawValue: '<0', unit: 'CFU/100mL' },
      { today: TODAY },
    );
    expect(ecoliNegQual.status).toBe('insufficient_or_ambiguous');

    const turbNegQual = explainLabParameter(
      { parameterId: 'turbidity', rawValue: '<0', unit: 'NTU' },
      { today: TODAY },
    );
    expect(turbNegQual.status).toBe('insufficient_or_ambiguous');
    expect(turbNegQual.summary).toContain('cannot be negative');

    const clNegQual = explainLabParameter(
      {
        parameterId: 'free_residual_chlorine',
        rawValue: '<0',
        unit: 'mg/L',
        chlorination: 'chlorinated',
      },
      { today: TODAY },
    );
    expect(clNegQual.status).toBe('insufficient_or_ambiguous');
    expect(clNegQual.summary).toContain('cannot be negative');

    const overflowNumeric = explainLabParameter(
      { parameterId: 'tds', rawValue: '9'.repeat(400), unit: 'mg/L' },
      { today: TODAY },
    );
    expect(overflowNumeric.status).toBe('insufficient_or_ambiguous');
    expect(overflowNumeric.statusLabel).toContain('cannot parse');

    const turbGePerm = explainLabParameter(
      { parameterId: 'turbidity', rawValue: '>=5', unit: 'NTU' },
      { today: TODAY },
    );
    expect(turbGePerm.status).toBe('insufficient_or_ambiguous');
    expect(turbGePerm.statusLabel).toContain('permissible limit');

    const clHighQual = explainLabParameter(
      {
        parameterId: 'free_residual_chlorine',
        rawValue: '>1.0',
        unit: 'mg/L',
        chlorination: 'chlorinated',
      },
      { today: TODAY },
    );
    expect(clHighQual.caveats.some((c) => c.includes('1.0 mg/L'))).toBe(true);
  });

  it('handles microbiology, chlorine applicability, and sample caveats', () => {
    const ecoliAbsent = explainLabParameter(
      { parameterId: 'e_coli', rawValue: 'ND', unit: 'CFU/100mL' },
      { today: TODAY },
    );
    expect(ecoliAbsent.status).toBe('within_acceptable');

    const ecoliPresent = explainLabParameter(
      { parameterId: 'e_coli', rawValue: 'Present', unit: 'CFU/100mL' },
      { today: TODAY },
    );
    expect(ecoliPresent.status).toBe('exceeds_limit');

    const ecoliAmbig = explainLabParameter(
      { parameterId: 'e_coli', rawValue: '>=0', unit: 'CFU/100mL' },
      { today: TODAY },
    );
    expect(ecoliAmbig.status).toBe('insufficient_or_ambiguous');

    const clLow = explainLabParameter(
      {
        parameterId: 'free_residual_chlorine',
        rawValue: '0.1',
        unit: 'mg/L',
        chlorination: 'chlorinated',
      },
      { today: TODAY },
    );
    expect(clLow.status).toBe('below_chlorine_floor');

    const clNA = explainLabParameter(
      {
        parameterId: 'free_residual_chlorine',
        rawValue: '0',
        unit: 'mg/L',
        chlorination: 'non_chlorinated',
      },
      { today: TODAY },
    );
    expect(clNA.status).toBe('insufficient_or_ambiguous');

    const oldFtk = explainLabParameter(
      {
        parameterId: 'fluoride',
        rawValue: '1.2',
        unit: 'mg/L',
        sampleType: 'storage_tank',
        accreditation: 'field_test_kit_ftk',
        sampleDate: '2026-01-01',
      },
      { today: TODAY },
    );
    expect(oldFtk.status).toBe('between_acceptable_and_permissible');
    expect(oldFtk.caveats.length).toBeGreaterThanOrEqual(3);
  });
});

describe('privacy, URL hygiene, and incident form validation', () => {
  it('validates official HTTPS URLs and strips unsafe query params and fragments', () => {
    expect(safeOfficialHttpsUrl('https://cpcb.nic.in/water-quality-data/')).toBe(
      'https://cpcb.nic.in/water-quality-data/',
    );
    expect(safeOfficialHttpsUrl('http://cpcb.nic.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@cpcb.nic.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://cpcb.nic.in.evil.example/')).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBeNull();

    expect(
      safeShareableOfficialUrl('https://cpcb.nic.in/water-quality-data/?token=secret&ref=9#top'),
    ).toBe('https://cpcb.nic.in/water-quality-data/');

    expect(
      safeShareableOfficialUrl(
        'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2198887&lang=1&reg=3&token=abc#sec',
      ),
    ).toBe('https://www.pib.gov.in/PressReleasePage.aspx?PRID=2198887&lang=1&reg=3');

    expect(
      safeShareableOfficialUrl('https://www.pib.gov.in/PressReleasePage.aspx?PRID=2198887', {
        stripAllParams: true,
      }),
    ).toBe('https://www.pib.gov.in/PressReleasePage.aspx');
  });

  it('detects and redacts sensitive identifiers including leading-zero mobile numbers', () => {
    const sample =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, email user@example.com, phone 9876543210, alt 09876543210, IFSC SBIN0001234, OTP 445566, House No 42B';
    const foundIds = detectSensitiveData(sample).map((f) => f.id);
    expect(foundIds).toEqual(
      expect.arrayContaining(['aadhaar', 'pan', 'email', 'phone', 'ifsc', 'credential', 'street_address']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('user@example.com');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('09876543210');
  });

  it('excludes all sensitive free-text fields and redacts untrusted labels from public-view previews', () => {
    const preview = sanitizePublicSummaryRecord({
      jurisdictionId: 'delhi',
      jurisdictionLabel: 'NCT of Delhi 9876543210',
      areaType: 'urban',
      urgencyId: 'active_supply_issue',
      categoryId: 'sewage_drain_ingress',
      stageId: 'complaint_filed',
      matchStatus: 'unexpected-status',
      checklistCompleted: 4,
      checklistTotal: 9,
      labEntriesCount: 2,
      hasExceedance: true,
      generalArea: 'House 42 Secret Lane',
      referenceId: 'COMP-99999',
      sampleDate: '2026-12-20',
      factualSummary: 'My phone is 9876543210',
    });
    const serialized = JSON.stringify(preview);
    expect(preview.published).toBe(false);
    expect(preview.routingMatchStatus).toBe('unavailable');
    expect(serialized).not.toContain('Secret Lane');
    expect(serialized).not.toContain('COMP-99999');
    expect(serialized).not.toContain('9876543210');
    expect(serialized).not.toContain('2026-12-20');

    const bounded = sanitizePublicSummaryRecord({
      checklistCompleted: Number.POSITIVE_INFINITY,
      checklistTotal: 3.9,
      labEntriesCount: -4,
    });
    expect(bounded.checklistProgress).toBe('0/3');
    expect(bounded.labReadingsLogged).toBe(0);
  });

  it('redacts PII, preserves lab caveats, and withholds non-allowed URLs in private session packets', () => {
    const routing = resolveJurisdictionRouting(
      { stateId: 'delhi', localBodyId: 'djb_served' },
      { today: TODAY, simulateStatus: 'conflicting' },
    );
    const labResult = explainLabParameter(
      {
        parameterId: 'fluoride',
        rawValue: '1.8',
        unit: 'mg/L',
        accreditation: 'field_test_kit_ftk',
        sampleDate: '2026-01-01',
      },
      { today: TODAY },
    );
    const leakedLabResult = explainLabParameter(
      {
        parameterId: 'ph',
        rawValue: '9876543210',
        unit: 'pH units',
      },
      { today: TODAY },
    );
    const packet = buildPrivateSessionPacket({
      routing,
      incidentValues: {
        generalArea: 'Ward 8',
        referenceId: 'REF-1',
        sampleDate: '2026-12-20',
        factualSummary: 'Call 9876543210 or user@example.com',
      },
      labResults: [labResult, leakedLabResult],
    });
    expect(packet).toContain('PRIVACY REDACTION NOTICE');
    expect(packet).not.toContain('9876543210');
    expect(packet).not.toContain('user@example.com');
    expect(packet).toContain('URL withheld (conflicting)');
    expect(packet).not.toContain('https://delhijalboard.delhi.gov.in/daily-drinking-water-quality');
    expect(packet).toContain('Caveat: Field Test Kit (FTK)');
    expect(packet).toContain('sample date: 2026-01-01');

    const labOnlyLeakPacket = buildPrivateSessionPacket({
      routing,
      incidentValues: { generalArea: 'Ward 8' },
      labResults: [leakedLabResult],
    });
    expect(labOnlyLeakPacket).toContain('PRIVACY REDACTION NOTICE');
    expect(labOnlyLeakPacket).not.toContain('9876543210');
    expect(labOnlyLeakPacket).toContain('[REDACTED]');
  });

  it('redacts and deduplicates sensitive data in source-correction drafts and rejects future sample dates', () => {
    const draft = buildCorrectionReportDraft({
      source: SOURCE_CATALOG[0],
      issueType: 'Broken link',
      description: 'Broken link; call 9876543210 or user@example.com',
      geography: 'Flat No 12 Pune call 9876543210',
    });
    const phoneFindings = draft.piiFindings.filter((f) => f.id === 'phone');
    expect(phoneFindings).toHaveLength(1);
    expect(draft.text).not.toContain('9876543210');
    expect(draft.text).not.toContain('user@example.com');
    expect(draft.text).not.toContain('Flat No 12');
    expect(draft.text).toContain('Last verified date: 2026-12-28');
    expect(draft.text).toContain('Current source status: active');

    const errs = validateIncidentForm({ generalArea: '', sampleDate: '2026-02-30' }, { today: TODAY });
    expect(errs.generalArea).toBeTruthy();
    expect(errs.sampleDate).toBeTruthy();
    const futureErrs = validateIncidentForm({ generalArea: 'Ward 14', sampleDate: '2027-01-05' }, { today: TODAY });
    expect(futureErrs.sampleDate).toContain('future');
    expect(validateIncidentForm({ generalArea: 'Ward 14', sampleDate: '2026-12-20' }, { today: TODAY })).toEqual({});
  });
});
