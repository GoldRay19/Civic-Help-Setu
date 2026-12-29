import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import StateOrganDonationPledgeNavigator from './StateOrganDonationPledgeNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('StateOrganDonationPledgeNavigator SSR safety & route discovery', () => {
  it('registers a unique auto-discovered learn route without leading slash', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'state-organ-donation-pledge-navigator'
    );
    expect(matches.length).toBe(1);
    expect(typeof matches[0].load).toBe('function');
    expect(matches[0].path.startsWith('/')).toBe(false);
  });

  it('renders cleanly under SSR with single h1, non-claims, and dated provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StateOrganDonationPledgeNavigator />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'State Organ Donation Pledge Registration and Family Communication Navigator'
    );
    expect(html).toContain('No Government Submission or Status Verification');
    expect(html).toContain('Medical Eligibility Decided by Authorized Professionals');
    expect(html).toContain('1800-11-4770');
    expect(html).toContain('2026-12-29');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <StateOrganDonationPledgeNavigator initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading organ donation navigator');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <StateOrganDonationPledgeNavigator initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No official source records loaded');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <StateOrganDonationPledgeNavigator initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to load organ donation source directory');
  });
});
