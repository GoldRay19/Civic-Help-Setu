import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/public-market-trader-licence-workspace.js';
import MarketTraderLicenceWorkspace from './MarketTraderLicenceWorkspace.jsx';
import { SAMPLE_SCENARIOS } from './catalog.js';

describe('MarketTraderLicenceWorkspace SSR & route contract (#5509)', () => {
  it('registers a valid unique auto-discovered Learn route without leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('public-market-trader-licence-workspace');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders safely on the server with non-official notice, versioned authority, and redacted export', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MarketTraderLicenceWorkspace
          initialCase={SAMPLE_SCENARIOS[0].caseRecord}
          initialTab="channels"
          referenceDate="2026-12-26"
        />
      </MemoryRouter>,
    );

    expect(html).toContain(
      'Public Market Trader Licence Fee Revision &amp; Renewal Objection Evidence Workspace',
    );
    expect(html).toContain('NEVER an official municipal assessment');
    expect(html).toContain('MCD-MKT-2025.2');
    expect(html).toContain('https://mcdonline.nic.in/');
    expect(html).toContain('https://pgms.delhi.gov.in/');
    const exportMatch = html.match(/<pre[^>]*data-testid="export-preview"[^>]*>([\s\S]*?)<\/pre>/);
    expect(exportMatch).not.toBeNull();
    const exportPreview = exportMatch[1];

    expect(exportPreview).toContain('[REDACTED-TRADER-NAME]');
    expect(exportPreview).not.toContain('Ramesh Verma');
    expect(exportPreview).not.toContain('07ABCDE1234F1Z5');
    expect(exportPreview).not.toContain('ABCDE1234F');
    expect(exportPreview).not.toContain('123456789012');
  });
});
