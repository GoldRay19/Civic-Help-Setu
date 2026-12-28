import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import InternationalServiceAnimalTravelGuide from './InternationalServiceAnimalTravelGuide';

describe('InternationalServiceAnimalTravelGuide page', () => {
  it('renders destination, animal category and travel mode selectors', () => {
    const html = renderToStaticMarkup(<InternationalServiceAnimalTravelGuide />);
    expect(html).toContain('International Service Animal Entry and Travel Documentation Guide');
    expect(html).toContain('Destination / return country');
    expect(html).toContain('Animal category');
    expect(html).toContain('Travel mode');
  });

  it('shows separate airline accommodation and government entry sources', () => {
    const html = renderToStaticMarkup(<InternationalServiceAnimalTravelGuide />);
    expect(html).toContain('Air Travel with Service Animals');
    expect(html).toContain('Bringing a Dog into the United States');
    expect(html).toContain('Official guidance');
    expect(html).toContain('Last reviewed');
  });

  it('provides a copy-ready airline request builder', () => {
    const html = renderToStaticMarkup(<InternationalServiceAnimalTravelGuide />);
    expect(html).toContain('Prepare a service-animal request');
    expect(html).toContain('Route / flight sector');
    expect(html).toContain('Prepare airline inquiry');
  });

  it('communicates no-entry-approval and privacy limits', () => {
    const html = renderToStaticMarkup(<InternationalServiceAnimalTravelGuide />);
    expect(html).toContain('diagnosis details');
    expect(html).toContain('not an animal-health import permit');
    expect(html).toContain('does not certify service-animal status');
  });

  it('registers the feature through the auto-discovered Learn route', () => {
    const route = readFileSync(new URL('../../learn/routes/international-service-animal-travel-guide.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'international-service-animal-travel-guide'");
    expect(route).toContain("import('../../features/international-service-animal-travel-guide/InternationalServiceAnimalTravelGuide.jsx')");
  });
});
