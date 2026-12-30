import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  OFFICIAL_SOURCES,
  PRIVACY_SAFE_SAMPLE_NOTES,
  STATES,
} from './catalog.js';
import {
  evaluateSourceFreshness,
  exportNotesToCsv,
  filterInspectionNotices,
  filterStatutoryRecords,
  getAuthorityRouting,
  parseStrictIsoDate,
  resolveSource,
  summarizeSourceHealth,
  validateLocalReferenceNote,
} from './engine.js';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';
import { clearLocalNotes, loadLocalNotes, saveLocalNotes } from './storage.js';

describe('districtFactorySafetyGuide — sources, privacy & URL guards', () => {
  it('keeps every catalog official source on HTTPS with an allowlisted .gov.in/.nic.in host', () => {
    for (const source of Object.values(OFFICIAL_SOURCES)) {
      expect(isSafeAuthorityUrl(source.url), source.id).toBe(true);
      expect(source.jurisdiction).toBeTruthy();
      expect(source.authority).toBeTruthy();
    }
  });

  it('rejects non-HTTPS, lookalike, and unknown domains', () => {
    expect(isSafeAuthorityUrl('http://dgfasli.gov.in/')).toBe(false);
    expect(isSafeAuthorityUrl('https://dgfasli.gov.in.evil.example/')).toBe(false);
    expect(isSafeAuthorityUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeAuthorityUrl('')).toBe(false);
  });

  it('flags Aadhaar, PAN, IFSC, phone, email, UPI, OTP, and employee ID markers', () => {
    const sample =
      'My name is Raj, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, 9876543210, raj@example.com, raj@okaxis, OTP 482910';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.matches.length).toBeGreaterThanOrEqual(7);

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('raj@example.com');
  });

  it('blocks claims promising guaranteed anonymity, outcomes, or submission/eligibility verification', () => {
    expect(scanUnsafeClaims('This portal offers guaranteed anonymity').hasUnsafeClaim).toBe(true);
    expect(scanUnsafeClaims('It will guarantee an inspection next week').hasUnsafeClaim).toBe(true);
    expect(scanUnsafeClaims('Civic Help Setu submits this notice').hasUnsafeClaim).toBe(true);
    expect(scanUnsafeClaims('Eligibility is verified automatically').hasUnsafeClaim).toBe(true);
    expect(scanUnsafeClaims('Blocked exit near Bay B observed on Monday').hasUnsafeClaim).toBe(
      false,
    );
  });

  it('neutralizes CSV formula injection (CWE-1236) and redacts embedded PII', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+919876543210')).toBe('"[REDACTED-PHONE]"');
    expect(sanitizeCsvCell('=+919876543210')).toBe('"\'=[REDACTED-PHONE]"');
    expect(sanitizeCsvCell('safe\nline')).toBe('"safe line"');
  });
});

describe('districtFactorySafetyGuide — freshness & unavailable source handling', () => {
  it('validates strict calendar ISO dates', () => {
    expect(parseStrictIsoDate('2026-12-30')).not.toBeNull();
    expect(parseStrictIsoDate('2026-02-30')).toBeNull();
    expect(parseStrictIsoDate('30-12-2026')).toBeNull();
    expect(parseStrictIsoDate(null)).toBeNull();
  });

  it('classifies fresh, aging, stale, missing_date, invalid_date, and unavailable sources honestly', () => {
    expect(
      evaluateSourceFreshness(
        { url: 'https://dgfasli.gov.in/', lastVerifiedDate: '2026-12-20' },
        '2026-12-30',
      ).status,
    ).toBe('fresh');
    expect(
      evaluateSourceFreshness(
        { url: 'https://dgfasli.gov.in/', lastVerifiedDate: '2026-09-01' },
        '2026-12-30',
      ).status,
    ).toBe('aging');
    expect(
      evaluateSourceFreshness(
        { url: 'https://kspcb.karnataka.gov.in/', lastVerifiedDate: '2026-05-12' },
        '2026-12-30',
      ).status,
    ).toBe('stale');
    expect(
      evaluateSourceFreshness(
        { url: 'https://dish.tn.gov.in/', lastVerifiedDate: null },
        '2026-12-30',
      ).status,
    ).toBe('missing_date');
    expect(
      evaluateSourceFreshness(
        { url: 'https://dgfasli.gov.in/', lastVerifiedDate: '2027-05-01' },
        '2026-12-30',
      ).status,
    ).toBe('invalid_date');
    expect(
      evaluateSourceFreshness(
        { url: 'https://evil.example.com/', lastVerifiedDate: '2026-12-20' },
        '2026-12-30',
      ).status,
    ).toBe('unavailable');
    expect(evaluateSourceFreshness(null, '2026-12-30').status).toBe('unavailable');
  });

  it('suppresses unsafe/missing source URLs via resolveSource and summarizes catalog health', () => {
    const missing = resolveSource('doesNotExist', OFFICIAL_SOURCES, CATALOG_REFERENCE_DATE);
    expect(missing.safeUrl).toBe(false);
    expect(missing.url).toBeNull();
    expect(missing.freshness.status).toBe('unavailable');

    const health = summarizeSourceHealth(OFFICIAL_SOURCES, CATALOG_REFERENCE_DATE);
    expect(health.total).toBe(Object.keys(OFFICIAL_SOURCES).length);
    expect(health.stale).toBeGreaterThanOrEqual(1); // KSPCB is 2026-05-12
    expect(health.unverifiedDate).toBeGreaterThanOrEqual(1);
  });
});

describe('districtFactorySafetyGuide — routing, filters & validation', () => {
  it('routes state, district, central-sphere, contract, chemical, wage, and child-labour cases safely', () => {
    const mh = getAuthorityRouting({
      stateId: 'maharashtra',
      districtName: 'Pune',
      sphereId: 'state_private',
      concernId: 'factory_safety_hazard',
    });
    expect(mh.primaryAuthority).toContain('DISH');
    expect(mh.districtDisplay).toBe('Pune, Maharashtra');
    expect(mh.promisesSubmission).toBe(false);
    expect(mh.verifiesEligibility).toBe(false);
    expect(mh.promisesAnonymity).toBe(false);
    expect(mh.promisesEnforcementOutcome).toBe(false);

    const central = getAuthorityRouting({
      stateId: 'maharashtra',
      sphereId: 'central_sphere',
      concernId: 'factory_safety_hazard',
    });
    expect(central.primaryAuthority).toContain('DGMS');
    expect(central.warnings.some((w) => w.includes('DGMS'))).toBe(true);

    const contract = getAuthorityRouting({
      stateId: 'karnataka',
      sphereId: 'contract_outsourced',
      concernId: 'wage_retaliation_escalation',
    });
    expect(contract.warnings.some((w) => w.includes('PRINCIPAL EMPLOYER'))).toBe(true);
    expect(contract.sources.some((s) => s.id === 'samadhan')).toBe(true);

    const chem = getAuthorityRouting({
      stateId: 'gujarat',
      concernId: 'chemical_pollution_offsite',
    });
    expect(chem.primaryAuthority).toContain('SPCB');
    expect(chem.sources.some((s) => s.id === 'gjPcb')).toBe(true);

    const child = getAuthorityRouting({
      stateId: 'tamil_nadu',
      concernId: 'child_adolescent_labour',
    });
    expect(child.primaryAuthority).toContain('PENCIL');

    const fallback = getAuthorityRouting({ stateId: 'other_state_ut' });
    expect(fallback.state.isFallback).toBe(true);
    expect(fallback.warnings.some((w) => w.includes('Never substitute'))).toBe(true);
  });

  it('filters notices and statutory safety records accurately and handles empty matches', () => {
    expect(filterInspectionNotices({ category: 'urgent' }).length).toBeGreaterThanOrEqual(1);
    expect(filterInspectionNotices({ query: 'pressure vessel' }).length).toBeGreaterThanOrEqual(1);
    expect(filterInspectionNotices({ query: 'zzzz-nonexistent-term' })).toEqual([]);

    expect(filterStatutoryRecords({ category: 'governance' }).length).toBeGreaterThanOrEqual(1);
    expect(filterStatutoryRecords({ query: 'MSDS' }).length).toBeGreaterThanOrEqual(1);
    expect(filterStatutoryRecords({ query: 'zzzz-nonexistent-term' })).toEqual([]);
  });

  it('validates local reference notes, blocking PII, bad dates, and unsafe claims', () => {
    const valid = validateLocalReferenceNote(
      {
        referenceId: 'LOCAL-DISH-01',
        stateId: 'maharashtra',
        districtName: 'Pune',
        department: 'State DISH',
        concernLabel: 'Missing machine guard on press line',
        statusId: 'submitted_official',
        confidentialityChoice: 'source_non_disclosure_requested',
        recordedDate: '2026-12-10',
        lastCheckedDate: '2026-12-20',
        note: 'Factual follow-up scheduled.',
      },
      '2026-12-30',
    );
    expect(valid.valid).toBe(true);

    const invalid = validateLocalReferenceNote(
      {
        referenceId: 'bad id with spaces',
        stateId: 'invalid_state',
        districtName: '9876543210',
        department: '',
        concernLabel: 'My name is Ravi and I want guaranteed anonymity',
        statusId: 'unknown',
        confidentialityChoice: 'unknown',
        recordedDate: '2026-02-30',
        lastCheckedDate: '2026-01-01',
        note: 'Aadhaar 1234 5678 9012',
      },
      '2026-12-30',
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.referenceId).toBeTruthy();
    expect(invalid.errors.stateId).toBeTruthy();
    expect(invalid.errors.districtName).toBeTruthy();
    expect(invalid.errors.department).toBeTruthy();
    expect(invalid.errors.concernLabel).toBeTruthy();
    expect(invalid.errors.recordedDate).toBeTruthy();
    expect(invalid.errors.note).toBeTruthy();

    // lastChecked earlier than recordedDate
    const dateOrder = validateLocalReferenceNote(
      {
        referenceId: 'REF-100',
        stateId: STATES[0].id,
        districtName: 'Pune',
        department: 'DISH',
        concernLabel: 'Blocked exit door',
        statusId: 'prepared_local',
        confidentialityChoice: 'portal_unconfirmed',
        recordedDate: '2026-12-20',
        lastCheckedDate: '2026-12-10',
        note: '',
      },
      '2026-12-30',
    );
    expect(dateOrder.valid).toBe(false);
    expect(dateOrder.errors.lastCheckedDate).toContain('earlier');
  });

  it('keeps sample data privacy-safe and exports redacted, formula-safe CSV', () => {
    for (const sample of PRIVACY_SAFE_SAMPLE_NOTES) {
      expect(sample.isSample).toBe(true);
      expect(scanSensitiveInput(sample.note).hasSensitiveData).toBe(false);
      expect(scanSensitiveInput(sample.concernLabel).hasSensitiveData).toBe(false);
      expect(validateLocalReferenceNote(sample, CATALOG_REFERENCE_DATE).valid).toBe(true);
    }

    const csv = exportNotesToCsv([
      {
        ...PRIVACY_SAFE_SAMPLE_NOTES[0],
        note: '=1+1 phone 9876543210',
      },
    ]);
    expect(csv).toContain('Reference ID');
    expect(csv).toContain('"\'=1+1 phone [REDACTED-PHONE]"');
    expect(csv).not.toContain('9876543210');
  });

  it('handles unavailable, corrupted, and throwing storage gracefully', () => {
    expect(loadLocalNotes(null)).toEqual({ notes: [], error: '' });
    expect(saveLocalNotes([], null).ok).toBe(false);
    expect(
      loadLocalNotes({ getItem: () => '{not-json' }).error,
    ).toContain('Could not read');
    expect(
      loadLocalNotes({ getItem: () => '{"not":"array"}' }).error,
    ).toContain('unreadable');
    expect(
      saveLocalNotes([{ referenceId: 'R1' }], {
        setItem: () => {
          throw new Error('QuotaExceeded');
        },
      }).ok,
    ).toBe(false);
    expect(
      clearLocalNotes({
        removeItem: () => {
          throw new Error('Blocked');
        },
      }).ok,
    ).toBe(false);
  });
});
