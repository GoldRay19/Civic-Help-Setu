import { describe, expect, it } from 'vitest';
import {
  buildLibraryVisitChecklist,
  createCatalogueCorrection,
  createCatalogueRecord,
  createLibraryRecord,
  createTitleRequestDraft,
  evaluateMembershipRule,
  getCatalogueFreshness,
  validateCatalogueRecord,
} from './libraryAccessService';

const source = {
  authority: 'Public Library Authority',
  url: 'https://example.gov.in/library/rules',
  checkedAt: '2026-12-01',
};

describe('public library membership and service rules', () => {
  it('requires source-backed membership information before marking it current', () => {
    expect(evaluateMembershipRule(null).status).toBe('unknown');
    expect(evaluateMembershipRule({ membershipType: 'adult', renewalRule: 'Annual', source }).status).toBe('current');
    expect(evaluateMembershipRule({ membershipType: 'adult', renewalRule: 'Annual', source: { ...source, checkedAt: '2020-01-01' } }).status).toBe('stale');
  });

  it('creates a community library candidate with membership and accessible-service details', () => {
    const result = createLibraryRecord({
      name: 'City Public Library',
      authority: 'Municipal Library Authority',
      locality: 'Example City',
      membershipType: 'adult',
      proof: 'Address proof as listed by authority',
      fee: 'Not published',
      renewalRule: 'Confirm at membership desk',
      accessibleServices: ['large-print', 'braille'],
    }, 'library-1');
    expect(result.ok).toBe(true);
    expect(result.library.reviewState).toBe('pending-review');
    expect(result.library.accessibleServices).toContain('braille');
  });
});

describe('accessible catalogue discovery', () => {
  const record = {
    libraryId: 'library-1',
    title: 'Accessible Reading Guide',
    author: 'Example Author',
    format: 'large-print',
    availability: 'available',
    catalogueCheckedAt: '2026-12-28T10:00:00Z',
    source,
  };

  it('validates and stores a format-specific catalogue record', () => {
    expect(validateCatalogueRecord(record)).toEqual([]);
    const result = createCatalogueRecord(record, 'item-1');
    expect(result.ok).toBe(true);
    expect(result.record.recordOrigin).toBe('community-entered');
  });

  it('labels availability stale after a day and does not imply a reservation', () => {
    expect(getCatalogueFreshness(record, Date.parse('2026-12-28T11:00:00Z')).status).toBe('available');
    expect(getCatalogueFreshness(record, Date.parse('2026-12-30T11:00:00Z')).status).toBe('stale');
    expect(getCatalogueFreshness(record, Date.parse('2026-12-28T11:00:00Z')).detail).toContain('not a hold or reservation');
  });

  it('creates a temporary title request without persisting reading history', () => {
    const result = createTitleRequestDraft({ libraryId: 'library-1', title: 'Large print title', preferredFormat: 'large-print' });
    expect(result.ok).toBe(true);
    expect(result.draft.privacy).toBe('not-saved-not-submitted');
    expect(createTitleRequestDraft({ libraryId: '', title: '' }).ok).toBe(false);
  });

  it('creates a pending correction for inaccurate catalogue availability', () => {
    const result = createCatalogueCorrection({ catalogueRecordId: 'item-1', reason: 'wrong-availability', details: 'The title was not on shelf.' }, 'correction-1');
    expect(result.ok).toBe(true);
    expect(result.correction.status).toBe('pending-review');
  });

  it('provides a visit checklist for membership, accessible formats and renewal rules', () => {
    const checklist = buildLibraryVisitChecklist().join(' ');
    expect(checklist).toContain('accessible format');
    expect(checklist).toContain('renewal');
    expect(checklist).toContain('borrowing details');
  });
});
