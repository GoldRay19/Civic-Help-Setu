import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicHealthFacilityContinuityNavigator from './PublicHealthFacilityContinuityNavigator.jsx';

describe('PublicHealthFacilityContinuityNavigator SSR', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicHealthFacilityContinuityNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Health Facility Continuity');
    expect(html).toContain('tel:112');
    expect(html).toContain('tel:108');
    expect(html).toContain('No Diagnosis or Treatment Advice');
  });
});
