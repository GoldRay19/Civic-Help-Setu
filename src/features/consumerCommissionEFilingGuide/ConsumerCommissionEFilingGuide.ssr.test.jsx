import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ConsumerCommissionEFilingGuide from './ConsumerCommissionEFilingGuide.jsx';

describe('ConsumerCommissionEFilingGuide SSR', () => {
  it('renders statically without window/localStorage and includes single h1 and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ConsumerCommissionEFilingGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Consumer Commission E-Filing');
    expect(html).toContain('NOT a government portal');
  });
});
