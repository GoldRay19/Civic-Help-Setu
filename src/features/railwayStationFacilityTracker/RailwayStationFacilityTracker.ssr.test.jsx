import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RailwayStationFacilityTracker from './RailwayStationFacilityTracker.jsx';

describe('RailwayStationFacilityTracker SSR safety', () => {
  it('renders cleanly to static HTML without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RailwayStationFacilityTracker />
      </MemoryRouter>,
    );
    expect(html).toContain('Railway Station Passenger Facility Complaint');
    expect(html).toContain('not a government authority');
  });
});
