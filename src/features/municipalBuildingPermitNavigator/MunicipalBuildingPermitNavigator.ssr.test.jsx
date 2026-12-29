import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MunicipalBuildingPermitNavigator from './MunicipalBuildingPermitNavigator.jsx';

describe('MunicipalBuildingPermitNavigator SSR safety', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalBuildingPermitNavigator />
      </MemoryRouter>
    );
    expect(html).toContain('Municipal Building Permit');
    expect(html).toContain('Not a Government Portal');
    expect(html).toContain('no government affiliation');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
