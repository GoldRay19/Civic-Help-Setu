import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import FisheriesLandingCentreDirectory from './FisheriesLandingCentreDirectory.jsx';

describe('FisheriesLandingCentreDirectory SSR', () => {
  it('renders cleanly without browser globals', () => {
    const html = renderToStaticMarkup(<FisheriesLandingCentreDirectory />);
    expect(html).toContain('Fisheries Landing Centre Ice, Auction');
    expect(html).toContain('Ernakulam Coastal Landing Centre');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
