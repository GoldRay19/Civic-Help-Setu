import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import UrbanPropertyTaxGuide from './UrbanPropertyTaxGuide.jsx';

describe('UrbanPropertyTaxGuide SSR', () => {
  it('renders static markup safely without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <UrbanPropertyTaxGuide />
      </MemoryRouter>,
    );
    expect(html).toContain('Urban Property Tax Assessment Objection and Rebate Guide');
    expect(html).toContain('NOT affiliated with any municipal corporation');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
