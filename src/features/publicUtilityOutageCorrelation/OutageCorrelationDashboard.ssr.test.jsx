import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import OutageCorrelationDashboard from './OutageCorrelationDashboard.jsx';

describe('OutageCorrelationDashboard SSR safety', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OutageCorrelationDashboard />
      </MemoryRouter>
    );
    expect(html).toContain('Public Utility Outage Correlation');
    expect(html).toContain('NOT a government service');
    expect(html).toContain('Synthetic Scenario');
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
  });
});
