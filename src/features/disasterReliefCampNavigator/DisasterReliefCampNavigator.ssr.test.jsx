import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DisasterReliefCampNavigator from './DisasterReliefCampNavigator.jsx';

describe('DisasterReliefCampNavigator SSR', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DisasterReliefCampNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Disaster relief camp registration and entitlement status navigator');
    expect(html).toContain('No entitlement determination');
  });
});
