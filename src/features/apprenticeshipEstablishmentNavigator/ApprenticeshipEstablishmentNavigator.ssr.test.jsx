import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/apprenticeship-establishment-compliance-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('ApprenticeshipEstablishmentNavigator route registry & SSR render (#6217)', () => {
  it('registers a unique learn route and renders safe SSR HTML with authoritative disclosures', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path),
    );
    expect(allPaths.filter((p) => p === 'apprenticeship-establishment-compliance-navigator')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('apprenticeship-establishment-compliance-navigator');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: Component } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Component />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Verified Rule Reference');
    expect(html).toContain('Editorial Example (Not a Rule)');
    expect(html).toContain('https://www.apprenticeshipindia.gov.in/');
    expect(html).toContain('https://nats.education.gov.in/');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="data:');
  });
});
