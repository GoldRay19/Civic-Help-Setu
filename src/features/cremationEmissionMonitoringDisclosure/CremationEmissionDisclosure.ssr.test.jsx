import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CremationEmissionDisclosure from './CremationEmissionDisclosure.jsx';
import { LearnIndex } from '../../learn/LearnRoutes.jsx';
import routeDef from '../../learn/routes/cremation-ground-emission-monitoring-disclosure.js';

describe('CremationEmissionDisclosure SSR', () => {
  it('renders cleanly without window/localStorage, with one h1, accessible roles, and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CremationEmissionDisclosure />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('Not an official filing or compliance verdict');
    expect(html).toContain('Illustrative sample');
    expect(html).toContain('Public Cremation Ground Environmental Compliance');
    expect(html).toContain('Stale (');
    expect(html).toContain('Source unavailable');
  });

  it('registers a valid unique route entry with LearnIndex', () => {
    expect(routeDef).toHaveLength(1);
    expect(routeDef[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDef[0].load).toBe('function');

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LearnIndex items={routeDef} />
      </MemoryRouter>
    );
    expect(html).toContain(`href="/learn/${routeDef[0].path}"`);
  });

  it('renders loading and error states cleanly in SSR', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CremationEmissionDisclosure loading />
      </MemoryRouter>
    );
    expect(loadingHtml).toContain('Loading disclosure metadata');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CremationEmissionDisclosure error="Registry temporarily unreachable" />
      </MemoryRouter>
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('Registry temporarily unreachable');
  });
});
