import { describe, expect, it } from 'vitest';
import {
  ACCESSIBLE_FORMATS,
  filterCatalogue,
  getAccessibleRightsNotice,
  getCatalogueAvailabilityLabel,
  getCatalogueFreshness,
  getLibraryAuthority,
  getLibraryPrivacyNotice,
  getMembershipFeeLabel,
  getMembershipOptions,
  getMembershipVariationNotice,
  LIBRARY_SERVICE_SOURCES,
  validateBookRequest,
  validateCatalogueCorrection,
  validateCatalogueRecord,
} from './publicLibraryServiceGuide';

const validCatalogue = (overrides = {}) => ({
  libraryId: 'nccl-library',
  title: 'Stories for Young Readers',
  author: 'A. Writer',
  language: 'English',
  formats: ['standard-print', 'large-print'],
  availability: 'available',
  sourceUrl: 'https://library.example.gov.in/catalogue/record/1',
  lastVerifiedAt: '2026-12-20',
  ...overrides,
});

describe('library authorities and membership rules', () => {
  it('includes government and accessible library authority sources', () => {
    const ids = LIBRARY_SERVICE_SOURCES.map((library) => library.id);
    expect(ids).toContain('nccl-library');
    expect(ids).toContain('niepvd-national-accessible-library');
    expect(ids).toContain('sugamya-pustakalaya');
    expect(LIBRARY_SERVICE_SOURCES.every((library) => library.sourceUrl.startsWith('https://'))).toBe(true);
  });

  it('provides NCCL membership categories and source-backed fees', () => {
    const options = getMembershipOptions('nccl-library');
    expect(options.map((option) => option.id)).toEqual(['lifetime', 'temporary']);
    expect(getMembershipFeeLabel(options[0])).toContain('₹100');
    expect(getMembershipFeeLabel(options[0])).toContain('₹500');
    expect(getMembershipFeeLabel(options[1])).toContain('free of charge');
    expect(options[0].proof).toContain('Residence proof');
    expect(options[1].borrowing).toContain('not issued books');
  });

  it('does not invent membership fees for libraries without a published fee schedule', () => {
    expect(getMembershipOptions('niepvd-national-accessible-library')).toEqual([]);
    expect(getMembershipOptions('sugamya-pustakalaya')).toEqual([]);
    expect(getLibraryAuthority('unknown')).toBeNull();
    expect(getMembershipVariationNotice()).toContain('vary by library authority');
  });

  it('describes accessible digital book eligibility and restrictions', () => {
    expect(getLibraryAuthority('sugamya-pustakalaya').serviceRules.join(' ')).toContain('disability certificate');
    expect(getAccessibleRightsNotice()).toContain('must not be shared or redistributed');
  });
});

describe('accessible catalogue formats and availability', () => {
  it('supports Braille, large print, DAISY, EPUB, e-text, HTML and standard print', () => {
    const ids = ACCESSIBLE_FORMATS.map((format) => format.id);
    expect(ids).toEqual(expect.arrayContaining([
      'braille',
      'large-print',
      'daisy-audio',
      'daisy-full-text',
      'epub',
      'etext',
      'html',
      'brf',
      'audio',
      'standard-print',
    ]));
  });

  it('validates a source-linked catalogue record and records its provenance', () => {
    const result = validateCatalogueRecord(validCatalogue());
    expect(result.ok).toBe(true);
    expect(result.record.provenance).toContain('not live-verified');
  });

  it('rejects invalid library, unknown format, insecure source and impossible date', () => {
    const result = validateCatalogueRecord(validCatalogue({
      libraryId: 'unknown',
      formats: ['unknown-format'],
      sourceUrl: 'http://example.com',
      lastVerifiedAt: '2026-02-31',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('library authority');
    expect(result.errors.join(' ')).toContain('known book format');
    expect(result.errors.join(' ')).toContain('official HTTPS');
    expect(result.errors.join(' ')).toContain('valid catalogue check date');
  });

  it('marks a recent source-linked catalogue record as recent but asks to reconfirm live status', () => {
    const record = validateCatalogueRecord(validCatalogue()).record;
    const result = getCatalogueAvailabilityLabel(record, '2026-12-28');
    expect(result.status).toBe('recent');
    expect(result.label).toContain('reconfirm before travel');
  });

  it('marks catalogue entries stale after 30 days and does not claim current availability', () => {
    const record = validateCatalogueRecord(validCatalogue({ lastVerifiedAt: '2026-11-01' })).record;
    expect(getCatalogueFreshness(record, '2026-12-28').status).toBe('stale');
    expect(getCatalogueAvailabilityLabel(record, '2026-12-28').status).toBe('stale');
  });

  it('marks future or invalid source dates unknown', () => {
    const future = validateCatalogueRecord(validCatalogue({ lastVerifiedAt: '2027-01-01' })).record;
    const invalid = { ...future, lastVerifiedAt: '2026-02-31' };
    expect(getCatalogueFreshness(future, '2026-12-28').status).toBe('unknown');
    expect(getCatalogueFreshness(invalid, '2026-12-28').status).toBe('unknown');
  });

  it('filters catalogue records by library, format, language and freshness', () => {
    const a = validateCatalogueRecord(validCatalogue()).record;
    const b = validateCatalogueRecord(validCatalogue({
      libraryId: 'sugamya-pustakalaya',
      title: 'Accessible Audio Book',
      formats: ['daisy-audio'],
      language: 'Hindi',
      lastVerifiedAt: '2026-11-01',
    })).record;
    expect(filterCatalogue([a, b], { libraryId: 'nccl-library' })).toEqual([a]);
    expect(filterCatalogue([a, b], { formatId: 'daisy-audio' })).toEqual([b]);
    expect(filterCatalogue([a, b], { language: 'Hindi' })).toEqual([b]);
    expect(filterCatalogue([a, b], { availability: 'stale', today: '2026-12-28' })).toEqual([b]);
  });
});

describe('book requests and catalogue corrections', () => {
  it('creates a local title request draft without member identity fields', () => {
    const result = validateBookRequest({
      libraryId: 'nccl-library',
      title: 'A Suggested Book',
      author: 'A. Writer',
      requestType: 'acquisition',
      formatId: 'large-print',
    });
    expect(result.ok).toBe(true);
    expect(result.draft.status).toBe('draft-not-submitted');
    expect(result.draft.notice).toContain('has not been sent');
    expect(result.draft).not.toHaveProperty('memberName');
    expect(result.draft).not.toHaveProperty('membershipNumber');
  });

  it('rejects unknown library and unsupported request type', () => {
    const result = validateBookRequest({
      libraryId: 'unknown',
      title: 'A Book',
      requestType: 'download-all',
      formatId: 'unknown',
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('library authority');
    expect(result.errors.join(' ')).toContain('request type');
    expect(result.errors.join(' ')).toContain('book format');
  });

  it('creates a local catalogue correction draft', () => {
    const result = validateCatalogueCorrection({
      libraryId: 'nccl-library',
      title: 'A Catalogue Title',
      issueType: 'wrong-availability',
      sourceUrl: 'https://library.example.gov.in/catalogue',
      details: 'The linked catalogue marks the title available but the record states it is withdrawn.',
    });
    expect(result.ok).toBe(true);
    expect(result.draft.status).toBe('draft-not-submitted');
    expect(result.draft.notice).toContain('has not been sent');
  });

  it('rejects unsupported correction reason and non-HTTPS source', () => {
    const result = validateCatalogueCorrection({
      libraryId: 'nccl-library',
      title: 'A Catalogue Title',
      issueType: 'accuse',
      sourceUrl: 'http://example.com',
      details: 'The catalogue record is inaccurate and needs a factual correction.',
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('correction reason');
    expect(result.errors.join(' ')).toContain('HTTPS');
  });

  it('explains that membership and reading history are not collected', () => {
    expect(getLibraryPrivacyNotice()).toContain('does not collect membership applications');
    expect(getLibraryPrivacyNotice()).toContain('reading history');
  });
});
