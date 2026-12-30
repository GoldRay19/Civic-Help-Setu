import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicTapWaterInterruptionAssistant from './PublicTapWaterInterruptionAssistant.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PublicTapWaterInterruptionAssistant SSR safety & route discovery', () => {
  it('registers a unique auto-discovered learn route without leading slash', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'public-tap-water-interruption-complaint-assistant'
    );
    expect(matches).toHaveLength(1);
    expect(typeof matches[0].load).toBe('function');
    expect(matches[0].path.startsWith('/')).toBe(false);
  });

  it('renders cleanly under SSR with single h1, disclaimer, and dated provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicTapWaterInterruptionAssistant />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Tap Water Interruption Notice and Complaint Assistant');
    expect(html).toContain('Independent Civic Guide');
    expect(html).toContain('2026-12-30');
    expect(html).toContain('NOT a government portal');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicTapWaterInterruptionAssistant initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading public tap water interruption assistant');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicTapWaterInterruptionAssistant initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No authority directory data loaded right now');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicTapWaterInterruptionAssistant initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to load official water supply source feed');
  });
});
