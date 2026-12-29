import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  ROLES,
  assertPermission,
  buildSafeExportBundle,
  canTransitionReview,
  csvSafeCell,
  findForbiddenSensitiveKeys,
  hasPermission,
  isOfficialGovernmentUrl,
  normalizeRole,
  redactResidentAndSensitiveText,
  validatePublicEnquiryDesk,
} from './privacy.js';
import { DATA_LAYERS, OUT_OF_SCOPE_NOTICE } from './schemas.js';

describe('districtShelterHomeClosureTracker privacy & permission boundaries (#5614)', () => {
  it('blocks resident identity keys and redacts resident names, IDs, Aadhaar, phones, and emails', () => {
    const keys = findForbiddenSensitiveKeys({
      homeName: 'Rohini Shelter',
      nested: {
        residentName: 'Ramesh Kumar',
        inmateId: 'INM-902',
        caseFileNumber: 'CWC-441',
        aadhaarNumber: '123456789012',
      },
    });
    expect(keys).toEqual([
      'nested.residentName',
      'nested.inmateId',
      'nested.caseFileNumber',
      'nested.aadhaarNumber',
    ]);

    const redacted = redactResidentAndSensitiveText(
      'Resident: Sunita Devi INMATE-4402 phone 9876543210 Aadhaar 1234 5678 9012 email sunita@example.com needs ramp access.',
    );
    expect(redacted.hadSensitiveContent).toBe(true);
    expect(redacted.sanitizedText).not.toContain('Sunita Devi');
    expect(redacted.sanitizedText).not.toContain('4402');
    expect(redacted.sanitizedText).not.toContain('9876543210');
    expect(redacted.sanitizedText).not.toContain('5678');
    expect(redacted.sanitizedText).not.toContain('sunita@example.com');
  });

  it('validates official .gov.in/.nic.in URLs, public enquiry desks, and formula-safe CSV cells', () => {
    expect(isOfficialGovernmentUrl('https://delhi.gov.in/dusib-shelter-monitoring')).toBe(true);
    expect(isOfficialGovernmentUrl('https://chennai.nic.in/social-welfare')).toBe(true);
    expect(isOfficialGovernmentUrl('http://delhi.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://random-blog.example.com/shelter')).toBe(false);
    expect(isOfficialGovernmentUrl('javascript:alert(1)')).toBe(false);

    expect(
      validatePublicEnquiryDesk({
        deskTitle: 'DUSIB North-West Shelter Control Desk',
        deskEmail: 'nw-shelter-desk@delhi.gov.in',
        portalUrl: 'https://delhi.gov.in/',
      }).valid,
    ).toBe(true);
    expect(
      validatePublicEnquiryDesk({
        deskTitle: 'Desk',
        deskEmail: 'warden.personal@gmail.com',
      }).valid,
    ).toBe(false);
    expect(
      validatePublicEnquiryDesk({
        deskTitle: 'Desk',
        officePhone: '+91 9876543210',
      }).valid,
    ).toBe(false);

    expect(csvSafeCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(csvSafeCell('+1234')).toBe("'+1234");
    expect(csvSafeCell('-SUM(A1:A2)')).toBe("'-SUM(A1:A2)");
  });

  it('enforces RBAC permission boundaries and fails closed on unknown roles', () => {
    expect(normalizeRole('root_super_admin')).toBe(ROLES.PUBLIC_VIEWER);
    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.READ_PUBLIC_TRACKER)).toBe(true);
    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.VIEW_MODERATION_QUEUE)).toBe(false);
    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.RUN_INGESTION_BATCH)).toBe(false);
    expect(() =>
      assertPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.RUN_INGESTION_BATCH),
    ).toThrow(/Permission denied/);

    expect(canTransitionReview(ROLES.PUBLIC_VIEWER, 'queued', 'under_review')).toBe(false);
    expect(canTransitionReview(ROLES.CONTRIBUTOR, 'queued', 'under_review')).toBe(false);
    expect(canTransitionReview(ROLES.REVIEWER, 'queued', 'under_review')).toBe(true);
    expect(canTransitionReview(ROLES.REVIEWER, 'under_review', 'verified_for_update')).toBe(true);
    expect(canTransitionReview(ROLES.REVIEWER, 'verified_for_update', 'resolved_applied')).toBe(
      false,
    );
    expect(canTransitionReview(ROLES.EDITOR, 'verified_for_update', 'resolved_applied')).toBe(true);
  });

  it('preserves disclaimers and strips resident keys on export while guarding unverified exports', () => {
    expect(() =>
      buildSafeExportBundle({
        officialRecords: [{ recommendationId: 'r1', residentName: 'Hidden' }],
        publicSubmissions: [{ id: 's1', summary: 'Public tip' }],
        includePublicSubmissions: true,
        role: ROLES.REVIEWER,
      }),
    ).toThrow(/Permission denied/);

    const bundle = buildSafeExportBundle({
      officialRecords: [{ recommendationId: 'r1', residentName: 'Strip Me', inmateId: 'INM-1' }],
      derivedIndicators: [{ recommendationId: 'r1', daysSinceIssued: 15 }],
      role: ROLES.PUBLIC_VIEWER,
    });
    expect(bundle.disclaimer).toBe(OUT_OF_SCOPE_NOTICE);
    expect(bundle.officialRecords[0].residentName).toBeUndefined();
    expect(bundle.officialRecords[0].inmateId).toBeUndefined();
    expect(bundle.derivedIndicators[0].isOfficialFact).toBe(false);
    expect(bundle.derivedIndicators[0].doesNotCertifySafety).toBe(true);
    expect(bundle.dataLayersIncluded).toEqual([DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED]);
    expect(bundle.publicSubmissions).toBeUndefined();
  });
});
