import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import StreetVendorCaseWorkspace from './StreetVendorCaseWorkspace.jsx';

describe('StreetVendorCaseWorkspace SSR (#5480)', () => {
  it('renders cleanly with renderToStaticMarkup without browser globals', () => {
    const html = renderToStaticMarkup(<StreetVendorCaseWorkspace />);
    expect(html).toContain('Public Street Vendor Survey Objection');
    expect(html).toContain('does NOT determine vending entitlement');
    expect(html).toContain('svcw-print-only');
  });
});
