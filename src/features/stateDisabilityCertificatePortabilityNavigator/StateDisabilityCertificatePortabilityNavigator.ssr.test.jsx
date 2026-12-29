import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import StateDisabilityCertificatePortabilityNavigator from './StateDisabilityCertificatePortabilityNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('StateDisabilityCertificatePortabilityNavigator SSR & route registration', () => {
  it('auto-registers a unique route under src/learn/routes', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'state-disability-certificate-renewal-portability-navigator',
    );
    expect(matches).toHaveLength(1);
    expect(typeof matches[0].load).toBe('function');
    expect(matches[0].title).toContain('Disability Certificate');
  });

  it('renders valid SSR HTML with one h1, disclaimer, and privacy boundary', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StateDisabilityCertificatePortabilityNavigator asOfDate="2026-12-29" />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('State Disability Certificate Renewal, Reassessment');
    expect(html).toContain('does not submit disability certificate or UDID applications');
    expect(html).toContain('No Sensitive Medical Records Stored');
    expect(html).toContain('id="dc-nav-main"');
  });
});
