import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/dam-safety-inspection-hub.js';
import DamSafetyHub from './DamSafetyHub.jsx';
import { SAMPLE_DAM_SAFETY_NOTICES } from './catalog.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', {
  eager: true,
});

describe('DamSafetyHub SSR & route registry (#6210)', () => {
  it('registers a unique auto-discovered Learn route without collisions', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('dam-safety-inspection-hub');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path),
    );
    expect(
      allPaths.filter((p) => p === 'dam-safety-inspection-hub'),
    ).toHaveLength(1);
  });

  it('renders cleanly on the server with semantic heading, separation, official links, and no restricted drafts', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DamSafetyHub />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Dam Safety Inspection Notice');
    expect(html).toContain('Illustrative demonstration dataset');
    expect(html).toContain('Emergency warnings (separate from routine maintenance)');
    expect(html).toContain('Routine maintenance &amp; scheduled inspection notices');
    expect(html).toContain('Official source record (approved for public release)');
    expect(html).toContain('Editorial explanation (not an official order)');
    expect(html).toContain('Duplicate dam name detected across jurisdictions');
    expect(html).toContain('Multi-state river basin coordination note');
    expect(html).toContain('https://cwc.gov.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://pgportal.gov.in/');
    expect(html).toContain('Plain-language dam safety glossary');
    // Unapproved internal draft must NEVER leak
    expect(html).not.toContain('DAM-INTERNAL-999');
    expect(html).not.toContain('Unapproved Internal Draft Dam');
  });

  it('renders loading, error, empty, stale, unavailable, withdrawn, superseded, and Hindi states', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamSafetyHub initialLoading />
      </MemoryRouter>,
    );
    expect(loadingHtml).toContain('Loading dam safety notices');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamSafetyHub initialError="Upstream basin feed offline" />
      </MemoryRouter>,
    );
    expect(errorHtml).toContain('Could not retrieve dam safety notices');
    expect(errorHtml).toContain('Upstream basin feed offline');

    const emptyHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamSafetyHub initialNotices={[]} />
      </MemoryRouter>,
    );
    expect(emptyHtml).toContain('No dam safety notices match these filters');

    const stale = SAMPLE_DAM_SAFETY_NOTICES.find((n) => n.id === 'DS-PB-2026-405');
    const staleHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamSafetyHub initialNotices={[stale]} />
      </MemoryRouter>,
    );
    expect(staleHtml).toContain('Stale verification warning');
    expect(staleHtml).toContain('Official source / bulletin currently unavailable');

    const withdrawn = SAMPLE_DAM_SAFETY_NOTICES.find(
      (n) => n.id === 'DS-UP-2026-203',
    );
    const withdrawnHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamSafetyHub initialNotices={[withdrawn]} />
      </MemoryRouter>,
    );
    expect(withdrawnHtml).toContain('Notice withdrawn by issuing authority');

    const superseded = SAMPLE_DAM_SAFETY_NOTICES.find(
      (n) => n.id === 'DS-MH-2026-108-R1',
    );
    const supersededHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamSafetyHub initialNotices={[superseded]} />
      </MemoryRouter>,
    );
    expect(supersededHtml).toContain('Superseded notice');

    const hindiHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamSafetyHub initialLanguage="hi" />
      </MemoryRouter>,
    );
    expect(hindiHtml).toContain('सार्वजनिक बांध सुरक्षा निरीक्षण सूचना');
    expect(hindiHtml).toContain('सूर्या जलाशय बांध');
  });
});
