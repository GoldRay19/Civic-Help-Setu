import { describe, expect, it } from 'vitest';
import {
  assertRoleAllowed,
  canPerform,
  csvEscape,
  detectPolicyViolations,
  findForbiddenKeys,
  redactSensitiveText,
  sanitizeCitizenObservationPayload,
  sanitizeOutdatedReportPayload,
} from './privacy.js';

describe('municipalParkClosureTracker privacy & safety guards (#5511)', () => {
  it('blocks children images, sensitive park security details, and breach/misappropriation inferences', () => {
    expect(
      detectPolicyViolations('Attached photo of children near the swings.'),
    ).toContain('children_image_disallowed');
    expect(
      detectPolicyViolations('CCTV blind spot near gate and guard patrol timing 11pm.'),
    ).toContain('sensitive_security_detail_disallowed');
    expect(
      detectPolicyViolations('Delay proves contractor breach and misappropriation of funds.'),
    ).toContain('prohibited_breach_or_misappropriation_inference');

    expect(
      findForbiddenKeys({
        childrenPhoto: 'x.jpg',
        reporterName: 'Asha',
        alarmPin: '1234',
        contractorBreach: true,
      }),
    ).toEqual(['childrenPhoto', 'reporterName', 'alarmPin', 'contractorBreach']);
  });

  it('redacts reporter identities, PII, exact GPS coordinates, and residential flat numbers', () => {
    const res = redactSensitiveText(
      'Reported by: Ramesh Verma, contact 9876543210, email ramesh@example.org, Flat No. B-402 near 12.9762, 77.5929.',
    );
    expect(res.text).not.toContain('Ramesh Verma');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('ramesh@example.org');
    expect(res.text).not.toContain('12.9762, 77.5929');
    expect(res.text).not.toContain('B-402');
    expect(res.text).toContain('[IDENTITY_WITHHELD]');
    expect(res.text).toContain('[REDACTED_PHONE]');
    expect(res.text).toContain('[REDACTED_PRECISE_COORDS]');
  });

  it('rejects citizen observations containing children images or security details and preserves privacy-safe ones', () => {
    const blockedChildImg = sanitizeCitizenObservationPayload({
      parkId: 'park-cubbon-west',
      amenity: 'children_play_area',
      observedDate: '2026-12-26',
      safeLocationNote: 'Children Play Area South Gate',
      summary: 'Uploaded photo of children testing the slide surface.',
    });
    expect(blockedChildImg.valid).toBe(false);

    const blockedSecurity = sanitizeCitizenObservationPayload({
      parkId: 'park-cubbon-west',
      amenity: 'park_lighting',
      observedDate: '2026-12-26',
      safeLocationNote: 'East Gate Perimeter',
      summary: 'Padlock code 4419 broken and CCTV blind spot exposed.',
    });
    expect(blockedSecurity.valid).toBe(false);

    const allowed = sanitizeCitizenObservationPayload({
      parkId: 'park-cubbon-west',
      amenity: 'accessible_ramp_and_pathway',
      observedDate: '2026-12-26',
      safeLocationNote: 'Bal Bhavan Gate Ramp (Reported by: Kavita Rao)',
      summary: 'Tactile ramp kerb tile is loose; call 9876543210 for info.',
    });
    expect(allowed.valid).toBe(true);
    expect(allowed.sanitized.reporterAlias).toBe('Community Contributor (Identity Withheld)');
    expect(allowed.sanitized.safeLocationNote).not.toContain('Kavita Rao');
    expect(allowed.sanitized.summary).not.toContain('9876543210');
  });

  it('rejects outdated reports inferring contractor breach and neutralizes CSV formula injection', () => {
    const rejected = sanitizeOutdatedReportPayload({
      parkId: 'park-joggers-bandra',
      category: 'reopening_date_revised',
      summary: 'Contractor breach suspected on walking track',
      details: 'Schedule variance proves misappropriation by vendor.',
    });
    expect(rejected.valid).toBe(false);

    expect(csvEscape('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(csvEscape('+cmd')).toBe('"\'+cmd"');
    expect(canPerform('public_viewer', 'run_ingestion_batch')).toBe(false);
    expect(() => assertRoleAllowed('public_viewer', 'verify_outdated_report')).toThrow();
  });
});
