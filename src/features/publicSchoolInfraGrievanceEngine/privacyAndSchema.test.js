// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  maskReferenceCode,
  redactSchoolInfraText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCommunityReport,
  validateCorrectionNote,
  validateGrievanceDraft,
  validateSourceRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  loadPersistedState,
  purgePersistedState,
  savePersistedState,
} from './storage.js';

afterEach(() => {
  purgePersistedState();
});

describe('catalog official source schema integrity', () => {
  it('validates every OFFICIAL_SOURCES record strictly', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects non-HTTPS or non-gov/nic URLs in source records', () => {
    const bad = { ...OFFICIAL_SOURCES[0], url: 'http://example.com/fake' };
    expect(validateSourceRecord(bad).valid).toBe(false);
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('http://edudel.nic.in/')).toBe('');
    expect(safeOfficialUrl('https://school-fake.org/')).toBe('');
    expect(safeOfficialUrl('https://pgportal.gov.in/')).toBe('https://pgportal.gov.in/');
  });
});

describe('privacy & redaction helpers', () => {
  it('redacts child/staff names, student IDs, contact details, bank/UPI, OTP, and HTML', () => {
    const raw =
      '<script>alert(1)</script> Student named Ananya Verma, Roll No 2026-44, Aadhaar 1234 5678 9012, ' +
      'PAN ABCDE1234F, IFSC SBIN0001234, UPI test@oksbi, OTP 998811, Phone 9876543210, Email test@example.com, ' +
      'DOB 2012-05-10, Docket PGMS-2026-8888';
    const clean = redactSchoolInfraText(raw);

    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('Ananya Verma');
    expect(clean).not.toContain('2026-44');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('test@oksbi');
    expect(clean).not.toContain('998811');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('test@example.com');
    expect(clean).not.toContain('PGMS-2026-8888');
  });

  it('masks reference codes down to the last 4 characters', () => {
    expect(maskReferenceCode('')).toBe('');
    expect(maskReferenceCode('1234')).toBe('****');
    expect(maskReferenceCode('GRV-2026-9988')).toBe('********9988');
  });
});

describe('schema validators', () => {
  it('validates real calendar ISO dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('blocks future observation dates and forbidden upload/GPS fields in drafts', () => {
    const future = validateGrievanceDraft({
      jurisdictionId: 'maharashtra',
      schoolTypeId: 'state_govt_rural',
      issueCategoryId: 'structural_safety',
      severityId: 'degraded_partial',
      observedOn: '2027-01-05',
    }, '2026-12-29');
    expect(future.valid).toBe(false);
    expect(future.errors.observedOn).toContain('future');

    const withMedia = validateGrievanceDraft({
      jurisdictionId: 'maharashtra',
      schoolTypeId: 'state_govt_rural',
      issueCategoryId: 'structural_safety',
      severityId: 'degraded_partial',
      photo: 'student.jpg',
      latitude: 19.07,
    });
    expect(withMedia.valid).toBe(false);
    expect(withMedia.errors.disallowedKeys).toContain('photo');
    expect(withMedia.errors.disallowedKeys).toContain('latitude');
  });

  it('keeps community reports strictly unverified and blocks official spoofing', () => {
    const spoofed = validateCommunityReport({
      jurisdictionId: 'delhi',
      schoolTypeId: 'state_govt_urban',
      issueCategoryId: 'drinking_water_wash',
      observedOn: '2026-12-20',
      zoneLabel: 'Ground floor tap',
      summary: 'Drinking water tap broken for three days.',
      acknowledgedUnverified: true,
      isOfficial: true,
    });
    expect(spoofed.valid).toBe(false);
    expect(spoofed.errors.verificationState).toBeTruthy();

    const unacked = validateCommunityReport({
      jurisdictionId: 'delhi',
      schoolTypeId: 'state_govt_urban',
      issueCategoryId: 'drinking_water_wash',
      observedOn: '2026-12-20',
      zoneLabel: 'Ground floor tap',
      summary: 'Drinking water tap broken for three days.',
      acknowledgedUnverified: false,
    });
    expect(unacked.valid).toBe(false);
    expect(unacked.errors.acknowledgedUnverified).toBeTruthy();
  });

  it('validates correction notes and enforces official HTTPS URL when provided', () => {
    expect(validateCorrectionNote({ issueType: 'broken_url', detail: 'Portal link moved to new gov page.', suggestedOfficialUrl: 'https://pgportal.gov.in/' }).valid).toBe(true);
    expect(validateCorrectionNote({ issueType: 'broken_url', detail: 'Portal link moved to new gov page.', suggestedOfficialUrl: 'https://not-official.example.com/' }).valid).toBe(false);
  });
});

describe('storage opt-in consent & pre-save redaction', () => {
  it('does not persist when consent is false and purges existing storage', () => {
    const saved = savePersistedState({
      consentToPersist: false,
      draft: { summary: 'test' },
    });
    expect(saved).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('redacts sensitive data before writing and supports full purge', () => {
    const saved = savePersistedState({
      consentToPersist: true,
      draft: {
        jurisdictionId: 'delhi',
        schoolTypeId: 'state_govt_urban',
        issueCategoryId: 'structural_safety',
        severityId: 'degraded_partial',
        observedOn: '2026-12-20',
        zoneLabel: 'Block B',
        referenceCode: 'PGMS-2026-1234',
        summary: 'Call 9876543210 for repair status.',
      },
      checklistDoneIds: ['structural_safety:room_zone_label'],
      communityReports: [
        {
          id: 'COMM-LOCAL-1',
          jurisdictionId: 'delhi',
          schoolTypeId: 'state_govt_urban',
          issueCategoryId: 'drinking_water_wash',
          observedOn: '2026-12-19',
          zoneLabel: 'Water point',
          summary: 'Contact parent@example.org about outage.',
        },
      ],
      correctionNotes: [],
    });
    expect(saved).toBe(true);

    const rawJson = window.localStorage.getItem(STORAGE_KEY);
    expect(rawJson).not.toContain('9876543210');
    expect(rawJson).not.toContain('parent@example.org');
    expect(rawJson).not.toContain('PGMS-2026-1234');

    const loaded = loadPersistedState();
    expect(loaded.consentToPersist).toBe(true);
    expect(loaded.communityReports[0].isOfficial).toBe(false);
    expect(loaded.communityReports[0].verificationState).toBe('unverified_community_report');

    purgePersistedState();
    expect(loadPersistedState().consentToPersist).toBe(false);
  });
});
