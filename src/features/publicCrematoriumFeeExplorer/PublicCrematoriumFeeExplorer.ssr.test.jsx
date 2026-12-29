import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PublicCrematoriumFeeExplorer from './PublicCrematoriumFeeExplorer.jsx';

describe('PublicCrematoriumFeeExplorer SSR safety', () => {
  it('renders cleanly on the server without browser-only globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicCrematoriumFeeExplorer />
      </MemoryRouter>,
    );
    expect(html).toContain(
      'Public Crematorium and Burial Ground Service Standards and Fee Disclosure Explorer',
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('No Live Status');
    expect(html).toContain('[DEMO SAMPLE]');
    expect(html).toContain('https://mcdonline.nic.in/portal/cremationDetails');
  });
});
