import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  DOCUMENT_CHECKLIST_ITEMS,
  JURISDICTION_CATALOG,
  NAVIGATOR_STAGES,
  SYNTHETIC_SAMPLE_CASES,
  VERSIONED_NOTICES,
  WARD_DIRECTORY,
} from './catalog.js';
import { detectSensitiveInfo } from './privacy.js';
import {
  createEmptyDraft,
  isValidIsoDate,
  normalizeDraftState,
  validateJurisdictionRecord,
  validateNoticeRecord,
  validateObjectionWindowInput,
  validateUserReferenceEntry,
  validateWardLink,
} from './schemas.js';

describe('catalog schema integrity & zero real PII', () => {
  it('validates every jurisdiction authority record in catalog.js', () => {
    expect(JURISDICTION_CATALOG.length).toBeGreaterThanOrEqual(7);
    const states = new Set(JURISDICTION_CATALOG.map((j) => j.state));
    expect(states.size).toBeGreaterThanOrEqual(7);
    for (const item of JURISDICTION_CATALOG) {
      const check = validateJurisdictionRecord(item);
      expect(check.errors, `Invalid authority ${item.id}`).toEqual([]);
      expect(check.valid).toBe(true);
    }
  });

  it('validates every ward-wise link entry and confirms authority references exist', () => {
    const authorityIds = new Set(JURISDICTION_CATALOG.map((j) => j.id));
    for (const ward of WARD_DIRECTORY) {
      const check = validateWardLink(ward);
      expect(check.errors, `Invalid ward ${ward.id}`).toEqual([]);
      expect(authorityIds.has(ward.authorityId)).toBe(true);
    }
  });

  it('validates every versioned notice record and supersededBy pointers', () => {
    const noticeIds = new Set(VERSIONED_NOTICES.map((n) => n.id));
    for (const notice of VERSIONED_NOTICES) {
      const check = validateNoticeRecord(notice);
      expect(check.errors, `Invalid notice ${notice.id}`).toEqual([]);
      if (notice.supersededBy) {
        expect(noticeIds.has(notice.supersededBy)).toBe(true);
      }
    }
  });

  it('keeps workflow stages and checklist items aligned with no real PII in catalog or samples', () => {
    const stageIds = new Set(NAVIGATOR_STAGES.map((s) => s.id));
    expect(stageIds.size).toBe(5);
    for (const doc of DOCUMENT_CHECKLIST_ITEMS) {
      expect(stageIds.has(doc.stageId)).toBe(true);
      expect(['commonly_required', 'conditional_optional']).toContain(doc.requirementLevel);
    }

    for (const sample of SYNTHETIC_SAMPLE_CASES) {
      expect(sample.isSyntheticSample).toBe(true);
      expect(sample.entrySource).toBe('user_entered');
      const combined = [sample.label, sample.projectKey, sample.referenceCode, sample.wardLabel, sample.eligibilityNote].join(' ');
      expect(detectSensitiveInfo(combined), `PII found in sample ${sample.id}`).toEqual([]);
    }
  });
});

describe('date and form validators', () => {
  it('accepts valid ISO dates and rejects impossible calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('rejects notice records with reversed dates or non-gov URLs', () => {
    const bad = validateNoticeRecord({
      id: 'n-bad',
      noticeSeriesId: 's-bad',
      versionNumber: 1,
      versionLabel: 'v1',
      title: 'Bad notice',
      state: 'Maharashtra',
      authorityId: 'mh-sra-mumbai',
      jurisdictionLabel: 'Sample',
      ruleTier: 'local_update',
      stageId: 'objection',
      publishedAt: '2026-12-10',
      effectiveAt: '2026-12-01',
      objectionDeadline: '2026-12-05',
      lastVerifiedAt: '2026-12-10',
      supersededBy: 'n-bad',
      sourceUrl: 'https://unofficial-blog.example.com/notice',
      summary: 'Test',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('validates objection window inputs strictly', () => {
    const bad = validateObjectionWindowInput({
      noticeDate: '2026-12-20',
      windowDays: 0,
      holidayBufferDays: 99,
      explicitDeadline: '2026-12-10',
      asOfDate: 'not-a-date',
    });
    expect(bad.valid).toBe(false);
    expect(bad.fieldErrors.windowDays).toBeTruthy();
    expect(bad.fieldErrors.holidayBufferDays).toBeTruthy();
    expect(bad.fieldErrors.explicitDeadline).toBeTruthy();
    expect(bad.fieldErrors.asOfDate).toBeTruthy();
  });

  it('validates user references, flags PII, and blocks non-government URLs', () => {
    const res = validateUserReferenceEntry({
      label: 'Check draft entry',
      recordType: 'draft_list',
      stageId: 'draft_list',
      eventDate: '2026-12-10',
      deadlineDate: '2026-12-01',
      noticeUrl: 'http://sra.gov.in/',
      eligibilityNote: 'Call 9876543210 or Aadhaar 1234 5678 9012',
    });
    expect(res.valid).toBe(false);
    expect(res.fieldErrors.deadlineDate).toBeTruthy();
    expect(res.fieldErrors.noticeUrl).toBeTruthy();
    expect(res.piiCategories).toContain('phone');
    expect(res.piiCategories).toContain('aadhaar_or_12digit_id');
    expect(res.sanitized.eligibilityNote).not.toContain('9876543210');
    expect(res.sanitized.eligibilityNote).not.toContain('1234 5678 9012');
    expect(res.sanitized.entrySource).toBe('user_entered');
  });

  it('recovers gracefully when draft schema version is mismatched or corrupt', () => {
    const recovered = normalizeDraftState({ schemaVersion: 99, checkedDocIds: ['x'] }, CATALOG_REFERENCE_DATE);
    expect(recovered.recovered).toBe(true);
    expect(recovered.draft).toEqual(createEmptyDraft(CATALOG_REFERENCE_DATE));
  });
});
