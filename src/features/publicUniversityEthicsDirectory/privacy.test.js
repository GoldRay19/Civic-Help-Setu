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
  isOfficialInstitutionalUrl,
  normalizeRole,
  redactSensitiveAndProtocolText,
  validatePublicProcessContact,
} from './privacy.js';
import { DATA_LAYERS, OUT_OF_SCOPE_NOTICE } from './schemas.js';

describe('publicUniversityEthicsDirectory privacy & permission boundaries (#5612)', () => {
  it('blocks participant & confidential protocol keys and redacts sensitive identifiers in free text', () => {
    const keys = findForbiddenSensitiveKeys({
      committee: 'SPPU-IEC',
      nested: {
        participantName: 'Hidden Person',
        mrn: 'MRN-4411',
        protocolFullText: 'Secret trial steps',
        signedConsentForm: 'base64...',
      },
    });
    expect(keys).toEqual([
      'nested.participantName',
      'nested.mrn',
      'nested.protocolFullText',
      'nested.signedConsentForm',
    ]);

    const redacted = redactSensitiveAndProtocolText(
      'Participant: Meera Nair PARTICIPANT-8821 phone 9876543210 email meera@example.com confidential protocol: Phase 2 dosage',
    );
    expect(redacted.hadSensitiveContent).toBe(true);
    expect(redacted.sanitizedText).not.toContain('Meera Nair');
    expect(redacted.sanitizedText).not.toContain('8821');
    expect(redacted.sanitizedText).not.toContain('9876543210');
    expect(redacted.sanitizedText).not.toContain('meera@example.com');
    expect(redacted.sanitizedText).not.toContain('Phase 2 dosage');
  });

  it('validates official institutional URLs, institutional contacts, and CSV formula escaping', () => {
    expect(isOfficialInstitutionalUrl('https://www.unipune.ac.in/ethics')).toBe(true);
    expect(isOfficialInstitutionalUrl('https://naitik.gov.in/')).toBe(true);
    expect(isOfficialInstitutionalUrl('https://www.du.ac.in/research')).toBe(true);
    expect(isOfficialInstitutionalUrl('http://www.unipune.ac.in/ethics')).toBe(false);
    expect(isOfficialInstitutionalUrl('https://random-blog.example.com/ethics')).toBe(false);
    expect(isOfficialInstitutionalUrl('javascript:alert(1)')).toBe(false);

    expect(
      validatePublicProcessContact({
        deskTitle: 'IEC Secretariat',
        deskEmail: 'iec-office@unipune.ac.in',
        inquiryPortalUrl: 'https://www.unipune.ac.in/',
      }).valid,
    ).toBe(true);
    expect(
      validatePublicProcessContact({
        deskTitle: 'IEC Secretariat',
        deskEmail: 'personal.coordinator@gmail.com',
      }).valid,
    ).toBe(false);
    expect(
      validatePublicProcessContact({
        deskTitle: 'IEC Secretariat',
        officePhone: '+91 9876543210',
      }).valid,
    ).toBe(false);

    expect(csvSafeCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(csvSafeCell('+1234')).toBe("'+1234");
    expect(csvSafeCell('-SUM(A1:A2)')).toBe("'-SUM(A1:A2)");
  });

  it('enforces RBAC permission boundaries and fails closed on unknown roles', () => {
    expect(normalizeRole('super_admin_unknown')).toBe(ROLES.PUBLIC_VIEWER);
    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.READ_PUBLIC_DIRECTORY)).toBe(true);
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

  it('preserves disclaimers and strips participant keys on export', () => {
    expect(() =>
      buildSafeExportBundle({
        officialRecords: [{ committeeId: 'c1', participantName: 'Hidden' }],
        publicSubmissions: [{ id: 's1', summary: 'Public note' }],
        includePublicSubmissions: true,
        role: ROLES.REVIEWER,
      }),
    ).toThrow(/Permission denied/);

    const bundle = buildSafeExportBundle({
      officialRecords: [{ committeeId: 'c1', participantName: 'Strip Me', mrn: '999' }],
      derivedIndicators: [{ committeeId: 'c1', daysSinceLastVerification: 9 }],
      role: ROLES.PUBLIC_VIEWER,
    });
    expect(bundle.disclaimer).toBe(OUT_OF_SCOPE_NOTICE);
    expect(bundle.officialRecords[0].participantName).toBeUndefined();
    expect(bundle.officialRecords[0].mrn).toBeUndefined();
    expect(bundle.derivedIndicators[0].isOfficialFact).toBe(false);
    expect(bundle.dataLayersIncluded).toEqual([DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED]);
    expect(bundle.publicSubmissions).toBeUndefined();
  });
});
