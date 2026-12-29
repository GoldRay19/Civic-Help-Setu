import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictBloodBankDirectory from './DistrictBloodBankDirectory.jsx';
import { createInitialDataset } from './catalog.js';
import routeEntries from '../../learn/routes/district-blood-bank-licence-directory.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DistrictBloodBankDirectory SSR & LearnRoutes auto-discovery (#6442)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter((p) => p === 'district-blood-bank-licence-directory');
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with all health states and explicit disclaimers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictBloodBankDirectory
          initialDataset={createInitialDataset()}
          referenceDate="2026-12-29"
        />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('does NOT connect to live blood-component stock');
    expect(html).toContain('[Fresh]');
    expect(html).toContain('[Due soon]');
    expect(html).toContain('[Stale]');
    expect(html).toContain('[Unavailable]');
    expect(html).toContain('[Conflict]');
    expect(html).toContain('[Missing]');
    expect(html).toContain('Conflicting Official Disclosures');
  });
});
