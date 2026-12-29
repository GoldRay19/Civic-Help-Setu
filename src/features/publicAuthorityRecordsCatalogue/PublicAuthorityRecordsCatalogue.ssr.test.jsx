import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeDefs from '../../learn/routes/public-authority-records-request-disclosure-catalogue.js';
import PublicAuthorityRecordsCatalogue from './PublicAuthorityRecordsCatalogue.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PublicAuthorityRecordsCatalogue SSR & route registry (#7508)', () => {
  it('renders safely on the server with one h1, scope boundary, and uncertainty/version metadata', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicAuthorityRecordsCatalogue />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Authority Records Request and Disclosure Catalogue');
    expect(html).toContain('Informational Guidance vs. Official Action');
    expect(html).toContain('Rule Version');
    expect(html).toContain('Last Verified Ref');
    expect(html).toContain('[VERIFIED]');
    expect(html).toContain('[OUTDATED]');
  });

  it('renders offline notice cleanly during SSR when initialOffline is true', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicAuthorityRecordsCatalogue initialOffline />
      </MemoryRouter>,
    );
    expect(html).toContain('[OFFLINE]');
  });

  it('registers a unique, slash-free path with zero collisions in src/learn/routes', () => {
    const myPath = routeDefs[0].path;
    expect(myPath).toBe('public-authority-records-request-disclosure-catalogue');
    expect(myPath.startsWith('/')).toBe(false);

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === myPath)).toHaveLength(1);
  });
});
