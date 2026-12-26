import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LearnIndex } from '../../learn/LearnRoutes.jsx';
import GovernmentHostelOccupancyExplorer from './GovernmentHostelOccupancyExplorer.jsx';

describe('GovernmentHostelOccupancyExplorer SSR safety', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <GovernmentHostelOccupancyExplorer referenceDate="2026-12-26" />
    );
    expect(html).toContain('Government Hostel Occupancy Rule');
    expect(html).toContain('Privacy Boundary');
    expect(html).toContain('<caption');
  });

  it('appears in LearnIndex route registry with link to /learn/government-hostel-occupancy-explorer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LearnIndex />
      </MemoryRouter>
    );
    expect(html).toContain('href="/learn/government-hostel-occupancy-explorer"');
  });
});
