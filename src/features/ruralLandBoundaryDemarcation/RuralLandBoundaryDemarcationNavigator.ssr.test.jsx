import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RuralLandBoundaryDemarcationNavigator from './RuralLandBoundaryDemarcationNavigator.jsx';

describe('RuralLandBoundaryDemarcationNavigator SSR', () => {
  it('renders cleanly during static server-side rendering without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RuralLandBoundaryDemarcationNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Rural Land Boundary Demarcation');
    expect(html).toContain('Not a title determination');
    expect(html).toContain('UP Revenue Code, 2006');
  });
});
