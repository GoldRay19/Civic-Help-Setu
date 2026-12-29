import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DrainageOutfallPollutionNavigator from './DrainageOutfallPollutionNavigator.jsx';

describe('DrainageOutfallPollutionNavigator SSR', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DrainageOutfallPollutionNavigator />
      </MemoryRouter>,
    );

    expect(html).toContain('Public Drainage Outfall Pollution Complaint');
    expect(html).toContain('does NOT submit complaints');
    expect(html).toContain('Route &amp; Authorities');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
