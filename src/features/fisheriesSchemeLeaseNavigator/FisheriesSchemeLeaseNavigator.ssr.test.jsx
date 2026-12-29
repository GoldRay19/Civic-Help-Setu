import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import FisheriesSchemeLeaseNavigator from './FisheriesSchemeLeaseNavigator.jsx';

describe('FisheriesSchemeLeaseNavigator SSR safety', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <FisheriesSchemeLeaseNavigator referenceDate="2026-12-29" />
      </MemoryRouter>,
    );
    expect(html).toContain('Fisheries Beneficiary Scheme &amp; Pond Lease Notice Navigator');
    expect(html).toContain('Informational Guide Only');
    expect(html).toContain('National Fisheries Digital Platform');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
