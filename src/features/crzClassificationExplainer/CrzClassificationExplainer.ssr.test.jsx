import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CrzClassificationExplainer from './CrzClassificationExplainer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('CrzClassificationExplainer SSR & LearnRoutes registration', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'crz-classification-development-notice-explainer',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toContain('Coastal Regulation Zone Classification');
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CrzClassificationExplainer />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Coastal Regulation Zone Classification and Development-Notice Explainer');
    expect(html).toContain('No Parcel-Level Legal Determinations');
    expect(html).toContain('112 (National Emergency)');
    expect(html).toContain('https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf');
    expect(html).toContain('https://czmp.ncscm.res.in/');
    expect(html).toContain('https://parivesh.nic.in/');
  });
});
