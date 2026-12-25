import { describe, expect, it } from 'vitest';
import { DISTRICT_HEALTH_REFERRAL_SEED } from './dataset.js';
import {
  PROVENANCE_TYPES,
  findForbiddenKeys,
  isOfficialHttpsUrl,
  isValidChecksum,
  isValidIsoDate,
  isValidSemver,
  validateEntityRecord,
} from './models.js';

describe('districtHealthReferralNetwork models & seed integrity', () => {
  it('validates all seed records without errors', () => {
    const entityMap = [
      ['authority', DISTRICT_HEALTH_REFERRAL_SEED.authorities],
      ['location', DISTRICT_HEALTH_REFERRAL_SEED.locations],
      ['asset', DISTRICT_HEALTH_REFERRAL_SEED.assets],
      ['reportingPeriod', DISTRICT_HEALTH_REFERRAL_SEED.reportingPeriods],
      ['document', DISTRICT_HEALTH_REFERRAL_SEED.documents],
      ['facility', DISTRICT_HEALTH_REFERRAL_SEED.facilities],
      ['referralRoute', DISTRICT_HEALTH_REFERRAL_SEED.referralRoutes],
      ['diagnosticService', DISTRICT_HEALTH_REFERRAL_SEED.diagnosticServices],
      ['grievanceChannel', DISTRICT_HEALTH_REFERRAL_SEED.grievanceChannels],
      ['communityReport', DISTRICT_HEALTH_REFERRAL_SEED.communityReports],
      ['editorialReview', DISTRICT_HEALTH_REFERRAL_SEED.editorialReviews],
    ];

    for (const [entityType, records] of entityMap) {
      expect(records.length).toBeGreaterThan(0);
      for (const rec of records) {
        const res = validateEntityRecord(entityType, rec);
        expect(res.errors, `${entityType}:${rec.id} errors`).toEqual([]);
        expect(res.valid, `${entityType}:${rec.id} should be valid`).toBe(true);
      }
    }
  });

  it('contains zero forbidden PHI, clinical, or out-of-scope keys in the seed dataset', () => {
    expect(findForbiddenKeys(DISTRICT_HEALTH_REFERRAL_SEED)).toEqual([]);
  });

  it('rejects PHI, diagnosis, triage, and official certification keys', () => {
    const res = validateEntityRecord('facility', {
      id: 'fac-bad',
      name: 'Test Clinic',
      role: 'primary_aam_phc',
      locationId: 'loc-1',
      authorityId: 'auth-1',
      programmeIds: ['prog-1'],
      sourceDocumentId: 'doc-1',
      lastVerifiedDate: '2026-12-01',
      provenance: PROVENANCE_TYPES.OFFICIAL,
      abhaId: '12-3456-7890-1234',
      diagnosis: 'sample',
      officialCertification: true,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).toMatch(/Forbidden PHI/i);
  });

  it('blocks community reports from pretending to be official records', () => {
    const res = validateEntityRecord('communityReport', {
      id: 'comm-bad',
      title: 'Claim',
      summary: 'Attempted official spoofing',
      submittedAt: '2026-12-20T10:00:00Z',
      provenance: PROVENANCE_TYPES.OFFICIAL,
      isOfficialRecord: true,
      status: 'submitted',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('enforces official HTTPS .gov.in / .nic.in domains and blocks out-of-scope medical advice text', () => {
    expect(isOfficialHttpsUrl('https://nhm.maharashtra.gov.in/doc.pdf')).toBe(true);
    expect(isOfficialHttpsUrl('http://nhm.maharashtra.gov.in/doc.pdf')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/health.pdf')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);

    const badDoc = validateEntityRecord('document', {
      id: 'doc-bad',
      seriesId: 's-1',
      title: 'Clinic note',
      documentType: 'referral_guideline',
      authorityId: 'auth-1',
      locationId: 'loc-1',
      reportingPeriodId: 'rp-1',
      version: '1.0.0',
      sourceUrl: 'https://unofficial.example.org/guide.pdf',
      publishedAt: '2026-12-10T10:00:00Z',
      retrievedAt: '2026-12-01T10:00:00Z',
      summary: 'We diagnose your condition here as medical advice.',
      provenance: PROVENANCE_TYPES.OFFICIAL,
    });
    expect(badDoc.valid).toBe(false);
    expect(badDoc.errors.join(' ')).toMatch(/HTTPS/i);
    expect(badDoc.errors.join(' ')).toMatch(/retrievedAt/i);
    expect(badDoc.errors.join(' ')).toMatch(/out-of-scope/i);
  });

  it('validates ISO dates, semantic versions, and checksum formats', () => {
    expect(isValidIsoDate('2026-12-25')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidSemver('2.1.0')).toBe(true);
    expect(isValidSemver('2.1')).toBe(false);
    expect(isValidChecksum('fnv1a64:0123456789abcdef')).toBe(true);
    expect(isValidChecksum('md5:abc')).toBe(false);
  });
});
