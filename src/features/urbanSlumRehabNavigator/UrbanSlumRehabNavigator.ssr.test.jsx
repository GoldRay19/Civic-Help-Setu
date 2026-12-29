import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import UrbanSlumRehabNavigator from './UrbanSlumRehabNavigator.jsx';

describe('UrbanSlumRehabNavigator SSR safety', () => {
  it('renders cleanly on the server with one h1 and the non-authority disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <UrbanSlumRehabNavigator />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Urban Slum Rehabilitation Survey, Objection &amp; Allotment Record Navigator');
    expect(html).toContain('NOT a government authority');
    expect(html).toContain('Step-by-Step Rehabilitation Process');
  });
});
