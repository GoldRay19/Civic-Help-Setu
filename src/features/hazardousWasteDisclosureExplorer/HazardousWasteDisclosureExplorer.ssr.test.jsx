import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HazardousWasteDisclosureExplorer from './HazardousWasteDisclosureExplorer.jsx';

describe('HazardousWasteDisclosureExplorer SSR', () => {
  it('renders cleanly on the server without window/localStorage access', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HazardousWasteDisclosureExplorer />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'Industrial Hazardous-Waste Authorization &amp; Annual-Return Disclosure Explorer',
    );
    expect(html).toContain('Disclosed Records Are Not On-Site Compliance Proof');
    expect(html).toContain('https://cpcb.nic.in/hazardous-waste/');
  });
});
