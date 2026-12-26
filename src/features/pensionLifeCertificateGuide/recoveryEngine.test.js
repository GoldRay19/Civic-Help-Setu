import { describe, it, expect, beforeEach } from 'vitest';
import {
  ADMINISTRATION_CATEGORIES,
  ADMINISTRATION_PROCESS_COMPARISON,
  DECEASED_PENSIONER_GUIDANCE,
  NON_INFERENCE_NOTICE,
  PENSION_PATHWAYS,
  SUBMISSION_CHANNELS,
} from './catalog.js';
import {
  buildPrintableSummary,
  checkVerificationStaleness,
  createSubmissionRecord,
  detectForbiddenSensitiveData,
  diagnoseFailureScenario,
  filterPathways,
  getChannelsForPathway,
  getEscalationGuidanceForPathway,
  isValidIsoDate,
} from './recoveryEngine.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

beforeEach(() => {
  clearGuideState();
});

describe('catalog provenance and non-inference contracts', () => {
  it('distinguishes central, state, and employer-administered pension categories without misattributing DoPPW to employer trusts', () => {
    const ids = ADMINISTRATION_CATEGORIES.map((c) => c.id);
    expect(ids).toEqual(['central', 'state', 'employer']);
    expect(ADMINISTRATION_PROCESS_COMPARISON.map((r) => r.categoryId)).toEqual([
      'central',
      'state',
      'employer',
    ]);
    ids.forEach((id) => {
      expect(filterPathways({ administrationCategory: id }).length).toBeGreaterThan(0);
    });

    const employerTrust = PENSION_PATHWAYS.find((p) => p.id === 'employer_trust_corporate');
    expect(employerTrust.sourceUrl).not.toContain('doppw.gov.in');
    expect(employerTrust.escalationRoute.escalationUrl).not.toContain('pgportal.gov.in/pension');

    const epfo = PENSION_PATHWAYS.find((p) => p.id === 'employer_epfo_eps95');
    expect(epfo.escalationRoute.escalationUrl).toBe('https://epfigms.gov.in/');
  });

  it('includes issuing authority, applicable period, valid source URL, and last-verified date on every pathway and channel', () => {
    [...PENSION_PATHWAYS, ...SUBMISSION_CHANNELS].forEach((entry) => {
      expect(entry.issuingAuthority.length).toBeGreaterThan(5);
      expect(entry.applicablePeriod.length).toBeGreaterThan(5);
      expect(safeHttpUrl(entry.sourceUrl)).toMatch(/^https?:\/\//);
      expect(isValidIsoDate(entry.lastVerifiedDate)).toBe(true);
    });
  });

  it('includes officially documented assisted-service alternatives including IPPB, PSB Alliance, and CSC', () => {
    const assisted = SUBMISSION_CHANNELS.filter((ch) => ch.isAssistedService);
    expect(assisted.length).toBeGreaterThanOrEqual(5);
    expect(assisted.some((ch) => ch.id === 'ippb_doorstep_dlc')).toBe(true);
    expect(assisted.some((ch) => ch.id === 'psb_alliance_doorstep')).toBe(true);
    expect(assisted.some((ch) => ch.id === 'csc_assisted_centre')).toBe(true);
    expect(assisted.some((ch) => ch.id === 'physical_bank_treasury_form')).toBe(true);
  });

  it('does not promise uninterrupted payment or infer eligibility', () => {
    expect(NON_INFERENCE_NOTICE.toLowerCase()).toContain('cannot guarantee uninterrupted');
    expect(NON_INFERENCE_NOTICE.toLowerCase()).toContain('does not determine pension eligibility');
    expect(DECEASED_PENSIONER_GUIDANCE.urgentWarning.toLowerCase()).toContain(
      'do not submit a life certificate',
    );
  });
});

describe('sensitive data and biometric rejection', () => {
  it.each([
    ['aadhaar_number', 'Aadhaar 1234 5678 9012'],
    ['aadhaar_number', 'VID 1234 5678 9012 3456'],
    ['pan_number', 'ABCDE1234F'],
    ['phone_number', '9876543210'],
    ['otp_pin_or_password', 'My OTP is 445566'],
    ['otp_pin_or_password', 'Do not log OTPs or PINs'],
    ['otp_pin_or_password', 'PIN code 1234'],
    ['bank_login_details', 'bank login details shared'],
    ['bank_login_details', 'net banking password'],
    ['bank_login_details', 'UPI PIN 9012 and CIF 99887766'],
    ['bank_login_details', 'SPARSH login password entered'],
    ['biometric_data', 'fingerprint scan base64 payload'],
    ['biometric_data', 'iris template attached'],
    ['biometric_data', 'RD service xml pid block'],
    ['biometric_data', 'data:image/png;base64,abc'],
  ])('blocks %s sample: %s', (expectedReason, sample) => {
    const check = detectForbiddenSensitiveData(sample);
    expect(check.blocked).toBe(true);
    expect(check.reasons).toContain(expectedReason);
  });

  it('allows safe acknowledgement references and plain failure descriptions', () => {
    const check = detectForbiddenSensitiveData({
      acknowledgementRef: 'DLC-2026-REF-408',
      failureMessage: 'Camera lighting timeout; booked IPPB doorstep visit.',
    });
    expect(check.blocked).toBe(false);
    expect(check.reasons).toEqual([]);
  });

  it('refuses to create submission records containing secrets or biometrics', () => {
    const result = createSubmissionRecord({
      submissionDate: '2026-11-12',
      pathwayId: 'central_civil',
      channelId: 'jeevan_pramaan_face_auth',
      acknowledgementRef: 'REF-101',
      failureMessage: 'Entered OTP and bank password after timeout',
    });
    expect(result.ok).toBe(false);
    expect(result.record).toBeNull();
    expect(result.errors.join(' ')).toMatch(/Never store Aadhaar biometrics, OTPs, PINs/i);
  });
});

describe('five required recovery scenarios', () => {
  it('1. handles failed authentication with assisted fallback channels and mismatch flagging', () => {
    const diagnosis = diagnoseFailureScenario({
      failureMessage: 'Face recognition failed due to backlight timeout',
    });
    expect(diagnosis.scenarioId).toBe('failed_authentication');
    expect(diagnosis.isDeceasedCase).toBe(false);
    expect(diagnosis.recommendedChannels.some((c) => c.id === 'ippb_doorstep_dlc')).toBe(true);
    expect(diagnosis.recommendedChannels.some((c) => c.id === 'psb_alliance_doorstep')).toBe(true);

    const created = createSubmissionRecord({
      submissionDate: '2026-11-10',
      pathwayId: 'central_civil',
      channelId: 'jeevan_pramaan_face_auth',
      acknowledgementRef: 'ATTEMPT-01',
      failureMessage: 'Face authentication lighting error',
    });
    expect(created.ok).toBe(true);
    expect(created.record.biometricDataStored).toBe(false);
    expect(created.record.paymentGuaranteed).toBe(false);
    expect(created.record.eligibilityInferred).toBe(false);
    expect(created.record.channelPathwayMismatch).toBe(false);

    const mismatch = createSubmissionRecord({
      submissionDate: '2026-11-10',
      pathwayId: 'employer_trust_corporate',
      channelId: 'sparsh_portal_and_service_centre',
      acknowledgementRef: 'ATTEMPT-02',
      failureMessage: 'Wrong portal attempted for corporate trust',
    });
    expect(mismatch.ok).toBe(true);
    expect(mismatch.record.channelPathwayMismatch).toBe(true);
  });

  it('2. handles offline submission and preserves physical receipt metadata', () => {
    const diagnosis = diagnoseFailureScenario({
      failureMessage: 'Submitted paper form at bank counter with stamped slip while offline',
      submittedOffline: true,
    });
    expect(diagnosis.scenarioId).toBe('offline_submission');

    const created = createSubmissionRecord({
      submissionDate: '2026-11-15',
      pathwayId: 'state_treasury',
      channelId: 'physical_bank_treasury_form',
      acknowledgementRef: 'SLIP-88-NOV',
      failureMessage: 'No internet; retained stamped counter receipt',
      isOffline: true,
    });
    expect(created.ok).toBe(true);
    expect(created.record.isOffline).toBe(true);
    expect(created.record.administrationCategory).toBe('state');
  });

  it('3. handles delayed status sync with authority-specific escalation guidance and non-guarantee boundary', () => {
    const diagnosis = diagnoseFailureScenario({
      failureMessage: 'Pramaan ID received but bank portal status is still pending after 5 days',
    });
    expect(diagnosis.scenarioId).toBe('delayed_status_sync');
    expect(diagnosis.doNotPromiseNote.toLowerCase()).toContain('does not guarantee uninterrupted');
    expect(diagnosis.escalationNote).toContain('CPENGRAMS');
    expect(diagnosis.escalationNote).toContain('EPFiGMS');

    const epfoEscalation = getEscalationGuidanceForPathway('employer_epfo_eps95', 'delayed_status_sync');
    expect(epfoEscalation.isDeceasedCase).toBe(false);
    expect(epfoEscalation.officialPortal).toBe('https://epfigms.gov.in/');
  });

  it('4. handles pension authority changes such as bank-to-SPARSH migration', () => {
    const diagnosis = diagnoseFailureScenario({
      failureMessage: 'Migrated to SPARSH and legacy bank rejected the certificate',
      authorityChanged: true,
    });
    expect(diagnosis.scenarioId).toBe('pension_authority_change');

    const created = createSubmissionRecord({
      submissionDate: '2026-11-18',
      pathwayId: 'central_defence_sparsh',
      channelId: 'sparsh_portal_and_service_centre',
      acknowledgementRef: 'MIG-REF-22',
      failureMessage: 'Wrong PDA selected after SPARSH migration',
      authorityChanged: true,
      previousAuthority: 'Legacy Bank Branch',
      currentAuthority: 'SPARSH PCDA Prayagraj',
    });
    expect(created.ok).toBe(true);
    expect(created.record.authorityChanged).toBe(true);
    expect(created.record.previousAuthority).toBe('Legacy Bank Branch');
    expect(created.record.currentAuthority).toBe('SPARSH PCDA Prayagraj');
  });

  it('5. routes deceased-pensioner cases to separate death-notification guidance', () => {
    const diagnosis = diagnoseFailureScenario({
      failureMessage: 'Pensioner passed away last week; family checking next steps',
    });
    expect(diagnosis.scenarioId).toBe('deceased_pensioner');
    expect(diagnosis.isDeceasedCase).toBe(true);
    expect(diagnosis.summary.toLowerCase()).toContain('never be submitted');

    const deceasedEscalation = getEscalationGuidanceForPathway('central_civil', 'deceased_pensioner');
    expect(deceasedEscalation.isDeceasedCase).toBe(true);
    expect(deceasedEscalation.levels[0]).toContain('Stop any life-certificate');

    const created = createSubmissionRecord({
      submissionDate: '2026-11-20',
      pathwayId: 'employer_epfo_eps95',
      channelId: 'physical_bank_treasury_form',
      failureCategory: 'deceased_pensioner',
      failureMessage: 'Written death notification submitted to office',
      isDeceasedCase: true,
    });
    expect(created.ok).toBe(true);
    expect(created.record.isDeceasedCase).toBe(true);

    const summary = buildPrintableSummary({
      pathway: PENSION_PATHWAYS[3],
      diagnosis,
      records: [created.record],
      checkedSteps: { confirm_not_deceased_case: true },
    });
    expect(summary).toContain('SEPARATE GUIDANCE — DECEASED-PENSIONER CASE');
    expect(summary).toContain('Do not submit a life certificate');
    expect(summary).toContain('NOT a life-certificate renewal');
    expect(summary).toContain('Documented Fallback / Assisted Channels');
  });
});

describe('helpers, summary defense-in-depth, and storage scrubbing', () => {
  it('checks staleness accurately', () => {
    expect(checkVerificationStaleness('2026-12-26', '2026-12-26').isStale).toBe(false);
    expect(checkVerificationStaleness('2024-01-01', '2026-12-26').isStale).toBe(true);
    expect(checkVerificationStaleness('invalid', '2026-12-26').isStale).toBe(true);
  });

  it('filters pathways by authority and search text and retrieves channels', () => {
    expect(filterPathways({ search: 'PCDA' })).toHaveLength(1);
    expect(filterPathways({ search: 'SPARSH' }).map((p) => p.id)).toContain(
      'central_defence_sparsh',
    );
    expect(filterPathways({ administrationCategory: 'employer' })).toHaveLength(2);
    expect(getChannelsForPathway('employer_trust_corporate').map((c) => c.id)).toContain(
      'employer_trust_hr_desk',
    );
  });

  it('redacts sensitive data in printable summary even if passed unvalidated records', () => {
    const summary = buildPrintableSummary({
      pathway: PENSION_PATHWAYS[0],
      diagnosis: diagnoseFailureScenario({ scenarioId: 'failed_authentication' }),
      records: [
        {
          submissionDate: '2026-11-10',
          channelLabel: 'Face Auth',
          acknowledgementRef: 'REF-1',
          failureCategory: 'failed_authentication',
          failureMessage: 'My Aadhaar 1234 5678 9012 and OTP 999999',
        },
      ],
    });
    expect(summary).toContain('[REDACTED — SENSITIVE DATA REMOVED]');
    expect(summary).not.toContain('1234 5678 9012');
  });

  it('scrubs forbidden biometric/credential records and sanitizes tampered localStorage entries', () => {
    saveGuideState({
      largeText: true,
      records: [
        {
          id: 'safe-1',
          submissionDate: '2026-11-10',
          acknowledgementRef: 'REF-SAFE',
          failureMessage: '<script>alert(1)</script>Timeout',
          sourceUrl: 'javascript:alert(1)',
        },
        {
          id: 'bad-1',
          submissionDate: '2026-11-10',
          acknowledgementRef: 'REF-BAD',
          failureMessage: 'My Aadhaar 1234 5678 9012 and OTP 999999',
        },
      ],
      checkedSteps: { confirm_authority_category: true },
    });
    const loaded = loadGuideState();
    expect(loaded.largeText).toBe(true);
    expect(loaded.records).toHaveLength(1);
    expect(loaded.records[0].id).toBe('safe-1');
    expect(loaded.records[0].failureMessage).toBe('Timeout');
    expect(loaded.records[0].sourceUrl).toBe('');
    expect(loaded.records[0].biometricDataStored).toBe(false);
  });
});
