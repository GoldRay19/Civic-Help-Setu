import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import CremationBurialTransparencyDirectory from './CremationBurialTransparencyDirectory.jsx';

describe('CremationBurialTransparencyDirectory SSR safety', () => {
  it('renders static markup without accessing browser-only globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CremationBurialTransparencyDirectory />
      </MemoryRouter>,
    );
    expect(html).toContain('Cremation and Burial Ground Service Transparency Directory');
    expect(html).toContain('No Live Status');
    expect(html).toContain('Not Government Affiliated');
    expect(html).toContain('role="tablist"');
  });
});
