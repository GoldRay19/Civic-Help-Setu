import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicHousingAllotmentExplorer from './PublicHousingAllotmentExplorer.jsx';

function renderSSR(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <PublicHousingAllotmentExplorer
        storage={{ getItem: () => null, setItem: () => {}, removeItem: () => {} }}
        actor={null}
        {...props}
      />
    </MemoryRouter>
  );
}

describe('PublicHousingAllotmentExplorer SSR rendering (#6130)', () => {
  it('renders independent disclaimer, all 5 separated jurisdiction tiers, and freshness badges', () => {
    const html = renderSSR();
    expect(html).toContain('independent civic-information platform');
    expect(html).toContain('Skip to main content');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('National');
    expect(html).toContain('State / UT');
    expect(html).toContain('District');
    expect(html).toContain('Municipal / ULB');
    expect(html).toContain('Housing Agency / Authority');
    expect(html).toContain('Stale — Needs Re-check');
    expect(html).toContain('Conflicting Sources');
    expect(html).toContain('Superseded (History Only)');
    expect(html).toContain('Incomplete Record');
    expect(html).toContain('Source Unavailable');
    expect(html).toContain('General Guidance (Non-binding)');
  });

  it('renders loading, offline, empty, and error states cleanly', () => {
    expect(renderSSR({ initialStatus: 'loading' })).toContain('Loading public housing reference records');
    expect(renderSSR({ initialStatus: 'offline' })).toContain('Offline mode:');
    expect(renderSSR({ initialStatus: 'empty' })).toContain('No matching housing allotment records');
    expect(renderSSR({ initialStatus: 'error' })).toContain('Unable to load latest records.');
  });
});
