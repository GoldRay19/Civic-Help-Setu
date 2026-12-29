import { describe, expect, it } from 'vitest';
import {
  buildRecallSearchTerms,
  filterRecallSources,
  getRecallComparisonChecklist,
  getRecallEmptyState,
  getRecallEvidenceNotice,
  getRecallScopeNotice,
  getRecallSafetyNotice,
  getRecallSource,
  getRecallSourceFreshness,
  PRODUCT_CATEGORIES,
  RECALL_REGIONS,
  RECALL_SOURCES,
  validateRecallFilters,
} from './productRecallFinderService';

describe('international recall source discovery', () => {
  it('includes official recall databases across the major markets', () => {
    expect(RECALL_SOURCES.map((item) => item.id)).toEqual(expect.arrayContaining([
      'us-cpsc', 'us-fda', 'us-nhtsa', 'canada-health', 'uk-opss', 'eu-safety-gate',
      'australia-accc', 'singapore-cpso', 'oecd-global', 'india-nch',
    ]));
  });

  it('filters official sources by region and product category', () => {
    expect(filterRecallSources({ region: 'canada' }).every((item) => item.region === 'canada')).toBe(true);
    expect(filterRecallSources({ category: 'food' }).map((item) => item.id)).toContain('us-fda');
    expect(filterRecallSources({ region: 'eu', category: 'children' }).map((item) => item.id)).toContain('eu-safety-gate');
  });

  it('searches by authority and database title', () => {
    expect(filterRecallSources({ query: 'Health Canada' }).map((item) => item.id)).toContain('canada-health');
    expect(filterRecallSources({ query: 'Safety Gate' }).map((item) => item.id)).toContain('eu-safety-gate');
  });

  it('validates supported region and product category filters', () => {
    expect(validateRecallFilters({ region: 'us', category: 'electrical' }).ok).toBe(true);
    expect(validateRecallFilters({ region: 'mars', category: 'all' }).ok).toBe(false);
    expect(validateRecallFilters({ region: 'all', category: 'unknown' }).ok).toBe(false);
  });

  it('returns an empty result warning that does not certify product safety', () => {
    expect(getRecallEmptyState().message).toContain('does not prove');
    expect(filterRecallSources({ query: 'nonexistent regulator' })).toEqual([]);
  });

  it('keeps official source links, scope and review dates for every listing', () => {
    for (const source of RECALL_SOURCES) {
      expect(source.url.startsWith('https://')).toBe(true);
      expect(source.officialScope).toBeTruthy();
      expect(source.searchTips).toBeTruthy();
      expect(source.nextSteps).toBeTruthy();
      expect(source.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe('product identifier search preparation', () => {
  it('builds search terms from product name, brand, model and lot', () => {
    const result = buildRecallSearchTerms({
      product: 'Electric kettle',
      brand: 'Example brand',
      model: 'EK-500',
      lot: '123456789012',
    });
    expect(result.ok).toBe(true);
    expect(result.query).toContain('Model / product code: EK-500');
    expect(result.keywords).toContain('123456789012');
  });

  it('requires at least one product identifier', () => {
    expect(buildRecallSearchTerms({}).ok).toBe(false);
  });

  it('rejects email addresses but permits numeric product serials', () => {
    expect(buildRecallSearchTerms({ product: 'Model 123456789012' }).ok).toBe(true);
    expect(buildRecallSearchTerms({ product: 'Contact buyer@example.com' }).ok).toBe(false);
  });
});

describe('recall safety, evidence and freshness', () => {
  it('calculates freshness and marks old sources for re-check', () => {
    const source = getRecallSource('us-cpsc');
    expect(getRecallSourceFreshness(source, '2026-12-28').state).toBe('recent');
    expect(getRecallSourceFreshness(source, '2027-04-01').state).toBe('review-soon');
    expect(getRecallSourceFreshness(source, '2028-01-01').state).toBe('outdated');
    expect(getRecallSourceFreshness({}).state).toBe('unverified');
  });

  it('provides an exact product and remedy comparison checklist', () => {
    const checklist = getRecallComparisonChecklist();
    expect(checklist.length).toBeGreaterThan(5);
    expect(checklist.join(' ')).toContain('model number');
    expect(checklist.join(' ')).toContain('remedy');
  });

  it('explains that recall search is not a safety certification', () => {
    expect(getRecallSafetyNotice()).toContain('not a safety certification');
    expect(getRecallScopeNotice()).toContain('does not run a live');
  });

  it('warns users to keep purchase evidence private', () => {
    expect(getRecallEvidenceNotice()).toContain('order numbers');
    expect(getRecallEvidenceNotice()).toContain('home address');
  });

  it('covers all product categories and regions', () => {
    expect(PRODUCT_CATEGORIES.length).toBeGreaterThan(6);
    expect(RECALL_REGIONS.map((item) => item.id)).toEqual(expect.arrayContaining(['us', 'canada', 'uk', 'eu', 'australia', 'singapore', 'global', 'india']));
  });
});
