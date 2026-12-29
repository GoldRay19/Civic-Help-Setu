import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CoastalFisherRegistrationNavigator from './CoastalFisherRegistrationNavigator.jsx';

describe('CoastalFisherRegistrationNavigator SSR smoke test', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CoastalFisherRegistrationNavigator />
      </MemoryRouter>
    );
    expect(html).toContain('Coastal Fisher Registration');
    expect(html).toContain('Information &amp; Navigation Aid Only');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('https://dof.gov.in/');
    expect(html).toContain('https://nfdp.dof.gov.in/');
  });
});
