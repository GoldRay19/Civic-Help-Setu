import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HeatwaveWorkerProtectionGrievanceGuide from './HeatwaveWorkerProtectionGrievanceGuide.jsx';

describe('HeatwaveWorkerProtectionGrievanceGuide SSR (#7323)', () => {
  it('renders cleanly on the server without window/browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HeatwaveWorkerProtectionGrievanceGuide />
      </MemoryRouter>,
    );
    expect(html).toContain('Heatwave Public Facility');
    expect(html).toContain('not affiliated with any government agency');
    expect(html).toContain('href="tel:112"');
    expect(html).toContain('href="tel:108"');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
