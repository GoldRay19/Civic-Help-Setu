import { describe, expect, it } from 'vitest';
import { ILLUSTRATIVE_EDGE_CASES, OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveFindings,
  maskReferenceCode,
  neutralizeCsvCell,
  redactEcSensitiveText,
  safeExternalHref,
} from './privacy.js';
import {
  DATA_KINDS,
  isAllowedOfficialUrl,
  isValidIsoDate,
  validateCommentPrepDraft,
  validateCorrectionReport,
  validateOfficialSource,
} from './schema.js';
import {
  clearLocalState,
  loadLocalState,
  saveLocalState,
  STORAGE_KEY,
} from './storage.js';

describe('ecPublicHearingNoticeCommentPrep schema & provenance', () => {
  it('validates strict calendar ISO dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });

  it('enforces strict HTTPS official-host allowlist', () => {
    expect(isAllowedOfficialUrl('https://parivesh.nic.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://mpcb.gov.in/notice.pdf')).toBe(true);
    expect(isAllowedOfficialUrl('http://parivesh.nic.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@parivesh.nic.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://parivesh.nic.in:8443/')).toBe(false);
    expect(isAllowedOfficialUrl('https://parivesh.nic.in.evil.com/')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
  });

  it('passes validation for every official source and strictly separates demos', () => {
    for (const src of OFFICIAL_SOURCES) {
      const check = validateOfficialSource(src);
      expect(check.valid, `${src.id}: ${check.errors.join(', ')}`).toBe(true);
      expect(src.dataKind).toBe(DATA_KINDS.OFFICIAL_REFERENCE);
    }
    for (const demo of ILLUSTRATIVE_EDGE_CASES) {
      expect(demo.dataKind).toBe(DATA_KINDS.ILLUSTRATIVE_DEMO);
      expect(demo.isIllustrativeDemo).toBe(true);
      expect(validateOfficialSource(demo).valid).toBe(false);
    }
  });

  it('validates comment prep drafts and correction reports', () => {
    expect(validateCommentPrepDraft({}).valid).toBe(false);
    const okDraft = validateCommentPrepDraft({
      stateId: 'maharashtra',
      localBodyType: 'gram_panchayat',
      projectCategory: 'cat_a',
      topic: 'water',
      documentRef: 'Draft EIA Report',
      pageOrSection: 'Ch. 4 p. 112',
      concern: 'Baseline groundwater table data appears missing for the monsoon season.',
      privacyAck: true,
    });
    expect(okDraft.valid).toBe(true);

    const badCorr = validateCorrectionReport({
      sourceId: 'src-parivesh-portal',
      issueType: 'broken_link',
      description: 'The link returns 404 today when accessed.',
      evidenceUrl: 'https://evil.example.com/fake',
    });
    expect(badCorr.valid).toBe(false);
    expect(badCorr.fieldErrors.evidenceUrl).toBeDefined();

    const okCorr = validateCorrectionReport({
      sourceId: 'src-parivesh-portal',
      issueType: 'broken_link',
      description: 'The circular PDF link returns HTTP 404 today.',
      evidenceUrl: 'https://parivesh.nic.in/',
    });
    expect(okCorr.valid).toBe(true);
  });
});

describe('ecPublicHearingNoticeCommentPrep privacy & local storage', () => {
  it('redacts PII, parcels, coordinates, financial data, and scripts', () => {
    const raw =
      'Call 9876543210 or test@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, ' +
      'Khasra No. 118/2, 19.0760, 72.8777, IFSC SBIN0001234, IA/MH/IND/12345/2026 <script>alert(1)</script>';
    const clean = redactEcSensitiveText(raw);
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('test@example.com');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('118/2');
    expect(clean).not.toContain('19.0760');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('IA/MH/IND/12345/2026');
    expect(clean).not.toContain('<script>');

    const detected = detectSensitiveFindings(raw);
    expect(detected).toContain('email address');
    expect(detected).toContain('phone number');
    expect(detected).toContain('survey/khasra/plot number');
  });

  it('masks reference codes, neutralizes CSV formulas, and checks safe URLs', () => {
    expect(maskReferenceCode('IA/MH/IND/12345/2026')).toBe('••••2026');
    expect(maskReferenceCode('12')).toBe('••••');
    expect(maskReferenceCode('')).toBe('');
    expect(neutralizeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(safeExternalHref('javascript:alert(1)')).toBe('');
    expect(safeExternalHref('https://parivesh.nic.in/')).toBe('https://parivesh.nic.in/');
  });

  it('persists redacted state, recovers from corrupt JSON, and clears cleanly', () => {
    clearLocalState();
    saveLocalState({
      checkedDocIds: ['doc-notice-copies'],
      commentDrafts: [
        {
          id: 'c1',
          createdAt: '2026-12-28',
          stateId: 'maharashtra',
          localBodyType: 'gram_panchayat',
          projectCategory: 'cat_a',
          topic: 'air',
          submissionMode: 'collective',
          documentRef: 'Draft EIA',
          pageOrSection: 'p. 12',
          maskedProposalRef: 'IA/MH/MIN/123456/2026',
          concern: 'Contact 9876543210 about dust near the public school.',
          question: '',
          evidenceNote: '',
          redactionApplied: true,
        },
      ],
      correctionReports: [],
      lastPreferences: {
        stateId: 'karnataka',
        localBodyType: 'urban_local_body',
        projectCategory: 'cat_b1',
        trackId: 'written_comment',
      },
    });

    const loaded = loadLocalState();
    expect(loaded.checkedDocIds).toEqual(['doc-notice-copies']);
    expect(loaded.commentDrafts[0].maskedProposalRef).toBe('••••2026');
    expect(loaded.commentDrafts[0].concern).not.toContain('9876543210');

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{invalid-json');
      expect(loadLocalState().commentDrafts).toEqual([]);
      clearLocalState();
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    }
  });
});
