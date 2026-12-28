import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import OfficialNoticeTranslationVerification from './OfficialNoticeTranslationVerification.jsx';

const routeModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <OfficialNoticeTranslationVerification {...props} />
    </MemoryRouter>,
  );
}

describe('OfficialNoticeTranslationVerification SSR & route discovery (#7337)', () => {
  it('registers its auto-discovered conflict-free learn route', () => {
    const defs = Object.values(routeModules).flatMap((mod) => mod.default || []);
    const route = defs.find((d) => d.path === 'official-notice-translation-verification');
    expect(route).toBeTruthy();
    expect(typeof route.load).toBe('function');
  });

  it('renders valid SSR markup with single h1, precedence rule, static snapshot banner, and official HTTPS link', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Official Notice Translation &amp; Plain-Language Verification Workflow');
    expect(html).toContain('Original-Notice Precedence Rule');
    expect(html).toContain('Static Reference Snapshot (No Live Integration)');
    expect(html).toContain('https://egazette.gov.in/');
  });

  it('renders sources, version history, clauses, checklist, offline, loading, and error states safely in SSR', () => {
    const sourcesHtml = renderStatic({ initialTab: 'sources' });
    expect(sourcesHtml).toContain('STALE (&gt;180d)');
    expect(sourcesHtml).toContain('CONFLICTING');
    expect(sourcesHtml).toContain('EXPIRED');
    expect(sourcesHtml).toContain('UNAVAILABLE');
    expect(sourcesHtml).toContain('MISSING');

    const checklistHtml = renderStatic({ initialTab: 'checklist' });
    expect(checklistHtml).toContain('href="/learn/translation-quality-tournament"');
    expect(checklistHtml).toContain('href="/learn/notice-deadline-planner"');

    expect(renderStatic({ initialTab: 'clauses' })).toContain('Plain-language Hindi');
    expect(renderStatic({ initialTab: 'history' })).toContain('v1.2');
    expect(renderStatic({ simulateOffline: true })).toContain('[OFFLINE]');
    expect(renderStatic({ initialViewState: 'loading' })).toContain('Loading notice verification workflow');
    expect(renderStatic({ initialViewState: 'error' })).toContain('Unable to render this workflow view');
  });
});
