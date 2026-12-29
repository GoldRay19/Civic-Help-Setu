import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import BuildingOccupancyFireComplianceNavigator from './BuildingOccupancyFireComplianceNavigator.jsx';

describe('BuildingOccupancyFireComplianceNavigator SSR', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BuildingOccupancyFireComplianceNavigator />
      </MemoryRouter>
    );
    expect(html).toContain('Building Occupancy');
    expect(html).toContain('does NOT submit government applications');
    expect(html).toContain('101 or 112');
    expect(html).toContain('Explainable Decision Path');
  });
});
