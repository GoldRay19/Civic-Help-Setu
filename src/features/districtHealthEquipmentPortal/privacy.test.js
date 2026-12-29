import { describe, it, expect } from 'vitest';
import {
  PERMISSIONS,
  ROLES,
  assertPermission,
  buildSafeExportBundle,
  canTransitionReview,
  csvSafeCell,
  findForbiddenSensitiveKeys,
  hasPermission,
  isOfficialHealthPortalUrl,
  redactPatientAndPiiText,
} from './privacy.js';
import { OUT_OF_SCOPE_NOTICE } from './schemas.js';

describe('districtHealthEquipmentPortal privacy & permission boundaries (#5609)', () => {
  it('detects patient data keys and redacts patient IDs, clinician names, phones, and diagnoses', () => {
    const keys = findForbiddenSensitiveKeys({
      facility: 'District Hospital',
      nested: { abhaId: '14-1234-5678-9012', mrn: 'MRN-9988', diagnosis: 'Fever' },
    });
    expect(keys).toEqual(['nested.abhaId', 'nested.mrn', 'nested.diagnosis']);

    const redacted = redactPatientAndPiiText(
      'Patient: Ramesh Patil UHID-445512 phone 9876543210 email ramesh@example.org Diagnosis: Viral pneumonia',
    );
    expect(redacted.hadSensitiveContent).toBe(true);
    expect(redacted.sanitizedText).not.toContain('Ramesh Patil');
    expect(redacted.sanitizedText).not.toContain('445512');
    expect(redacted.sanitizedText).not.toContain('9876543210');
    expect(redacted.sanitizedText).not.toContain('ramesh@example.org');
    expect(redacted.sanitizedText).not.toContain('Viral pneumonia');
  });

  it('enforces official HTTPS health portal URLs and neutralizes CSV formula injection', () => {
    expect(isOfficialHealthPortalUrl('https://arogya.maharashtra.gov.in/notice')).toBe(true);
    expect(isOfficialHealthPortalUrl('https://karunadu.karnataka.gov.in/hfw/')).toBe(true);
    expect(isOfficialHealthPortalUrl('http://arogya.maharashtra.gov.in/notice')).toBe(false);
    expect(isOfficialHealthPortalUrl('https://random-clinic.example.com/status')).toBe(false);
    expect(isOfficialHealthPortalUrl('javascript:alert(1)')).toBe(false);

    expect(csvSafeCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(csvSafeCell('+1234')).toBe("'+1234");
  });

  it('enforces RBAC permission boundaries across viewer, contributor, reviewer, and editor roles', () => {
    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.READ_PUBLIC_INVENTORY)).toBe(true);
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

  it('preserves disclaimers, strips patient keys, and restricts unverified public exports by role', () => {
    expect(() =>
      buildSafeExportBundle({
        officialRecords: [{ id: 'eq-1', patientName: 'Hidden' }],
        publicSubmissions: [{ id: 'sub-1', summary: 'Note' }],
        includePublicSubmissions: true,
        role: ROLES.PUBLIC_VIEWER,
      }),
    ).toThrow(/Permission denied/);

    const bundle = buildSafeExportBundle({
      officialRecords: [{ id: 'eq-1', patientName: 'Should Strip', mrn: '123' }],
      derivedIndicators: [{ equipmentId: 'eq-1', readiness: 1 }],
      role: ROLES.PUBLIC_VIEWER,
    });
    expect(bundle.disclaimer).toBe(OUT_OF_SCOPE_NOTICE);
    expect(bundle.officialRecords[0].patientName).toBeUndefined();
    expect(bundle.officialRecords[0].mrn).toBeUndefined();
    expect(bundle.derivedIndicators[0].isOfficialFact).toBe(false);
    expect(bundle.publicSubmissions).toBeUndefined();
  });
});
