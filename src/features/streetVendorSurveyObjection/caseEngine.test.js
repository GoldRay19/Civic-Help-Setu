import { describe, it, expect, beforeEach } from 'vitest';
import {
  CITY_TVC_DIRECTORY,
  EMPTY_CASE,
  EVIDENCE_CHECKLIST_GROUPS,
  getSourceFreshness,
  LOCAL_IMPLEMENTATION_CHECKPOINTS,
  searchCityTvcDirectory,
  SAMPLE_SCENARIOS,
  STATUTORY_GUIDANCE,
  VERIFIED_OFFICIAL_SOURCES,
  WORKSPACE_METADATA,
} from './catalog.js';
import {
  analyzeCaseRecords,
  buildMaskedExportPayload,
  buildMaskedSummaryText,
  clearCaseOffline,
  computeChecklistProgress,
  loadCaseOffline,
  saveCaseOffline,
  sortTimelineEntries,
  structuredCloneEmptyCase,
} from './caseEngine.js';
import {
  isSafeHttpUrl,
  maskBankAccountValue,
  maskEmailValue,
  maskIdentityValue,
  maskIfscValue,
  maskPhoneValue,
  redactSensitiveText,
} from './privacy.js';
import { getSvsoStrings, SVSO_LANGUAGES, SVSO_TRANSLATIONS } from './translations.js';

describe('Street Vendor Survey Objection & Renewal Case Engine (#5480)', () => {
  beforeEach(() => {
    clearCaseOffline();
  });

  it('flags missing survey entries (omission, missing date, missing reference)', () => {
    const sample = SAMPLE_SCENARIOS.find((s) => s.id === 'missing_survey');
    const result = analyzeCaseRecords(sample.data, '2026-12-25');

    expect(result.flagIds).toContain('missing_survey_entry');
    expect(result.recommendedGroups).toContain('omissions');
    expect(result.determinesEntitlement).toBe(false);
    expect(result.declaresRelocationInvalid).toBe(false);

    const missingDateOnly = analyzeCaseRecords({
      ...EMPTY_CASE,
      surveyDate: '',
      surveyReference: 'SRV-1',
      surveyEntryStatus: 'present',
    });
    expect(missingDateOnly.flagIds).toContain('missing_survey_entry');
    expect(missingDateOnly.flags[0].detail).toContain('survey date missing');
  });

  it('flags duplicate certificates and conflicting secondary certificate references', () => {
    const sample = SAMPLE_SCENARIOS.find((s) => s.id === 'duplicate_certificate');
    const result = analyzeCaseRecords(sample.data, '2026-12-25');

    expect(result.flagIds).toContain('duplicate_certificate');
    expect(result.recommendedGroups).toContain('incorrect_particulars');
    expect(result.flags.find((f) => f.id === 'duplicate_certificate').title).toContain(
      'Duplicate Certificate Reference',
    );

    const normalizedDup = analyzeCaseRecords({
      ...EMPTY_CASE,
      surveyDate: '2024-01-01',
      surveyReference: 'SRV-1',
      certificateNumber: 'cov emc 01',
      duplicateCertificateNumber: 'COVEMC01',
    });
    expect(normalizedDup.flagIds).toContain('duplicate_certificate');

    const distinctSecond = analyzeCaseRecords({
      ...EMPTY_CASE,
      surveyDate: '2024-01-01',
      surveyReference: 'SRV-1',
      certificateNumber: 'COV-001',
      duplicateCertificateNumber: 'COV-002',
    });
    expect(distinctSecond.flagIds).toContain('duplicate_certificate');
    expect(distinctSecond.flags.find((f) => f.id === 'duplicate_certificate').title).toContain(
      'Multiple Certificate References',
    );
  });

  it('flags vending zone revisions without declaring the revision or relocation invalid', () => {
    const sample = SAMPLE_SCENARIOS.find((s) => s.id === 'zone_revision');
    const result = analyzeCaseRecords(sample.data, '2026-12-25');

    expect(result.flagIds).toContain('zone_revision');
    expect(result.flagIds).toContain('relocation_notice_logged');
    expect(result.recommendedGroups).toContain('relocation_notices');
    expect(result.declaresRelocationInvalid).toBe(false);
    expect(result.flags.find((f) => f.id === 'zone_revision').detail).toContain(
      'does not declare a zone change or relocation invalid',
    );
  });

  it('flags recorded renewal delays without inferring an unsupported processing window', () => {
    const sample = SAMPLE_SCENARIOS.find((s) => s.id === 'renewal_delay');
    const result = analyzeCaseRecords(sample.data, '2026-12-25');

    expect(result.flagIds).toContain('renewal_delay');
    expect(result.renewalElapsedDays).toBe(71);
    expect(result.expiryDeltaDays).toBe(-25);

    const submittedPastWindow = analyzeCaseRecords(
      {
        ...EMPTY_CASE,
        surveyDate: '2022-01-01',
        surveyReference: 'SRV-2',
        certificateExpiryDate: '2027-06-01',
        renewalSubmittedDate: '2026-11-01',
        renewalStatus: 'submitted_pending',
      },
      '2026-12-25',
    );
    expect(submittedPastWindow.flagIds).not.toContain('renewal_delay');
    expect(submittedPastWindow.renewalElapsedDays).toBe(54);

    const explicitlyDelayed = analyzeCaseRecords(
      {
        ...EMPTY_CASE,
        renewalSubmittedDate: '2026-10-01',
        renewalStatus: 'delayed',
      },
      '2026-12-25',
    );
    expect(explicitlyDelayed.flagIds).toContain('renewal_delay');
    expect(
      explicitlyDelayed.flags.find((flag) => flag.id === 'renewal_delay').detail,
    ).toContain('not a deadline calculation');

    const malformedExpiry = analyzeCaseRecords(
      {
        ...EMPTY_CASE,
        certificateExpiryDate: '2026-02-31',
        renewalStatus: 'submitted_pending',
      },
      '2026-12-25',
    );
    expect(malformedExpiry.flagIds).not.toContain('renewal_delay');
    expect(malformedExpiry.expiryDeltaDays).toBeNull();

    const renewedCase = analyzeCaseRecords(
      {
        ...EMPTY_CASE,
        surveyDate: '2022-01-01',
        surveyReference: 'SRV-2',
        certificateExpiryDate: '2026-10-01',
        renewalStatus: 'renewed',
      },
      '2026-12-25',
    );
    expect(renewedCase.flagIds).not.toContain('renewal_delay');
  });

  it('flags changed committee jurisdiction and issuing authority mismatches', () => {
    const sample = SAMPLE_SCENARIOS.find((s) => s.id === 'changed_jurisdiction');
    const result = analyzeCaseRecords(sample.data, '2026-12-25');

    expect(result.flagIds).toContain('changed_committee_jurisdiction');
    expect(result.recommendedGroups).toContain('relocation_notices');
    expect(result.recommendedGroups).toContain('omissions');

    const implicitMismatch = analyzeCaseRecords({
      ...EMPTY_CASE,
      surveyDate: '2023-02-02',
      surveyReference: 'SRV-3',
      committeeChanged: false,
      originalIssuingAuthority: 'Old Town Vending Committee',
      currentCommitteeName: 'Merged Metro TVC Zone 2',
    });
    expect(implicitMismatch.flagIds).toContain('changed_committee_jurisdiction');
  });

  it('returns zero procedural flags for a complete, consistent non-disputed record', () => {
    const clean = analyzeCaseRecords(
      {
        ...EMPTY_CASE,
        surveyDate: '2024-04-10',
        surveyReference: 'SRV-OK-100',
        surveyEntryStatus: 'present',
        vendingZone: 'vending_zone',
        certificateNumber: 'COV-OK-100',
        certificateExpiryDate: '2028-04-09',
        renewalStatus: 'not_due',
        originalIssuingAuthority: 'City TVC',
        currentCommitteeName: 'City TVC',
      },
      '2026-12-25',
    );
    expect(clean.flags).toEqual([]);
  });

  it('masks identity and bank details in structured helpers, free text, JSON, and TXT exports', () => {
    expect(maskIdentityValue('4582 9103 7741')).toBe('XXXX-XXXX-7741');
    expect(maskBankAccountValue('391045672819')).toBe('****2819');
    expect(maskIfscValue('sbin0004321')).toBe('SBIN0XXXX21');
    expect(maskPhoneValue('9876501234')).toBe('XXXXXX34');
    expect(maskEmailValue('vendor.a@example.org')).toBe('v***@example.org');

    const freeText = redactSensitiveText(
      'Aadhaar 4582 9103 7741, PAN ABCDE1234F, A/c 391045672819, IFSC SBIN0004321, UPI vendor@okhdfcbank, mail a@example.org, tel 9876501234',
    );
    expect(freeText.text).not.toContain('4582 9103 7741');
    expect(freeText.text).not.toContain('ABCDE1234F');
    expect(freeText.text).not.toContain('391045672819');
    expect(freeText.text).not.toContain('SBIN0004321');
    expect(freeText.text).not.toContain('vendor@okhdfcbank');
    expect(freeText.text).not.toContain('a@example.org');
    expect(freeText.text).not.toContain('9876501234');
    expect(freeText.redactionCount).toBeGreaterThanOrEqual(6);

    const dupSample = SAMPLE_SCENARIOS.find((s) => s.id === 'duplicate_certificate');
    const jsonPayload = buildMaskedExportPayload(dupSample.data, 'hi', '2026-12-25');
    const jsonStr = JSON.stringify(jsonPayload);
    expect(jsonStr).not.toContain('ABCDE1234F');
    expect(jsonStr).not.toContain('50100234567890');
    expect(jsonStr).not.toContain('HDFC0001234');
    expect(jsonStr).not.toContain('9123456789');
    expect(jsonStr).not.toContain('vendor.b@okhdfcbank');
    expect(jsonPayload.metadata.maskedFieldsGuaranteed).toBe(true);
    expect(jsonPayload.metadata.language).toBe('hi');

    const txtSummary = buildMaskedSummaryText(dupSample.data, 'en', '2026-12-25');
    expect(txtSummary).not.toContain('ABCDE1234F');
    expect(txtSummary).not.toContain('50100234567890');
    expect(txtSummary).not.toContain('HDFC0001234');
    expect(txtSummary).toContain('does not determine vending entitlement');
    expect(txtSummary).toContain('STATUTORY PROCESS GUIDANCE');
    expect(txtSummary).toContain('LOCAL IMPLEMENTATION NOTICES');
    expect(txtSummary).toContain('VERIFIED OFFICIAL SOURCES');
    expect(txtSummary).toContain('last verified 2026-12-25');
    expect(txtSummary).not.toContain('Reference Window: 30 days');
  });

  it('keeps statutory guidance distinct from local checkpoints and includes verified source metadata', () => {
    expect(STATUTORY_GUIDANCE.length).toBeGreaterThan(0);
    expect(LOCAL_IMPLEMENTATION_CHECKPOINTS.length).toBeGreaterThan(0);
    STATUTORY_GUIDANCE.forEach((item) => expect(item.tier).toBe('statutory'));
    LOCAL_IMPLEMENTATION_CHECKPOINTS.forEach((item) => expect(item.tier).toBe('local'));

    expect(VERIFIED_OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(4);
    VERIFIED_OFFICIAL_SOURCES.forEach((src) => {
      expect(isSafeHttpUrl(src.url)).toBe(true);
      expect(src.url.startsWith('https://')).toBe(true);
      expect(src.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(src.version).toBeTruthy();
    });
    STATUTORY_GUIDANCE.forEach((item) => {
      expect(VERIFIED_OFFICIAL_SOURCES.some((source) => source.id === item.sourceId)).toBe(true);
    });
    expect(
      VERIFIED_OFFICIAL_SOURCES.find((source) => source.id === 'src-street-vendors-act-2014')
        .url,
    ).toBe('https://www.indiacode.nic.in/bitstream/123456789/19057/1/sv_act_2014.pdf');
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(WORKSPACE_METADATA.dataVersion).toMatch(/^\d{4}\.\d{2}\.\d+$/);
  });

  it('routes city directory searches only to sourced entries and labels the MCD help desk scope', () => {
    expect(searchCityTvcDirectory('Delhi')).toEqual(CITY_TVC_DIRECTORY);
    expect(searchCityTvcDirectory('MCD')).toHaveLength(1);
    expect(searchCityTvcDirectory('Pune')).toEqual([]);
    expect(CITY_TVC_DIRECTORY[0]).toMatchObject({
      city: 'Delhi',
      localAuthority: 'Municipal Corporation of Delhi (MCD)',
      directTvcContactStatus: 'not_published',
      phone: '155305',
      email: 'support-mcd@mcd.nic.in',
      lastVerifiedDate: '2026-12-25',
    });
    expect(CITY_TVC_DIRECTORY[0].coverage).toContain('MCD areas only');
  });

  it('flags an expired city contact source at the configured freshness boundary', () => {
    expect(getSourceFreshness('2026-12-25', '2027-03-24')).toBe('current');
    expect(getSourceFreshness('2026-12-25', '2027-03-25')).toBe('stale');
    expect(getSourceFreshness('unknown', '2027-03-25')).toBe('unverified');
    expect(getSourceFreshness('2027-03-26', '2027-03-25')).toBe('unverified');
  });

  it('keeps the official city source and dated grievance chronology in private exports', () => {
    const caseData = {
      ...EMPTY_CASE,
      timelineEntries: [
        {
          id: 'local-entry-1',
          date: '2026-12-20',
          type: 'objection_filing',
          authority: 'Local authority',
          reference: 'REF-1',
          status: 'submitted',
          followUpDate: '',
          notes: 'Acknowledgement recorded.',
        },
      ],
    };
    const payload = buildMaskedExportPayload(caseData, 'en', '2026-12-25');
    const mcdSource = payload.verifiedSources.find(
      (source) => source.id === 'src-mcd-street-vendor-portal',
    );
    const summary = buildMaskedSummaryText(caseData, 'en', '2026-12-25');

    expect(mcdSource).toMatchObject({
      url: 'https://mcdonline.nic.in/stvendor/web/citizen/info',
      lastVerifiedDate: '2026-12-25',
    });
    expect(summary).toContain('2026-12-20 | objection_filing | submitted');
    expect(summary).toContain('MCD Street Vendor Citizen Portal');
    expect(summary).toContain('Verified: 2026-12-25');
  });

  it('never declares vending entitlement or relocation invalidity in summary text', () => {
    SAMPLE_SCENARIOS.forEach((scenario) => {
      const txt = buildMaskedSummaryText(scenario.data, 'en', '2026-12-25').toLowerCase();
      expect(txt).not.toContain('relocation is invalid');
      expect(txt).not.toContain('eviction is illegal');
      expect(txt).not.toContain('void ab initio');
      expect(txt).not.toContain('you are entitled to vend');
    });
  });

  it('supports multilingual strings, checklist progress, timeline sorting, and offline persistence fallback', () => {
    const enKeys = Object.keys(SVSO_TRANSLATIONS.en).sort();
    SVSO_LANGUAGES.forEach((lang) => {
      const dict = getSvsoStrings(lang.code);
      expect(Object.keys(dict).sort()).toEqual(enKeys);
      expect(dict.title).toBeTruthy();
    });

    const sample = SAMPLE_SCENARIOS.find((s) => s.id === 'missing_survey');
    const progress = computeChecklistProgress(sample.data);
    expect(progress.completed).toBe(2);
    expect(progress.total).toBe(EVIDENCE_CHECKLIST_GROUPS[0].items.length);

    const sorted = sortTimelineEntries([
      { id: '1', date: '2026-01-01' },
      { id: '2', date: '' },
      { id: '3', date: '2026-12-01' },
    ]);
    expect(sorted.map((e) => e.id)).toEqual(['3', '1', '2']);

    saveCaseOffline(sample.data);
    const loaded = loadCaseOffline();
    expect(loaded.caseTitle).toBe(sample.data.caseTitle);

    clearCaseOffline();
    expect(loadCaseOffline()).toEqual(structuredCloneEmptyCase());
  });
});
