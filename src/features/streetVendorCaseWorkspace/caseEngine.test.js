import { describe, it, expect } from 'vitest';
import {
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_CATALOG_VERSION,
  LAST_VERIFIED_DATE,
  SUPPORTED_WORKSPACE_LANGUAGES,
  SAMPLE_SCENARIOS,
  VERIFIED_SOURCES,
  UI_COPY,
} from './catalog.js';
import {
  detectCaseReviewFlags,
  buildCaseAssessment,
  buildMaskedExportPayload,
  buildPlainTextCaseSummary,
  createEmptyCaseRecord,
} from './caseEngine.js';
import {
  maskIdentityRef,
  maskBankAccount,
  maskIfsc,
  maskUpi,
  maskPhone,
  maskEmail,
  maskSensitiveText,
  isSafeHttpUrl,
} from './privacy.js';

function getScenarioRecord(id) {
  const found = SAMPLE_SCENARIOS.find((s) => s.id === id);
  if (!found) throw new Error(`Missing scenario ${id}`);
  return structuredClone(found.record);
}

describe('Street Vendor Case Workspace — core domain tests (#5480)', () => {
  it('flags missing survey entries when absent or missing both date and register ID', () => {
    const missingRecord = getScenarioRecord('missing_survey');
    const flags = detectCaseReviewFlags(missingRecord, { referenceDate: '2026-12-25' });
    expect(flags.map((f) => f.code)).toContain('missing_survey_entry');

    const recordedWithoutIds = {
      ...createEmptyCaseRecord(),
      surveyRecorded: true,
      surveyDate: '',
      surveyId: '',
    };
    expect(
      detectCaseReviewFlags(recordedWithoutIds, { referenceDate: '2026-12-25' }).map((f) => f.code)
    ).toContain('missing_survey_entry');
  });

  it('flags duplicate or overlapping certificates without invalidating either record', () => {
    const dupRecord = getScenarioRecord('duplicate_certificates');
    const flags = detectCaseReviewFlags(dupRecord, { referenceDate: '2026-12-25' });
    const dupFlag = flags.find((f) => f.code === 'duplicate_certificate');
    expect(dupFlag).toBeTruthy();
    expect(dupFlag.detail.toLowerCase()).toContain('reconciliation');
    expect(dupFlag.detail.toLowerCase()).not.toContain('invalid');

    // Distinct cert numbers with differing categories also trigger reconciliation flag
    const diffCategory = {
      ...createEmptyCaseRecord(),
      surveyRecorded: true,
      surveyDate: '2024-01-10',
      certificateRecords: [
        { id: 'c1', certificateNo: 'COV-1', category: 'stationary', zone: 'Zone A' },
        { id: 'c2', certificateNo: 'COV-2', category: 'mobile', zone: 'Zone A' },
      ],
    };
    expect(
      detectCaseReviewFlags(diffCategory, { referenceDate: '2026-12-25' }).map((f) => f.code)
    ).toContain('duplicate_certificate');
  });

  it('flags vending zone revisions across survey, certificate, and current notice', () => {
    const zoneRecord = getScenarioRecord('zone_revision');
    const flags = detectCaseReviewFlags(zoneRecord, { referenceDate: '2026-12-25' });
    expect(flags.map((f) => f.code)).toContain('zone_revision');
    expect(flags.map((f) => f.code)).toContain('relocation_notice_logged');
  });

  it('flags renewal delays past target window and clears delay when written response exists', () => {
    const delayRecord = getScenarioRecord('renewal_delay');
    const flags = detectCaseReviewFlags(delayRecord, { referenceDate: '2026-12-25' });
    expect(flags.map((f) => f.code)).toContain('renewal_delay');

    // Add a written authority response and extend expiry date so renewal_delay clears
    const respondedRecord = {
      ...delayRecord,
      certificateRecords: delayRecord.certificateRecords.map((c) => ({
        ...c,
        expiryDate: '2027-10-24',
      })),
      timelineEvents: [
        ...delayRecord.timelineEvents,
        {
          id: 'resp-1',
          date: '2026-11-10',
          type: 'authority_response',
          authority: 'East TVC',
          referenceNo: 'ACK-99',
          summary: 'Written status reply issued.',
        },
      ],
    };
    const clearedFlags = detectCaseReviewFlags(respondedRecord, { referenceDate: '2026-12-25' });
    expect(clearedFlags.map((f) => f.code)).not.toContain('renewal_delay');
  });

  it('flags changed committee jurisdiction between survey and current notice', () => {
    const jurisRecord = getScenarioRecord('jurisdiction_change');
    const flags = detectCaseReviewFlags(jurisRecord, { referenceDate: '2026-12-25' });
    const flag = flags.find((f) => f.code === 'changed_committee_jurisdiction');
    expect(flag).toBeTruthy();
    expect(flag.detail).toContain('Old Town Panchayat TVC');
    expect(flag.detail).toContain('Expanded Corporation West TVC');
  });

  it('separates statutory process guidance from local implementation notices', () => {
    const assessment = buildCaseAssessment(getScenarioRecord('zone_revision'), {
      referenceDate: '2026-12-25',
    });
    expect(assessment.statutoryGuidance.length).toBeGreaterThanOrEqual(4);
    expect(assessment.statutoryGuidance.every((s) => s.layer === 'statutory_process')).toBe(true);
    expect(assessment.localImplementationNotices.length).toBeGreaterThanOrEqual(4);
    expect(
      assessment.localImplementationNotices.every((n) => n.layer === 'local_implementation')
    ).toBe(true);
  });

  it('never determines vending entitlement or declares a relocation invalid', () => {
    for (const scenario of SAMPLE_SCENARIOS) {
      const text = buildPlainTextCaseSummary(scenario.record, {
        referenceDate: '2026-12-25',
        language: 'en',
      }).toLowerCase();
      expect(text).toContain('does not determine vending entitlement');
      expect(text).not.toContain('unlawful relocation');
      expect(text).not.toContain('eviction is illegal');
      expect(text).not.toContain('relocation is invalid');
      expect(text).not.toContain('you are entitled');
    }
  });

  it('masks identity and bank details in JSON and plain-text exports including free-text notes', () => {
    const raw = {
      ...getScenarioRecord('missing_survey'),
      identityRef: '1234 5678 9012',
      bankAccountRef: '98765432101234',
      ifscRef: 'SBIN0004321',
      upiRef: 'vendorname@okaxis',
      phoneRef: '9876543210',
      emailRef: 'vendor.private@example.com',
      caseNotes:
        'Call 9876543210, Aadhaar 1234 5678 9012, account 112233445566, IFSC HDFC0001234, UPI testuser@ybl.',
    };

    const payload = buildMaskedExportPayload(raw, { exportedAt: '2026-12-25T12:00:00Z' });
    const jsonStr = JSON.stringify(payload);
    const txtStr = buildPlainTextCaseSummary(raw, { exportedAt: '2026-12-25T12:00:00Z' });

    for (const sensitive of [
      '1234 5678 9012',
      '123456789012',
      '98765432101234',
      'SBIN0004321',
      'vendorname@okaxis',
      '9876543210',
      'vendor.private@example.com',
      '112233445566',
      'HDFC0001234',
      'testuser@ybl',
    ]) {
      expect(jsonStr).not.toContain(sensitive);
      expect(txtStr).not.toContain(sensitive);
    }

    expect(payload.maskedFields).toEqual(
      expect.arrayContaining([
        'identityRef',
        'bankAccountRef',
        'ifscRef',
        'upiRef',
        'phoneRef',
        'emailRef',
        'caseNotes',
      ])
    );

    // Direct helper checks
    expect(maskIdentityRef('1234 5678 9012')).toBe('XXXX-XXXX-9012');
    expect(maskIdentityRef('ABCDE1234F')).toBe('XXXXX1234X');
    expect(maskBankAccount('009911223344')).toBe('XXXXXXXX3344');
    expect(maskIfsc('SBIN0001234')).toBe('SBIN0XXXXXX');
    expect(maskUpi('asharma@okaxis')).toBe('a***@okaxis');
    expect(maskPhone('9876543210')).toBe('XXXXXX3210');
    expect(maskEmail('sample.vendor@example.org')).toBe('s***@example.org');
    expect(maskSensitiveText('IFSC SBIN0001234 ac 998877665544')).not.toContain('SBIN0001234');

    // Spaced/hyphenated bank account numbers and PII embedded in nested/surveyId fields
    const nestedRaw = {
      ...createEmptyCaseRecord(),
      surveyId: 'SRV-2021-3312 phone 9876543210',
      caseNotes: 'Grouped bank ac 1234 5678 9012 34 and 9876-5432-1098-76.',
      timelineEvents: [
        {
          id: 'ev-pii',
          date: '2026-12-20',
          type: 'official_update',
          authority: 'TVC Desk',
          referenceNo: 'REF-1',
          summary: 'Call 9123456789 or email private.user@example.org',
        },
      ],
    };
    const nestedPayload = buildMaskedExportPayload(nestedRaw, { exportedAt: '2026-12-25T12:00:00Z' });
    const nestedJson = JSON.stringify(nestedPayload);
    expect(nestedPayload.caseRecord.surveyId).toContain('SRV-2021-3312');
    expect(nestedJson).not.toContain('9876543210');
    expect(nestedJson).not.toContain('1234 5678 9012 34');
    expect(nestedJson).not.toContain('9876-5432-1098-76');
    expect(nestedJson).not.toContain('9123456789');
    expect(nestedJson).not.toContain('private.user@example.org');
    expect(nestedPayload.maskedFields).toEqual(
      expect.arrayContaining(['surveyId', 'caseNotes', 'timelineEvents[0].summary'])
    );
  });

  it('includes verified safe source links and complete date/version metadata', () => {
    expect(WORKSPACE_SCHEMA_VERSION).toBeTruthy();
    expect(WORKSPACE_CATALOG_VERSION).toBeTruthy();
    expect(LAST_VERIFIED_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(VERIFIED_SOURCES.length).toBeGreaterThanOrEqual(5);

    for (const src of VERIFIED_SOURCES) {
      expect(isSafeHttpUrl(src.url)).toBe(true);
      expect(src.url.startsWith('https://')).toBe(true);
      expect(src.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(src.version).toBe(WORKSPACE_CATALOG_VERSION);
      expect(src.verificationStatus).toBe('verified');
    }
  });

  it('provides complete UI copy across all supported languages', () => {
    const requiredKeys = Object.keys(UI_COPY.en);
    for (const lang of SUPPORTED_WORKSPACE_LANGUAGES) {
      expect(UI_COPY[lang]).toBeTruthy();
      for (const key of requiredKeys) {
        expect(UI_COPY[lang][key]).toBeTruthy();
      }
    }
  });
});
