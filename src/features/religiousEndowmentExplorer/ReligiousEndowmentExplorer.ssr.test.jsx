import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ReligiousEndowmentExplorer from './ReligiousEndowmentExplorer.jsx';

describe('ReligiousEndowmentExplorer SSR (#6221)', () => {
  it('renders cleanly server-side without LanguageProvider and exposes exactly one h1', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ReligiousEndowmentExplorer />
      </MemoryRouter>
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Religious Endowment Asset Lease Notice');
    expect(html).toContain('PTR-PUN-COM-042');
    expect(html).toContain('Illustrative Reference Data Notice');
  });
});
