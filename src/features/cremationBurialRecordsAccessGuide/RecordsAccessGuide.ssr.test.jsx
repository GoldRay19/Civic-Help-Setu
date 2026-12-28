import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RecordsAccessGuide from './RecordsAccessGuide.jsx';
import routeDefs from '../../learn/routes/municipal-cremation-burial-records-access-guide.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('cremationBurialRecordsAccessGuide SSR & route registry', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [route] = routeDefs;
    expect(route.path).toBe('municipal-cremation-burial-records-access-guide');
    expect(route.path.startsWith('/')).toBe(false);
    expect(typeof route.title).toBe('string');
    expect(typeof route.load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === route.path)).toHaveLength(1);
  });

  it('renders valid static markup with single h1, non-government disclaimer, and official URLs', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RecordsAccessGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Municipal Cremation Ground and Burial Service Records Access Guide');
    expect(html).toContain('NOT a government portal');
    expect(html).toContain('Not an emergency dispatch system');
    expect(html).toContain('https://mcdonline.nic.in/portal');
  });

  it('renders every tab plus loading, empty, and error states cleanly via SSR', () => {
    for (const tab of [
      'guide',
      'documents',
      'stages',
      'escalation',
      'sources',
      'correction',
      'glossary',
    ]) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <RecordsAccessGuide initialTab={tab} />
        </MemoryRouter>,
      );
      expect(html).toContain('role="tablist"');
      expect(html).toContain(`id="cbrg-panel-${tab}"`);
    }

    const sourcesHtml = renderToStaticMarkup(
      <MemoryRouter>
        <RecordsAccessGuide initialTab="sources" />
      </MemoryRouter>,
    );
    expect(sourcesHtml).toContain('[OUTDATED]');
    expect(sourcesHtml).toContain('[CONFLICT]');
    expect(sourcesHtml).toContain('[UNAVAILABLE]');
    expect(sourcesHtml).toContain('[INCOMPLETE]');

    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <RecordsAccessGuide initialTab="sources" initialState="loading" />
      </MemoryRouter>,
    );
    expect(loadingHtml).toContain('aria-busy="true"');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <RecordsAccessGuide initialTab="sources" initialState="error" />
      </MemoryRouter>,
    );
    expect(errorHtml).toContain('role="alert"');

    const emptyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <RecordsAccessGuide initialTab="sources" initialState="empty" />
      </MemoryRouter>,
    );
    expect(emptyHtml).toContain('No matching source entries');
  });
});
