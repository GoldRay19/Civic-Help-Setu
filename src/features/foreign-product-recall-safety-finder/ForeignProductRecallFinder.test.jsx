import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ForeignProductRecallFinder from './ForeignProductRecallFinder';

describe('ForeignProductRecallFinder page', () => {
  it('renders international recall source filters and product search', () => {
    const html = renderToStaticMarkup(<ForeignProductRecallFinder />);
    expect(html).toContain('Foreign Product Recall and Consumer Safety Alert Finder');
    expect(html).toContain('Region / market');
    expect(html).toContain('Product category');
    expect(html).toContain('United States');
    expect(html).toContain('Canada');
  });

  it('shows official source scope, search tips and remedy guidance', () => {
    const html = renderToStaticMarkup(<ForeignProductRecallFinder />);
    expect(html).toContain('Official scope');
    expect(html).toContain('How to search');
    expect(html).toContain('What to do if you find a match');
    expect(html).toContain('Last verified');
  });

  it('provides product model and batch identifier inputs', () => {
    const html = renderToStaticMarkup(<ForeignProductRecallFinder />);
    expect(html).toContain('Product name');
    expect(html).toContain('Brand / manufacturer');
    expect(html).toContain('Model / product code');
    expect(html).toContain('Lot / batch / serial range');
  });

  it('communicates no-live-search and safety limitations', () => {
    const html = renderToStaticMarkup(<ForeignProductRecallFinder />);
    expect(html).toContain('does not run a live cross-country product search');
    expect(html).toContain('not a safety certification');
    expect(html).toContain('not thereby proven safe');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const route = readFileSync(new URL('../../learn/routes/foreign-product-recall-safety-finder.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'foreign-product-recall-safety-finder'");
    expect(route).toContain("import('../../features/foreign-product-recall-safety-finder/ForeignProductRecallFinder.jsx')");
  });
});
