import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/bridge-inspection-closure-hub.js';
import BridgeClosureHub from './BridgeClosureHub.jsx';
import { SAMPLE_BRIDGE_NOTICES } from './catalog.js';

describe('BridgeClosureHub SSR & route registry (#6229)', () => {
  it('registers a valid auto-discovered Learn route without leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('bridge-inspection-closure-hub');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with provenance, safety policy, emergency links, and semantic heading', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BridgeClosureHub />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Bridge Inspection Closure Notice &amp; Alternative Crossing Hub');
    expect(html).toContain('Illustrative demonstration dataset');
    expect(html).toContain('Structural safety &amp; privacy policy');
    expect(html).toContain('Contradictory traffic notices flagged for editorial review');
    expect(html).toContain('https://nhai.gov.in/');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('Screen-reader friendly corridor schematic');
  });

  it('renders loading, error, empty, stale, unavailable-source, amended detour, and Hindi states cleanly', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BridgeClosureHub initialLoading />
      </MemoryRouter>,
    );
    expect(loadingHtml).toContain('Loading bridge notices');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BridgeClosureHub initialError="Upstream notice feed offline" />
      </MemoryRouter>,
    );
    expect(errorHtml).toContain('Could not retrieve bridge notices');
    expect(errorHtml).toContain('Upstream notice feed offline');

    const emptyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BridgeClosureHub initialNotices={[]} />
      </MemoryRouter>,
    );
    expect(emptyHtml).toContain('No bridge notices match these filters');

    const staleNotice = SAMPLE_BRIDGE_NOTICES.find((n) => n.id === 'BR-IND-2026-601');
    const staleHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BridgeClosureHub initialNotices={[staleNotice]} />
      </MemoryRouter>,
    );
    expect(staleHtml).toContain('Stale verification warning');
    expect(staleHtml).toContain('Official notice source unavailable');
    expect(staleHtml).toContain('No authority-published detour available');

    const amendedNotice = SAMPLE_BRIDGE_NOTICES.find((n) => n.id === 'BR-IND-2026-302');
    const amendedHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BridgeClosureHub initialNotices={[amendedNotice]} />
      </MemoryRouter>,
    );
    expect(amendedHtml).toContain('Dockside Arterial Road (Updated Approved Diversion)');
    expect(amendedHtml).toContain('Superseded — do not use');

    const hindiHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BridgeClosureHub initialLanguage="hi" />
      </MemoryRouter>,
    );
    expect(hindiHtml).toContain('पुल निरीक्षण बंदी सूचना');
    expect(hindiHtml).toContain('रिवरफ्रंट बाईपास पुल');
  });
});
