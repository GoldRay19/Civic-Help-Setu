import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/community-asset-lease-register.js';
import CommunityAssetLeaseRegister from './CommunityAssetLeaseRegister.jsx';
import { SAMPLE_REGISTER_RECORDS } from './catalog.js';

function renderSsr(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <CommunityAssetLeaseRegister {...props} />
    </MemoryRouter>,
  );
}

describe('CommunityAssetLeaseRegister SSR & route registry (#5459)', () => {
  it('registers a valid auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('community-asset-lease-register');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with source provenance, layer distinctions, and masked references', () => {
    const html = renderSsr({ initialRecords: SAMPLE_REGISTER_RECORDS });

    expect(html).toContain('Public Community Asset Lease Renewal &amp; Fee Disclosure Register');
    expect(html).toContain('Public Official Record');
    expect(html).toContain('Community Observation (Unverified)');
    expect(html).toContain('Private User Note (Local Only)');
    expect(html).toContain('https://portal.mcgm.gov.in/');
    expect(html).toContain('EST/***/***/***18');
    expect(html).toContain('Not published — verify directly with issuing authority');
    expect(html).not.toContain('EST/HALL/2026/0418');
  });

  it('renders loading, error, unavailable-source, and empty states cleanly during SSR', () => {
    expect(renderSsr({ initialViewState: 'loading' })).toContain('Loading Register Records');
    expect(renderSsr({ initialViewState: 'error' })).toContain('Unable to Load Register Data');
    expect(renderSsr({ initialViewState: 'unavailable' })).toContain(
      'Authoritative Source Feed Temporarily Unavailable',
    );
    expect(renderSsr({ initialRecords: [] })).toContain('No Matching Register Records');
  });
});
