import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RiverFloodplainNoticeGuide from './RiverFloodplainNoticeGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('RiverFloodplainNoticeGuide SSR & route registration', () => {
  it('registers its route module in LearnRoutes auto-discovery', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const found = defs.find((d) => d.path === 'river-floodplain-development-notice-guide');
    expect(found).toBeTruthy();
    expect(found.title).toContain('River Floodplain Development Notice');
    expect(typeof found.load).toBe('function');
  });

  it('renders cleanly on the server without window/localStorage access', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RiverFloodplainNoticeGuide />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('River Floodplain Development Notice');
    expect(html).toContain('Draft Proposals Are Not Final Legal Restrictions or Flood Forecasts');
    expect(html).toContain('112 (National Emergency)');
    expect(html).toContain('https://jalshakti-dowr.gov.in/');
    expect(html).toContain('https://cwc.gov.in/');
  });
});
