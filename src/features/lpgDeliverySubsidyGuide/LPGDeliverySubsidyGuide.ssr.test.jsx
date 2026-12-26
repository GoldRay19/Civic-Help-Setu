import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import LPGDeliverySubsidyGuide from './LPGDeliverySubsidyGuide.jsx';

describe('LPGDeliverySubsidyGuide SSR safety', () => {
  it('renders cleanly with emergency guidance, disclaimer, transfer link, and provenance labels', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LPGDeliverySubsidyGuide asOfDate="2026-12-26" />
      </MemoryRouter>
    );

    expect(html).toContain('LPG Delivery Exception &amp; Subsidy Status Troubleshooting Guide');
    expect(html).toContain('1906');
    expect(html).toContain('112');
    expect(html).toContain('/lpg-connection-transfer-surrender');
    expect(html).toContain('User-entered note — NOT official case status');
    expect(html).toContain('Conflicting sources');
    expect(html).toContain('Superseded / historical');
    expect(html).toContain('Source unavailable / not read');
    expect(html).toContain('State / UT');
    expect(html).toContain('District');
    expect(html).toContain('Municipal / Local Body');
    expect(html).toContain('Agency-specific (OMC / Distributor)');
  });

  it('renders loading, empty, and error states cleanly in SSR', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <LPGDeliverySubsidyGuide initialLoadState="loading" asOfDate="2026-12-26" />
      </MemoryRouter>
    );
    expect(loadingHtml).toContain('Loading LPG source records');

    const emptyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <LPGDeliverySubsidyGuide initialLoadState="ready" initialRecords={[]} asOfDate="2026-12-26" />
      </MemoryRouter>
    );
    expect(emptyHtml).toContain('No matching source records');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <LPGDeliverySubsidyGuide initialLoadState="error" asOfDate="2026-12-26" />
      </MemoryRouter>
    );
    expect(errorHtml).toContain('Unable to load LPG source records');
    expect(errorHtml).toContain('Retry');
  });
});
