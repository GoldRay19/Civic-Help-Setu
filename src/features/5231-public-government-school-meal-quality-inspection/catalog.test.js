import { describe, it, expect } from 'vitest';
import {
  RECORD_TIERS,
  RECORD_TYPES,
  JURISDICTIONS,
  AUTHORITIES,
  DEFAULT_MILESTONES,
  INSPECTION_STATUSES,
  DEFAULT_SOURCE_URLS,
  REQUIRED_FIELDS,
  EVENT_TYPES,
  EVIDENCE_TYPES,
  MAX_EVIDENCE_SIZE,
  PUBLISHED_REGISTER_RECORDS,
  isValidIsoDate,
  generateStableId,
  validateInspectionDate,
  isAuthorityValidForJurisdiction,
  validateSourceUrl,
  detectSensitiveData,
  sanitizeText,
  redactRecordForPublic,
  VALID_INSPECTION_YEARS,
} from './catalog.js';

describe('School Meal Inspection Register - Catalog', () => {
  describe('RECORD_TIERS & RECORD_TYPES', () => {
    it('defines all four separated record tiers', () => {
      expect(RECORD_TIERS.OFFICIAL_PUBLIC).toBe('official_public');
      expect(RECORD_TIERS.EXPLANATORY_GUIDANCE).toBe('explanatory_guidance');
      expect(RECORD_TIERS.COMMUNITY_OBSERVATION).toBe('community_observation');
      expect(RECORD_TIERS.PRIVATE_NOTE).toBe('private_note');
    });

    it('defines inspection record types', () => {
      expect(RECORD_TYPES.INSPECTION_SUMMARY).toBe('inspection_summary');
      expect(RECORD_TYPES.CORRECTIVE_ACTION_ORDER).toBe('corrective_action_order');
      expect(RECORD_TYPES.FOLLOW_UP_VISIT).toBe('follow_up_visit');
    });
  });

  describe('JURISDICTIONS & AUTHORITIES mapping', () => {
    it('maps valid authorities to their jurisdictions and rejects cross-jurisdiction pairs', () => {
      expect(JURISDICTIONS.IN).toBe('National (India)');
      expect(JURISDICTIONS.UP).toBe('Uttar Pradesh');
      expect(AUTHORITIES.IN_FSSAI).toContain('FSSAI');
      expect(isAuthorityValidForJurisdiction('TN', 'TN_FSDA')).toBe(true);
      expect(isAuthorityValidForJurisdiction('UP', 'IN_FSSAI')).toBe(true);
      expect(isAuthorityValidForJurisdiction('TN', 'UP_FOOD_SAFETY')).toBe(false);
      expect(isAuthorityValidForJurisdiction('INVALID', 'IN_FSSAI')).toBe(false);
    });
  });

  describe('DEFAULT_MILESTONES, STATUSES, SOURCE URLS & CONSTANTS', () => {
    it('defines 6 lifecycle milestones, required fields, event types, and evidence size cap', () => {
      expect(DEFAULT_MILESTONES).toHaveLength(6);
      expect(INSPECTION_STATUSES.OFFICIAL_PUBLISHED).toBe('official_published');
      expect(INSPECTION_STATUSES.STALE).toBe('stale');
      expect(DEFAULT_SOURCE_URLS.IN).toBe('https://pmposhan.education.gov.in/');
      expect(REQUIRED_FIELDS).toContain('stableId');
      expect(EVENT_TYPES.SUPERSEDED).toBe('superseded');
      expect(EVIDENCE_TYPES.PHOTO_EVIDENCE).toBe('photo_evidence');
      expect(MAX_EVIDENCE_SIZE).toBe(5 * 1024 * 1024);
      expect(VALID_INSPECTION_YEARS.min).toBe(2018);
    });

    it('enforces HTTPS-only primary source URLs', () => {
      expect(validateSourceUrl('https://fssai.gov.in/').valid).toBe(true);
      expect(validateSourceUrl('http://fssai.gov.in/').valid).toBe(false);
      expect(validateSourceUrl('javascript:alert(1)').valid).toBe(false);
      expect(validateSourceUrl('https://user:pass@fssai.gov.in/').valid).toBe(false);
    });

    it('ships non-fabricated curated baseline records with valid HTTPS URLs and jurisdiction mapping', () => {
      expect(PUBLISHED_REGISTER_RECORDS.length).toBeGreaterThanOrEqual(6);
      for (const rec of PUBLISHED_REGISTER_RECORDS) {
        expect(rec.sourceUrl.startsWith('https://')).toBe(true);
        expect(isAuthorityValidForJurisdiction(rec.jurisdiction, rec.authority)).toBe(true);
        expect(detectSensitiveData(rec.title)).toHaveLength(0);
      }
    });
  });

  describe('generateStableId & date validation edge cases', () => {
    it('generates deterministic IDs for strings, Date objects, and missing dates', () => {
      expect(generateStableId('IN', 'IN_FSSAI', '2024-01-15', 1)).toBe('school-meal-in-infssa-2024-001');
      expect(generateStableId('TN', 'TN_FSDA', '2023-06-20', 3)).toBe('school-meal-tn-tnfsda-2023-003');
      expect(generateStableId('TN', 'TN_FSDA', new Date('2025-05-01T00:00:00Z'), 2)).toBe('school-meal-tn-tnfsda-2025-002');
      expect(generateStableId('TN', 'TN_FSDA')).toMatch(/^school-meal-tn-tnfsda-\d{4}-001$/);
    });

    it('validates real calendar dates and rejects impossible dates and out-of-range years', () => {
      expect(isValidIsoDate('2024-02-29')).toBe(true); // leap year
      expect(isValidIsoDate('2023-02-29')).toBe(false); // non-leap year
      expect(isValidIsoDate('2024-02-30')).toBe(false);
      expect(isValidIsoDate('2024-99-99')).toBe(false);
      expect(validateInspectionDate('2024-01-15').valid).toBe(true);
      expect(validateInspectionDate('2024-02-30').valid).toBe(false);
      expect(validateInspectionDate('not-a-date').valid).toBe(false);
      expect(validateInspectionDate('2010-01-15').valid).toBe(false);
      expect(validateInspectionDate('2026-12-20', { maxDateIso: '2026-12-15' }).valid).toBe(false);
    });
  });

  describe('PII & Child Identity Detection and Redaction', () => {
    it('detects Aadhaar, phone, email, child class identifiers, student roll numbers, and school IDs', () => {
      expect(detectSensitiveData('Aadhaar: 1234-5678-9012').some((f) => f.key === 'aadhaar')).toBe(true);
      expect(detectSensitiveData('Aarav Class 5').some((f) => f.key === 'child-name')).toBe(true);
      expect(detectSensitiveData('Roll No 42 absent').some((f) => f.key === 'student-id')).toBe(true);
      expect(detectSensitiveData('School-1234').some((f) => f.key === 'school-id')).toBe(true);
      expect(detectSensitiveData('Call 9876543210').some((f) => f.key === 'phone')).toBe(true);
      expect(detectSensitiveData('Kitchen storage clean and dry')).toHaveLength(0);
    });

    it('sanitizes text and removes privateNotes and submitterContact from public views', () => {
      const redacted = redactRecordForPublic({
        title: 'Aarav Class 5 inspection',
        locality: 'Block A',
        privateNotes: 'Internal phone 9876543210',
        submitterContact: 'parent@example.org',
        observations: [{ id: '1', text: 'Aadhaar 1234-5678-9012 noted' }],
        parentObservations: [{ id: 'p1', text: 'Roll No 14 delayed meal', verified: true }],
      });
      expect(redacted.privateNotes).toBeUndefined();
      expect(redacted.submitterContact).toBeUndefined();
      expect(redacted.title).toContain('[REDACTED-NAME]');
      expect(redacted.observations[0].text).toContain('[REDACTED-AADHAAR]');
      expect(redacted.parentObservations[0].text).toContain('[REDACTED-STUDENT]');
      expect(redacted.parentObservations[0].verified).toBe(false);
      expect(sanitizeText('<b>Clean</b> kitchen')).toBe('Clean kitchen');
    });
  });
});
