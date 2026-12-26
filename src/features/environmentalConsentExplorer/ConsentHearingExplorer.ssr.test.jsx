import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import route from '../../learn/routes/environmental-consent-hearing-explorer.js';

describe('ConsentHearingExplorer route & SSR render', () => {
  it('registers a valid unique learn route and renders all core disclosures and panels safely', async () => {
    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('environmental-consent-hearing-explorer');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: Explorer } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Explorer />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('ece-skip-link');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('never prove legal compliance or non-compliance');
    expect(html).toContain('Similarly named projects kept separate');
    expect(html).toContain('SPCB/CZ/PH-2026/104');
    expect(html).toContain('OCR confidence 74%');
    expect(html).toContain('Plain-language accessible summary');
    expect(html).toContain('Annexure III');
    expect(html).toContain('Annexure V');
    expect(html).toContain('Annexure VI');
    expect(html).toContain('HTTP 404');
    expect(html).toContain('Draft');
    expect(html).toContain('Final');
    expect(html).toContain('Amended');
    expect(html).toContain('Superseded');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="ftp:');
  });
});
