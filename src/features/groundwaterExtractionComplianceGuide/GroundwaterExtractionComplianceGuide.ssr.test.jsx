import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import GroundwaterExtractionComplianceGuide from './GroundwaterExtractionComplianceGuide.jsx';

describe('GroundwaterExtractionComplianceGuide SSR (#6876)', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/groundwater-extraction-permission-compliance-guide']}>
        <GroundwaterExtractionComplianceGuide />
      </MemoryRouter>,
    );
    expect(html).toContain('Groundwater Extraction Permission');
    expect(html).toContain('Not a government service or legal determination');
    expect(html).toContain('Session-only by default');
    expect(html).toContain('https://antharjala.karnataka.gov.in/');
  });
});
