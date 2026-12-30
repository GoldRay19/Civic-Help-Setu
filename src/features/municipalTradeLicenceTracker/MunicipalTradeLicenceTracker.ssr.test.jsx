import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MunicipalTradeLicenceTracker from './MunicipalTradeLicenceTracker.jsx';

describe('MunicipalTradeLicenceTracker SSR', () => {
  it('renders cleanly to static markup without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalTradeLicenceTracker referenceDate="2026-12-30" />
      </MemoryRouter>,
    );
    expect(html).toContain('Municipal Trade Licence Renewal');
    expect(html).toContain('Read-Only Guidance');
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
