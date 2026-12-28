import { describe, expect, it } from 'vitest';
import {
  buildFoodLabelReview,
  FOOD_MARKETS,
  FOOD_MARKET_SOURCES,
  FOOD_TYPES,
  getFoodExportChecklist,
  getFoodMarket,
  getFoodMarketSources,
  getFoodSourceFreshness,
  LABEL_ELEMENTS,
  validateFoodReviewNote,
} from './foodLabelComplianceService';

describe('destination market and official source catalogue', () => {
  it('covers the United States, Canada, EU, UK, Australia / New Zealand and Singapore', () => {
    expect(FOOD_MARKETS.map((item) => item.id)).toEqual([
      'us', 'canada', 'eu', 'uk', 'australia-nz', 'singapore',
    ]);
  });

  it('provides official source links for each destination market', () => {
    for (const market of FOOD_MARKETS) {
      const sources = getFoodMarketSources(market.id);
      expect(sources.length).toBeGreaterThan(0);
      expect(sources.every((source) => source.url.startsWith('https://'))).toBe(true);
      expect(sources.every((source) => source.officialScope.length > 10)).toBe(true);
      expect(sources.every((source) => Boolean(source.lastVerified))).toBe(true);
    }
  });

  it('keeps US, Canada, EU, UK, Australia and Singapore allergen sources distinct', () => {
    expect(getFoodMarketSources('us').some((source) => source.id === 'us-fda-label')).toBe(true);
    expect(getFoodMarketSources('canada').some((source) => source.id === 'canada-allergens')).toBe(true);
    expect(getFoodMarketSources('eu').some((source) => source.id === 'eu-mandatory')).toBe(true);
    expect(getFoodMarketSources('uk').some((source) => source.id === 'uk-gov')).toBe(true);
    expect(getFoodMarketSources('australia-nz').some((source) => source.id === 'australia-fsanz')).toBe(true);
    expect(getFoodMarketSources('singapore').some((source) => source.id === 'singapore-sfa')).toBe(true);
  });

  it('returns null for an unknown market', () => {
    expect(getFoodMarket('unknown')).toBeNull();
    expect(getFoodMarketSources('unknown')).toEqual([]);
  });

  it('marks sources as review-soon and outdated when the verification date ages', () => {
    const source = FOOD_MARKET_SOURCES[0];
    expect(getFoodSourceFreshness(source, '2026-12-28').state).toBe('recent');
    expect(getFoodSourceFreshness(source, '2027-04-01').state).toBe('review-soon');
    expect(getFoodSourceFreshness(source, '2028-01-01').state).toBe('outdated');
    expect(getFoodSourceFreshness({}).state).toBe('unverified');
  });
});

describe('product-specific label review preparation', () => {
  it('generates a checklist without asserting compliance', () => {
    const result = buildFoodLabelReview({
      marketId: 'eu',
      productName: 'Roasted chickpea snack',
      foodType: 'prepacked',
      exportFormat: 'Retail prepacked label',
    });
    expect(result.ok).toBe(true);
    expect(result.review.market.id).toBe('eu');
    expect(result.review.status).toBe('not-a-compliance-assessment');
    expect(result.review.questions).toHaveLength(LABEL_ELEMENTS.length);
    expect(result.review.notice).toContain('does not determine compliance');
  });

  it('requires a valid market, product description, food type and export format', () => {
    const result = buildFoodLabelReview({});
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('keeps the review questions aligned with all important label elements', () => {
    expect(LABEL_ELEMENTS.map((item) => item.id)).toEqual(expect.arrayContaining([
      'product-name', 'ingredients', 'allergens', 'nutrition', 'net-quantity',
      'date-marking', 'operator', 'origin', 'claims', 'language', 'lot-code', 'warnings',
    ]));
    expect(LABEL_ELEMENTS.every((item) => item.question.endsWith('?'))).toBe(true);
  });

  it('builds a practical export readiness checklist', () => {
    const checklist = getFoodExportChecklist();
    expect(checklist.length).toBeGreaterThan(8);
    expect(checklist.join(' ')).toContain('allergen risk assessment');
    expect(checklist.join(' ')).toContain('destination Member State');
  });

  it('validates non-confidential internal notes and rejects personal data', () => {
    expect(validateFoodReviewNote('Importer to confirm translation and artwork proof.').ok).toBe(true);
    expect(validateFoodReviewNote('Call 9876543210').ok).toBe(false);
    expect(validateFoodReviewNote('buyer@example.com').ok).toBe(false);
    expect(validateFoodReviewNote('x'.repeat(501)).ok).toBe(false);
  });

  it('supports multiple food presentation types', () => {
    expect(FOOD_TYPES.map((item) => item.id)).toEqual(expect.arrayContaining([
      'prepacked', 'prepacked-direct-sale', 'non-prepacked', 'supplement', 'beverage', 'other',
    ]));
  });
});
