import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/state-public-housing-tracker.js';
import StatePublicHousingTracker from './StatePublicHousingTracker.jsx';

describe('StatePublicHousingTracker SSR & route registry (#5458)', () => {
  it('registers a valid auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('state-public-housing-tracker');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with disclosures, provenance, origin labels, and warnings', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StatePublicHousingTracker />
      </MemoryRouter>,
    );

    expect(html).toContain('State Public Housing Allotment Waiting List &amp; Grievance Process Transparency Tracker');
    expect(html).toContain('Non-determination notice:');
    expect(html).toContain('Privacy guardrail:');
    expect(html).toContain('Illustrative records notice:');
    expect(html).toContain('Official Record');
    expect(html).toContain('Community Observation');
    expect(html).toContain('Private Note');
    expect(html).toContain('Stale source warning:');
    expect(html).toContain('Unavailable source warning:');
    expect(html).toContain('https://housing.mhada.gov.in/');
  });
});
