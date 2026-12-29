import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import SeniorCitizenServiceAccessPlanner from './SeniorCitizenServiceAccessPlanner.jsx';

describe('SeniorCitizenServiceAccessPlanner SSR safety', () => {
  it('renders complete static HTML without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SeniorCitizenServiceAccessPlanner />
      </MemoryRouter>,
    );
    expect(html).toContain('<h1');
    expect(html).toContain('Senior Citizen Service Access Coordination');
    expect(html).toContain('14567');
    expect(html).toContain('112');
    expect(html).toContain('Informational Guidance Only');
  });
});
