// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  INFRASTRUCTURE_CATEGORIES,
  JURISDICTION_RECORDS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  redactUserText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateDatasetIntegrity,
  validateOfficialSource,
  validateOutageDraft,
} from './schema.js';
import {
  clearOutageReports,
  deleteOutageReport,
  loadOutageReports,
  saveOutageReport,
  updateOutageReportStatus,
} from './storage.js';

describe('criticalInfrastructureOutageEscalation privacy, schema, and storage', () => {
  beforeEach(() => {
    clearOutageReports();
  });

  it('redacts personal data, secrets, OTPs, coordinates, and reference numbers', () => {
    const raw =
      'Call +91 9876543210, email user@example.org, upi demo@upi, OTP 4829, Aadhaar 1234 5678 9012, loc 21.4934, 86.9311, DISCOM-987654';
    const out = redactUserText(raw);
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('user@example.org');
    expect(out).not.toContain('demo@upi');
    expect(out).not.toContain('4829');
    expect(out).not.toContain('1234 5678 9012');
    expect(out).not.toContain('21.4934');
    expect(out).not.toContain('DISCOM-987654');

    const detected = detectSensitiveRedactions('Email test@example.org please');
    expect(detected.changed).toBe(true);
    expect(maskReferenceId('OUT-2026-4821')).toBe('••••4821');
    expect(maskReferenceId('1234')).toBe('••••');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://ndma.gov.in/path?secret=1#top')).toBe(
      'https://ndma.gov.in/path',
    );
  });

  it('validates catalog integrity and catches malformed source timelines or dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-31')).toBe(false);

    const integrity = validateDatasetIntegrity({
      sources: OFFICIAL_SOURCES,
      categories: INFRASTRUCTURE_CATEGORIES,
      jurisdictions: JURISDICTION_RECORDS,
    });
    expect(integrity.valid).toBe(true);
    expect(integrity.issues).toEqual([]);

    const badSource = validateOfficialSource({
      id: 'bad',
      title: 'Bad',
      url: 'javascript:void(0)',
      jurisdiction: 'Test',
      authorityTier: 'municipal',
      lastVerified: '2026-02-30',
      sourceStatus: 'verified',
      hasVerifiedTimeline: false,
      officialTimelineLabel: 'Invented 24h SLA',
    });
    expect(badSource.valid).toBe(false);
    expect(badSource.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('validates outage drafts with field-keyed inline errors', () => {
    const invalid = validateOutageDraft(
      {
        categoryId: '',
        subCauseId: '',
        jurisdictionId: '',
        facilityLabel: 'ab',
        observedDate: '2027-01-10',
        outageHours: 0,
        summary: 'short',
        evidenceUrl: 'javascript:alert(1)',
        privacyConfirmed: false,
      },
      { referenceDate: '2026-12-30' },
    );
    expect(invalid.valid).toBe(false);
    expect(Object.keys(invalid.fieldErrors)).toEqual(
      expect.arrayContaining([
        'categoryId',
        'subCauseId',
        'jurisdictionId',
        'facilityLabel',
        'observedDate',
        'outageHours',
        'summary',
        'evidenceUrl',
        'privacyConfirmed',
      ]),
    );
  });

  it('persists redacted reports, updates status, deletes, and clears cleanly', () => {
    const saved = saveOutageReport({
      id: 'out-test-1',
      categoryId: 'relief_site_toilets',
      categoryLabel: 'Public toilets at relief sites',
      jurisdictionId: 'kerala-wayanad-sector',
      facilityLabel: 'Camp Block B toilets',
      observedDate: '2026-12-30',
      outageHours: 14,
      referenceId: 'PHE-889912',
      summary: 'No water; contact 9876543210',
    });
    expect(saved.saved).toBe(true);
    expect(loadOutageReports()).toHaveLength(1);
    expect(loadOutageReports()[0].referenceIdMasked).toBe('••••9912');
    expect(loadOutageReports()[0].summary).not.toContain('9876543210');

    updateOutageReportStatus('out-test-1', 'escalated_externally');
    expect(loadOutageReports()[0].status).toBe('escalated_externally');

    deleteOutageReport('out-test-1');
    expect(loadOutageReports()).toHaveLength(0);

    saveOutageReport({ id: 'out-test-2', facilityLabel: 'Ramp north gate', summary: 'Broken handrail on ramp' });
    clearOutageReports();
    expect(loadOutageReports()).toHaveLength(0);
  });
});
