import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import InternationalFoodLabelCompliance from './InternationalFoodLabelCompliance';

describe('InternationalFoodLabelCompliance page', () => {
  it('renders destination market selector and official source catalogue', () => {
    const html = renderToStaticMarkup(<InternationalFoodLabelCompliance />);
    expect(html).toContain('International Food Product Labelling and Allergen Compliance Starter');
    expect(html).toContain('Destination market');
    expect(html).toContain('United States');
    expect(html).toContain('FDA');
  });

  it('separates market-specific official guidance and source review dates', () => {
    const html = renderToStaticMarkup(<InternationalFoodLabelCompliance />);
    expect(html).toContain('Official guidance');
    expect(html).toContain('Last reviewed');
    expect(html).toContain('requirements must be checked');
  });

  it('provides a product-specific review builder without compliance verdict', () => {
    const html = renderToStaticMarkup(<InternationalFoodLabelCompliance />);
    expect(html).toContain('Create a destination label review');
    expect(html).toContain('Product name / generic description');
    expect(html).toContain('Generate review checklist');
    expect(html).toContain('not an automated label-compliance verdict');
  });

  it('communicates privacy and regulatory review limits', () => {
    const html = renderToStaticMarkup(<InternationalFoodLabelCompliance />);
    expect(html).toContain('supplier passwords');
    expect(html).toContain('does not certify a label');
    expect(html).toContain('qualified regulatory professional');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const route = readFileSync(new URL('../../learn/routes/international-food-label-compliance.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'international-food-label-compliance'");
    expect(route).toContain("import('../../features/international-food-label-compliance/InternationalFoodLabelCompliance.jsx')");
  });
});
