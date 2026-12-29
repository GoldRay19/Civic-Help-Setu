import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import AgriculturalSoilTestingGuide from './AgriculturalSoilTestingGuide.jsx';

describe('AgriculturalSoilTestingGuide SSR safety', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(<AgriculturalSoilTestingGuide />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Agricultural Soil Testing Sample Submission');
    expect(html).toContain('No live government portal submission');
    expect(html).toContain('soilhealth.dac.gov.in');
  });
});
