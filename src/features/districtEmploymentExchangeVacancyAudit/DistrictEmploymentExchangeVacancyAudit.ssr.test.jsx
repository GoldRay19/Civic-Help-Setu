import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictEmploymentExchangeVacancyAudit from './DistrictEmploymentExchangeVacancyAudit.jsx';
import { createInitialDataset } from './catalog.js';
import routeEntries from '../../learn/routes/district-employment-exchange-vacancy-audit.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DistrictEmploymentExchangeVacancyAudit SSR & route discovery (#5617)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    expect(allPaths.filter((p) => p === 'district-employment-exchange-vacancy-audit')).toHaveLength(
      1,
    );
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with explicit conflict, stale, unavailable, and out-of-scope states', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictEmploymentExchangeVacancyAudit initialDataset={createInitialDataset()} />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Out of Scope');
    expect(html).toContain('does <strong>NOT</strong> decide legal rights');
    expect(html).toContain('Conflicting Official Disclosure');
    expect(html).toContain('Stale / Unavailable Records Visible');
    expect(html).toContain('Superseded');
    expect(html).toContain('User-Submitted (Unverified)');
  });
});
