import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/state-service-charter-portal.js';
import ServiceCharterPortal from './ServiceCharterPortal.jsx';
import { createInitialRegistryState } from './catalog.js';

describe('ServiceCharterPortal SSR & route registry (#5646)', () => {
  it('registers a valid auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('state-service-charter-portal');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with notices, official sources, and zero compliance score claims', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ServiceCharterPortal initialState={createInitialRegistryState()} />
      </MemoryRouter>,
    );

    expect(html).toContain('Public State Government Service Charter Revision');
    expect(html).toContain('NO official accreditation');
    expect(html).toContain('never calculates, infers, ranks');
    expect(html).toContain('https://aaplesarkar.mahaonline.gov.in/en/Home/RTSActs');
    expect(html).toContain('Stale (Needs Re-verification)');
    expect(html).toContain('Conflicting Sources');
    expect(html).toContain('Unavailable at Source');
  });
});
