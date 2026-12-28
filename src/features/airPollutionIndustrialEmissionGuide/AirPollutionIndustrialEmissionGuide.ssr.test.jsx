import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import AirPollutionIndustrialEmissionGuide from './AirPollutionIndustrialEmissionGuide.jsx';

describe('AirPollutionIndustrialEmissionGuide SSR', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <AirPollutionIndustrialEmissionGuide />
      </MemoryRouter>
    );
    expect(html).toContain('Air Pollution Industrial Emission Complaint');
    expect(html).toContain('Independent Informational Guide');
    expect(html).toContain('State-Aware Regulator Jurisdiction Finder');
  });
});
