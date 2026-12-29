import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/irrigation-command-area-beneficiary-notice-explorer.js';
import IrrigationCommandAreaExplorer from './IrrigationCommandAreaExplorer.jsx';
import { createInitialIrrigationDataset } from './dataset.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('IrrigationCommandAreaExplorer SSR & route registry (#5610)', () => {
  it('registers a unique, auto-discovered /learn route', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('irrigation-command-area-beneficiary-notice-explorer');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(typeof routes[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((r) => r.path),
    );
    expect(allPaths.filter((p) => p === routes[0].path)).toHaveLength(1);
  });

  it('renders cleanly on SSR with map source/scale, provenance, out-of-scope notice, and parcel referral', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <IrrigationCommandAreaExplorer
          initialDataset={createInitialIrrigationDataset()}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('Public Water Irrigation Project Command Area');
    expect(html).toContain('NO automatic approval, certification, payment processing, or legal determination');
    expect(html).toContain('1:25,000');
    expect(html).toContain('Uncertain Parcel-Level Applicability');
    expect(html).toContain('2026-12-18');
  });
});
