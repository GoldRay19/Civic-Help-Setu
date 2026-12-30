import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_OPTIONS } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildPreparationPacket,
  evaluateSourceFreshness,
  filterSourcesCatalog,
  getAllowedLocalBodies,
  parseIsoDay,
  resolveRoutingPlan,
  validateCorrectionInputs,
  validateGrievanceInputs,
} from './engine.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  safeShareableOfficialUrl,
  sanitizePublicSummaryRecord,
} from './privacy.js';

describe('catalog integrity and official URL validation', () => {
  it('contains only allowlisted HTTPS official URLs with required metadata', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      expect(safeOfficialHttpsUrl(src.url)).toBeTruthy();
      expect(src.title).toBeTruthy();
      expect(src.authority).toBeTruthy();
      expect(src.geography).toBeTruthy();
      expect(src.ruleVersion).toBeTruthy();
      expect(Number.isFinite(parseIsoDay(src.lastVerifiedDate))).toBe(true);
    });
  });

  it('rejects insecure, credentialed, spoofed, and malformed URLs and strips query/hash', () => {
    expect(safeOfficialHttpsUrl('http://cpcb.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeOfficialHttpsUrl('https://cpcb.gov.in.evil.example/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@cpcb.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://cpcb.gov.in:8443/')).toBeNull();
    expect(safeOfficialHttpsUrl('not-a-url')).toBeNull();
    expect(safeShareableOfficialUrl('https://cpcb.gov.in/air-quality-standard/?token=secret#frag')).toBe(
      'https://cpcb.gov.in/air-quality-standard/'
    );
  });
});

describe('source freshness evaluation and edge cases', () => {
  const base = {
    id: 'test-src',
    title: 'Test Authority',
    authority: 'Test Board',
    geography: 'All India',
    url: 'https://cpcb.gov.in/',
    publishedDate: '2026-01-10',
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'v1',
    status: 'active',
  };

  it('marks recent valid sources as active and allows clickable link', () => {
    const result = evaluateSourceFreshness(base, '2026-12-29');
    expect(result.status).toBe('active');
    expect(result.linkAllowed).toBe(true);
    expect(result.ageDays).toBe(1);
  });

  it('marks sources older than 180 days as stale and guards exact boundary and invalid maxAgeDays', () => {
    const atBoundary = evaluateSourceFreshness(
      { ...base, lastVerifiedDate: '2026-07-02' },
      '2026-12-29'
    );
    expect(atBoundary.ageDays).toBe(180);
    expect(atBoundary.status).toBe('active');
    expect(atBoundary.requiresReverification).toBe(false);

    const pastBoundary = evaluateSourceFreshness(
      { ...base, lastVerifiedDate: '2026-07-01' },
      '2026-12-29'
    );
    expect(pastBoundary.ageDays).toBe(181);
    expect(pastBoundary.status).toBe('stale');
    expect(pastBoundary.linkAllowed).toBe(true);
    expect(pastBoundary.requiresReverification).toBe(true);

    const invalidOverride = evaluateSourceFreshness(base, '2026-12-29', { maxAgeDays: -5 });
    expect(invalidOverride.status).toBe('active');
  });

  it('strips query parameters and fragments from hydrated displayUrl and shareableUrl', () => {
    const filtered = filterSourcesCatalog(
      [{ ...base, url: 'https://cpcb.gov.in/air-quality-standard/?token=secret#frag' }],
      { referenceDate: '2026-12-29' }
    );
    expect(filtered[0].displayUrl).toBe('https://cpcb.gov.in/air-quality-standard/');
    expect(filtered[0].shareableUrl).toBe('https://cpcb.gov.in/air-quality-standard/');
  });

  it('withholds links for conflicting, expired, unverified, unavailable, and invalid entries', () => {
    expect(evaluateSourceFreshness(base, '2026-12-28', { conflictingIds: ['test-src'] }).linkAllowed).toBe(false);
    expect(evaluateSourceFreshness({ ...base, status: 'conflicting' }, '2026-12-28').status).toBe('conflicting');
    expect(evaluateSourceFreshness({ ...base, expiresOn: '2026-12-01' }, '2026-12-28').status).toBe('expired');
    expect(evaluateSourceFreshness({ ...base, status: 'unverified' }, '2026-12-28').linkAllowed).toBe(false);
    expect(evaluateSourceFreshness(null, '2026-12-28').status).toBe('unavailable');
    expect(evaluateSourceFreshness({ ...base, url: 'https://fake.example/' }, '2026-12-28').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-02-01' }, '2026-12-28').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, publishedDate: '2026-12-30' }, '2026-12-28').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-02-30' }, '2026-12-28').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, expiresOn: '2026-02-30' }, '2026-12-28').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, expiresOn: '2026-02-30' }, '2026-12-28').linkAllowed).toBe(false);
    expect(evaluateSourceFreshness({ ...base, expiresOn: '2025-12-31' }, '2026-12-28').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, title: '   ' }, '2026-12-28').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, status: 'draft' }, '2026-12-28').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, status: 'draft' }, '2026-12-28').linkAllowed).toBe(false);
  });
});

describe('multi-authority jurisdiction routing', () => {
  it('short-circuits immediate danger and unsure safety checks to emergency 112 guidance', () => {
    const urgent = resolveRoutingPlan({ urgency: 'immediate_danger' }, { referenceDate: '2026-12-28' });
    expect(urgent.routeState).toBe('urgent');
    expect(urgent.emergencyNumber).toBe('112');
    expect(urgent.steps[0].id).toBe('mha-112');

    const unsure = resolveRoutingPlan({ urgency: 'unsure' }, { referenceDate: '2026-12-28' });
    expect(unsure.routeState).toBe('urgent');
  });

  it('routes Delhi + MCD with DPCC, MCD, and CAQM NCR overlay', () => {
    const plan = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'delhi',
        localBodyId: 'delhi_mcd',
        categoryId: 'construction_dust',
        stageId: 'preparing',
      },
      { referenceDate: '2026-12-28' }
    );
    const ids = plan.steps.map((s) => s.id);
    expect(plan.routeState).toBe('active');
    expect(plan.ncrApplied).toBe(true);
    expect(ids).toContain('mcd-grievance');
    expect(ids).toContain('caqm-ncr');
    expect(ids).toContain('dpcc-main');
    expect(ids).toContain('cpcb-main');
  });

  it('applies BMC Mumbai rules ONLY when Mumbai BMC is selected in Maharashtra', () => {
    const mumbai = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'maharashtra',
        localBodyId: 'mumbai_bmc',
        categoryId: 'construction_dust',
        stageId: 'preparing',
      },
      { referenceDate: '2026-12-28' }
    );
    expect(mumbai.steps.map((s) => s.id)).toContain('bmc-complaints');
    expect(mumbai.steps.map((s) => s.id)).toContain('bmc-dust-guidelines');
    expect(mumbai.steps.map((s) => s.id)).not.toContain('caqm-ncr');

    const otherCity = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'maharashtra',
        localBodyId: 'other_municipal',
        categoryId: 'construction_dust',
        stageId: 'preparing',
      },
      { referenceDate: '2026-12-28' }
    );
    expect(otherCity.routeState).toBe('partial');
    expect(otherCity.steps.map((s) => s.id)).not.toContain('bmc-complaints');
    expect(otherCity.steps.map((s) => s.id)).toContain('district-directory-fallback');
    expect(otherCity.steps.map((s) => s.id)).toContain('mpcb-main');
  });

  it('downgrades route to unavailable when the state board entry is missing from custom catalog', () => {
    const trimmedSources = OFFICIAL_SOURCES.filter((s) => s.id !== 'gpcb-main');
    const plan = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'gujarat',
        categoryId: 'industrial_emission',
        stageId: 'preparing',
      },
      { referenceDate: '2026-12-29', sources: trimmedSources }
    );
    expect(plan.routeState).toBe('unavailable');
    expect(plan.steps.map((s) => s.id)).toContain('india-gov-directory');
  });

  it('applies CAQM to UP and Haryana only when user confirms NCR zone', () => {
    const upNonNcr = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'uttar_pradesh',
        ncrZone: false,
        categoryId: 'industrial_emission',
        stageId: 'preparing',
      },
      { referenceDate: '2026-12-28' }
    );
    expect(upNonNcr.ncrApplied).toBe(false);
    expect(upNonNcr.steps.map((s) => s.id)).toContain('uppcb-main');
    expect(upNonNcr.steps.map((s) => s.id)).not.toContain('caqm-ncr');

    const upNcr = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'uttar_pradesh',
        ncrZone: true,
        categoryId: 'industrial_emission',
        stageId: 'delayed_no_action',
      },
      { referenceDate: '2026-12-28' }
    );
    expect(upNcr.ncrApplied).toBe(true);
    expect(upNcr.steps.map((s) => s.id)).toContain('caqm-ncr');
    expect(upNcr.steps.map((s) => s.id)).toContain('cpgrams-portal');

    const hrNcr = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'haryana',
        ncrZone: true,
        categoryId: 'agricultural_residue',
        stageId: 'appeal_escalation',
      },
      { referenceDate: '2026-12-28' }
    );
    expect(hrNcr.steps.map((s) => s.id)).toContain('hspcb-main');
    expect(hrNcr.steps.map((s) => s.id)).toContain('district-directory-fallback');
    expect(hrNcr.steps.map((s) => s.id)).toContain('caqm-ncr');
    expect(hrNcr.steps.map((s) => s.id)).toContain('air-act-1981');

    const rjNonNcr = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'rajasthan',
        ncrZone: false,
        categoryId: 'industrial_emission',
        stageId: 'preparing',
      },
      { referenceDate: '2026-12-29' }
    );
    expect(rjNonNcr.routeState).toBe('active');
    expect(rjNonNcr.ncrApplied).toBe(false);
    expect(rjNonNcr.steps.map((s) => s.id)).toContain('rspcb-main');
    expect(rjNonNcr.steps.map((s) => s.id)).not.toContain('caqm-ncr');

    const rjNcr = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'rajasthan',
        ncrZone: true,
        categoryId: 'vehicular_smoke',
        stageId: 'preparing',
      },
      { referenceDate: '2026-12-29' }
    );
    expect(rjNcr.ncrApplied).toBe(true);
    expect(rjNcr.steps.map((s) => s.id)).toContain('rspcb-main');
    expect(rjNcr.steps.map((s) => s.id)).toContain('district-directory-fallback');
    expect(rjNcr.steps.map((s) => s.id)).toContain('caqm-ncr');
  });

  it('includes district-tier authority guidance in routing and source catalog filters', () => {
    const districtSources = filterSourcesCatalog(OFFICIAL_SOURCES, {
      tier: 'district',
      referenceDate: '2026-12-29',
    });
    expect(districtSources.length).toBeGreaterThanOrEqual(1);
    expect(districtSources[0].id).toBe('district-directory-fallback');

    const ruralPlan = resolveRoutingPlan(
      {
        urgency: 'no_immediate_danger',
        stateId: 'gujarat',
        localBodyId: 'rural_panchayat',
        categoryId: 'construction_dust',
        stageId: 'preparing',
      },
      { referenceDate: '2026-12-29' }
    );
    expect(ruralPlan.steps.map((s) => s.id)).toContain('district-directory-fallback');
  });

  it('supports Tamil Nadu, Karnataka + BBMP, West Bengal, Gujarat, and unlisted state fallback', () => {
    const tn = resolveRoutingPlan(
      { urgency: 'no_immediate_danger', stateId: 'tamil_nadu', categoryId: 'industrial_emission', stageId: 'preparing' },
      { referenceDate: '2026-12-28' }
    );
    expect(tn.steps.map((s) => s.id)).toContain('tnpcb-main');
    expect(tn.steps.map((s) => s.id)).toContain('tnpcb-helpdesk');

    const ka = resolveRoutingPlan(
      { urgency: 'no_immediate_danger', stateId: 'karnataka', localBodyId: 'bengaluru_bbmp', categoryId: 'open_waste_burning', stageId: 'preparing' },
      { referenceDate: '2026-12-28' }
    );
    expect(ka.steps.map((s) => s.id)).toContain('kspcb-main');
    expect(ka.steps.map((s) => s.id)).toContain('bbmp-portal');

    const fallback = resolveRoutingPlan(
      { urgency: 'no_immediate_danger', stateId: 'other_unknown', categoryId: 'industrial_emission', stageId: 'preparing' },
      { referenceDate: '2026-12-28' }
    );
    expect(fallback.routeState).toBe('unavailable');
    expect(fallback.steps.map((s) => s.id)).toContain('india-gov-directory');
    expect(fallback.steps.map((s) => s.id)).toContain('cpcb-main');

    const missingStateEntry = resolveRoutingPlan(
      { urgency: 'no_immediate_danger', stateId: 'gujarat', categoryId: 'industrial_emission', stageId: 'preparing' },
      {
        referenceDate: '2026-12-28',
        sources: OFFICIAL_SOURCES.filter((src) => src.id !== 'gpcb-main'),
      }
    );
    expect(missingStateEntry.routeState).toBe('unavailable');
  });

  it('flags conflicting route state and withholds the conflicting link', () => {
    const plan = resolveRoutingPlan(
      { urgency: 'no_immediate_danger', stateId: 'gujarat', categoryId: 'industrial_emission', stageId: 'preparing' },
      { referenceDate: '2026-12-28', conflictingIds: ['gpcb-main'] }
    );
    expect(plan.routeState).toBe('conflicting');
    const gpcb = plan.steps.find((s) => s.id === 'gpcb-main');
    expect(gpcb.freshness.status).toBe('conflicting');
    expect(gpcb.displayUrl).toBeNull();
  });

  it('rejects local body options belonging to a different state', () => {
    expect(getAllowedLocalBodies('tamil_nadu').map((l) => l.id)).not.toContain('mumbai_bmc');
    const validation = validateGrievanceInputs({
      urgency: 'no_immediate_danger',
      stateId: 'tamil_nadu',
      localBodyId: 'mumbai_bmc',
      categoryId: 'industrial_emission',
      stageId: 'preparing',
    });
    expect(validation.errors.localBodyId).toBeTruthy();
    expect(STATE_OPTIONS.length).toBeGreaterThanOrEqual(9);
  });
});

describe('privacy detection, redaction, and public-view isolation', () => {
  const dirtyText =
    'Aadhaar 1234 5678 9012, PAN ABCDE1234F, email test@example.com, phone +91 9876543210, IFSC SBIN0001234, account no 998877665544, passport A1234567, otp: 445566, Bearer secret.token.123';

  it('detects and redacts sensitive identifiers and credentials', () => {
    const findings = detectSensitiveData(dirtyText);
    expect(findings.length).toBeGreaterThanOrEqual(6);

    const redacted = redactSensitiveText(dirtyText);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('A1234567');
    expect(redacted).not.toContain('445566');
    expect(redacted).not.toContain('secret.token.123');

    const groupedPhone = redactSensitiveText(
      'Call +91 987 654 3210, 987-654-3210, or 09876543210'
    );
    expect(groupedPhone).not.toContain('987 654 3210');
    expect(groupedPhone).not.toContain('987-654-3210');
    expect(groupedPhone).not.toContain('09876543210');
    expect(groupedPhone).toContain('[REDACTED_PHONE]');

    const upiAndBank = redactSensitiveText(
      'Pay citizen@okaxis or user@upi, bank account no: 1234 5678 9012 34, email user@sbi.co.in'
    );
    expect(upiAndBank).toContain('[REDACTED_UPI_ID]');
    expect(upiAndBank).toContain('[REDACTED_BANK_ACCOUNT]');
    expect(upiAndBank).toContain('[REDACTED_EMAIL]');
    expect(upiAndBank).not.toContain('citizen@okaxis');
    expect(upiAndBank).not.toContain('user@upi');
    expect(upiAndBank).not.toContain('1234 5678 9012 34');
    expect(upiAndBank).not.toContain('user@sbi.co.in');

    const upiPhoneAndBank = redactSensitiveText(
      'Pay via 9876543210@ybl or rahul.sharma@okaxis, account no: 9988 7766 55'
    );
    expect(upiPhoneAndBank).not.toContain('9876543210@ybl');
    expect(upiPhoneAndBank).not.toContain('rahul.sharma@okaxis');
    expect(upiPhoneAndBank).not.toContain('9988 7766 55');
    expect(upiPhoneAndBank).toContain('[REDACTED_UPI_ID]');
    expect(upiPhoneAndBank).toContain('[REDACTED_BANK_ACCOUNT]');
  });

  it('keeps packets redacted and strips all PII/free-text/reference IDs from public previews', () => {
    const values = {
      urgency: 'no_immediate_danger',
      stateId: 'west_bengal',
      categoryId: 'industrial_emission',
      stageId: 'submitted_pending',
      generalArea: 'Near test@example.com lane',
      referenceId: 'WB-PRIVATE-9876543210',
      factualSummary: 'Owner called from 9876543210 with Aadhaar 1234 5678 9012',
    };
    const plan = resolveRoutingPlan(values, { referenceDate: '2026-12-28' });
    const packet = buildPreparationPacket(values, {}, plan);
    expect(packet).toContain('PRIVACY NOTICE');
    expect(packet).not.toContain('test@example.com');
    expect(packet).not.toContain('9876543210');
    expect(packet).not.toContain('1234 5678 9012');

    const serializedPublic = JSON.stringify(plan.publicViewPreview);
    expect(serializedPublic).not.toContain('test@example.com');
    expect(serializedPublic).not.toContain('WB-PRIVATE');
    expect(serializedPublic).not.toContain('9876543210');
    expect(plan.publicViewPreview.personalIdentifiersIncluded).toBe(false);
    expect(plan.publicViewPreview.freeTextSummaryIncluded).toBe(false);
    expect(plan.publicViewPreview.rawReferenceIdIncluded).toBe(false);
    expect(plan.publicViewPreview.sensitiveContentBlocked).toBe(true);
  });

  it('redacts accidental PII inside source-correction drafts and validates empty inputs', () => {
    expect(validateCorrectionInputs({ sourceId: '', notes: '   ' }).isValid).toBe(false);
    expect(validateCorrectionInputs({ sourceId: 'cpcb-main', notes: '' }).isValid).toBe(true);
    expect(validateCorrectionInputs({ sourceId: '', notes: 'Moved URL' }).isValid).toBe(true);

    const draft = buildCorrectionReportDraft({
      sourceId: 'cpcb-main',
      issueType: 'broken_link',
      notes: 'Link broken, email me at citizen@example.com or 9876543210',
      referenceDate: '2026-12-28',
    });
    expect(draft.redactedFindings.length).toBeGreaterThanOrEqual(2);
    expect(draft.text).not.toContain('citizen@example.com');
    expect(draft.text).not.toContain('9876543210');
    expect(draft.text).toContain('https://cpcb.gov.in/');
  });

  it('returns empty array when source filter matches nothing', () => {
    expect(filterSourcesCatalog(OFFICIAL_SOURCES, { query: 'zz-nonexistent-board' })).toEqual([]);
    expect(
      sanitizePublicSummaryRecord({ stateLabel: 'Gujarat', referenceDate: 'bad-date' }).referenceDate
    ).toBe('unspecified');
    expect(
      sanitizePublicSummaryRecord({ stateLabel: 'Gujarat user@example.com' }).jurisdiction
    ).not.toContain('user@example.com');
  });
});