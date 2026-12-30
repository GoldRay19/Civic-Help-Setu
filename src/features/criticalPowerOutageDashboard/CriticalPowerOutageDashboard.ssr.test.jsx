import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CriticalPowerOutageDashboard from './CriticalPowerOutageDashboard.jsx';

describe('CriticalPowerOutageDashboard SSR', () => {
  it('renders cleanly on the server with one h1, provenance notice, and no leaked resident PII', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CriticalPowerOutageDashboard />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Critical Public-Service Power Outage Reporting');
    expect(html).toContain('NOT a live utility SCADA or dispatch feed');
    expect(html).not.toContain('maya.nair@example.org');
    expect(html).not.toContain('+91 98111 22334');
  });
});
