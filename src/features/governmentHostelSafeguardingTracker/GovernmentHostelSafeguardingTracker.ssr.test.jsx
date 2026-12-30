import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import GovernmentHostelSafeguardingTracker from './GovernmentHostelSafeguardingTracker.jsx';

describe('GovernmentHostelSafeguardingTracker SSR safety', () => {
  it('renders cleanly under Node SSR without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GovernmentHostelSafeguardingTracker />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Not a Government Authority');
    expect(html).toContain('112');
    expect(html).toContain('1098');
    expect(html).toContain('1800-180-5522');
  });
});
