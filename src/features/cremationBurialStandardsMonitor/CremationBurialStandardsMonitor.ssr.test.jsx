import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/district-cremation-burial-service-standards-monitor.js';
import CremationBurialStandardsMonitor from './CremationBurialStandardsMonitor.jsx';

const allRouteFiles = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('CremationBurialStandardsMonitor SSR & route registry (#5455)', () => {
  it('registers a unique auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('district-cremation-burial-service-standards-monitor');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteFiles)
      .flatMap((m) => m.default || [])
      .map((d) => d.path);
    expect(allPaths.filter((p) => p === routes[0].path)).toHaveLength(1);
  });

  it('renders cleanly on the server with non-replacement, privacy, and source provenance notices', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CremationBurialStandardsMonitor persist={false} />
      </MemoryRouter>,
    );

    expect(html).toContain(
      'District Public Cremation &amp; Burial Facility Service Standards Disclosure Monitor',
    );
    expect(html).toContain('Does not replace the responsible authority');
    expect(html).toContain('Privacy protection — no sensitive inputs');
    expect(html).toContain('https://portal.mcgm.gov.in/');
    expect(html).toContain('Official Source Provenance');
    expect(html).toContain('Publication date');
    expect(html).toContain('Effective date');
    expect(html).toContain('Last verified date');
    expect(html).toContain('Unverified — Not Official');
    expect(html).toContain('Private — Local Only');
  });
});
