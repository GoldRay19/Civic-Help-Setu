import { describe, expect, it } from 'vitest';
import {
  FACILITY_CORRECTION_STATUSES,
  transitionFacilityCorrection,
  validateFacilityCorrectionReport,
  validateFacilityCorrectionReview,
} from './communityFacilityCorrectionService.js';

const validReport = {
  facilityId: 'sample-civic-hall-01',
  facilityName: 'Sample Civic Hall',
  correctionType: 'incorrect_hours',
  jurisdiction: { state: 'Karnataka', district: 'Sample district' },
  listedInformation: 'Listed hours: 9:00–17:00',
  proposedInformation: 'Please review the opening hours.',
  description: 'The posted public notice appears to show different opening hours.',
  referenceUrl: 'https://example.gov.in/public-notice',
  referenceAuthority: 'Sample municipal authority',
  referenceDate: '2026-04-15',
};

describe('community facility correction domain (#2854)', () => {
  it('normalizes a report and marks user-provided sources unverified', () => {
    const result = validateFacilityCorrectionReport(validReport);
    expect(result.valid).toBe(true);
    expect(result.value.reference).toMatchObject({
      url: 'https://example.gov.in/public-notice',
      issuingAuthority: 'Sample municipal authority',
      publicationDate: '2026-04-15',
      verificationState: 'user_supplied_unverified',
    });
    expect(FACILITY_CORRECTION_STATUSES.verified_pending_catalog_update).toMatch(/listing update pending/i);
  });

  it('rejects malformed dates, unsafe URLs, oversize text and sensitive details', () => {
    expect(validateFacilityCorrectionReport({ ...validReport, referenceDate: '2026-02-30' }).valid).toBe(false);
    expect(validateFacilityCorrectionReport({ ...validReport, referenceDate: 20260415 }).valid).toBe(false);
    expect(validateFacilityCorrectionReport({ ...validReport, referenceUrl: 'https://example.gov.in/?token=secret' }).valid).toBe(false);
    expect(validateFacilityCorrectionReport({ ...validReport, description: '9'.repeat(1300) }).valid).toBe(false);
    expect(validateFacilityCorrectionReport({ ...validReport, description: 'Please call 9876543210 for the new hours.' }).errors.join(' ')).toMatch(/private contact details/i);
  });

  it('requires moderator reasons and valid expected revisions', () => {
    const validReview = {
      reportId: 'a'.repeat(64),
      action: 'verify',
      expectedRevision: 1,
      reason: 'Matched the official facility notice.',
      verifiedSource: {
        url: 'https://municipality.example.gov.in/facility-notice',
        issuingAuthority: 'Sample Municipal Authority',
        publicationDate: '2026-04-15',
      },
    };
    expect(validateFacilityCorrectionReview(validReview).valid).toBe(true);
    expect(validateFacilityCorrectionReview({ ...validReview, reason: '' }).valid).toBe(false);
    expect(validateFacilityCorrectionReview({ ...validReview, expectedRevision: 0 }).valid).toBe(false);
    expect(validateFacilityCorrectionReview({ ...validReview, verifiedSource: undefined }).valid).toBe(false);
    expect(validateFacilityCorrectionReview({ ...validReview, verifiedSource: { ...validReview.verifiedSource, url: 'http://example.gov.in' } }).valid).toBe(false);
    expect(validateFacilityCorrectionReview({ ...validReview, verifiedSource: { ...validReview.verifiedSource, publicationDate: 20260415 } }).valid).toBe(false);
    expect(validateFacilityCorrectionReview({ ...validReview, verifiedSource: { ...validReview.verifiedSource, publicationDate: '' } }).value.verifiedSource.publicationDate).toBe(null);
  });

  it('allows only explicit review-state transitions and never auto-updates a listing', () => {
    expect(transitionFacilityCorrection('submitted', 'start_review').nextStatus).toBe('under_review');
    expect(transitionFacilityCorrection('under_review', 'verify').nextStatus).toBe('verified_pending_catalog_update');
    expect(transitionFacilityCorrection('verified_pending_catalog_update', 'reject').valid).toBe(false);
    expect(transitionFacilityCorrection('submitted', 'verify').valid).toBe(false);
  });
});
