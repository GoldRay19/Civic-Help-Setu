import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RailwayDisruptionSupportNavigator from './RailwayDisruptionSupportNavigator.jsx';

describe('RailwayDisruptionSupportNavigator SSR smoke', () => {
  it('renders static markup without window/localStorage access errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RailwayDisruptionSupportNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Railway Disruption &amp; Stranded Passenger Support Navigator');
    expect(html).toContain('No real-time train status feed connected');
    expect(html).toContain('https://enquiry.indianrail.gov.in/');
    expect(html).toContain('139');
  });
});
