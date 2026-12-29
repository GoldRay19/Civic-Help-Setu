import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import StreetVendorCovTvcGuide from './StreetVendorCovTvcGuide.jsx';

describe('StreetVendorCovTvcGuide SSR', () => {
  it('renders cleanly on the server without window or localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StreetVendorCovTvcGuide />
      </MemoryRouter>,
    );
    expect(html).toContain('Street Vendor Certificate of Vending');
    expect(html).toContain('Independent Informational Platform');
    expect(html).toContain('Jurisdiction-Aware Street Vendor Workflow Router');
    expect(html).toContain('Admin Maintenance (Local Preview)');
  });
});
