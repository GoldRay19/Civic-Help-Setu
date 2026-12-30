import { describe, it, expect } from 'vitest';
import { OFFICIAL_SOURCES, PROCEDURES } from './catalog.js';
import {
  isValidIsoDate,
  validateGuideDataset,
  validateOfficialSource,
  validateProcedureRecord,
  validateSourceReviewDraft,
} from './schema.js';
import {
  detectProhibitedPersonalData,
  maskReferenceCode,
  redactUserText,
  safeOfficialUrl,
} from './privacy.js';

describe('schoolEmergencyReunificationGuide schema & privacy', () => {
  it('validates the full catalog dataset cleanly with no broken source links', () => {
    const result = validateGuideDataset({
      sources: OFFICIAL_SOURCES,
      procedures: PROCEDURES,
    });
    expect(result.sourceErrors).toEqual([]);
    expect(result.procedureErrors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('contains zero phone numbers, emails, or student IDs in published catalog data', () => {
    const serialized = JSON.stringify({ OFFICIAL_SOURCES, PROCEDURES });
    expect(/\b[6-9]\d{9}\b/.test(serialized)).toBe(false);
    expect(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(serialized)).toBe(false);
    expect(/\b(?:STU|APAAR|SCHID)-[A-Z0-9-]{3,}\b/i.test(serialized)).toBe(false);
  });

  it('validates strict calendar ISO dates and rejects invalid URLs', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);

    expect(
      validateOfficialSource({
        id: 'bad',
        title: 'Bad Source',
        url: 'javascript:alert(1)',
        jurisdiction: 'National',
        lastVerifiedAt: '2026-12-30',
        dataKind: 'official_reference',
      }).valid,
    ).toBe(false);

    expect(safeOfficialUrl('https://www.ndma.gov.in/path?token=secret#frag')).toBe(
      'https://www.ndma.gov.in/path',
    );
    expect(safeOfficialUrl('data:text/html,<script>alert(1)</script>')).toBe('');
  });

  it('redacts child names, school IDs, guardian phone numbers, and circular codes', () => {
    const sample =
      'Child name: Aarav Sharma, Student ID: STU-2026-9941, School code: SCH-4421, guardian phone 9876543210, email parent@example.org';
    const detection = detectProhibitedPersonalData(sample);
    expect(detection.changed).toBe(true);
    expect(detection.categories).toContain('child or guardian name');
    expect(detection.categories).toContain('student or school ID');
    expect(detection.categories).toContain('guardian or personal phone number');
    expect(detection.redacted).not.toContain('Aarav Sharma');
    expect(detection.redacted).not.toContain('STU-2026-9941');
    expect(detection.redacted).not.toContain('9876543210');
    expect(detection.redacted).not.toContain('parent@example.org');

    expect(redactUserText('<b>Check gate</b> roll no: 123456')).toBe(
      'Check gate [REDACTED_SCHOOL_ID]',
    );
    expect(maskReferenceCode('DEO-2026-0412')).toBe('••••0412');
    expect(maskReferenceCode('99')).toBe('••••');
  });

  it('validates procedure record requirements and review workflow inline errors', () => {
    expect(
      validateProcedureRecord(
        { id: 'x', title: 'Missing links', stateId: 'odisha', districtId: 'balasore' },
        new Set(),
      ).valid,
    ).toBe(false);

    const invalidReview = validateSourceReviewDraft({
      procedureId: '',
      reviewerRole: '',
      finding: '',
      observedDate: '2026-13-45',
      evidenceUrl: 'javascript:void(0)',
      summary: 'short',
      proposedAction: 'short',
      privacyConfirmed: false,
    });
    expect(invalidReview.valid).toBe(false);
    expect(invalidReview.fieldErrors.procedureId).toBeTruthy();
    expect(invalidReview.fieldErrors.reviewerRole).toBeTruthy();
    expect(invalidReview.fieldErrors.finding).toBeTruthy();
    expect(invalidReview.fieldErrors.observedDate).toBeTruthy();
    expect(invalidReview.fieldErrors.evidenceUrl).toBeTruthy();
    expect(invalidReview.fieldErrors.summary).toBeTruthy();
    expect(invalidReview.fieldErrors.proposedAction).toBeTruthy();
    expect(invalidReview.fieldErrors.privacyConfirmed).toBeTruthy();
  });
});
