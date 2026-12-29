import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicToiletContractTracker from './PublicToiletContractTracker.jsx';

describe('PublicToiletContractTracker SSR', () => {
  it('renders complete static HTML without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicToiletContractTracker />
      </MemoryRouter>
    );
    expect(html).toContain('Public Toilet Maintenance Contract and Service Quality Complaint Tracker');
    expect(html).toContain('[NO LIVE STATUS]');
    expect(html).toContain('https://mohua.gov.in/');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });

  it('renders error and loading states cleanly during SSR', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <PublicToiletContractTracker initialViewState="loading" />
      </MemoryRouter>
    );
    expect(loadingHtml).toContain('Loading tracker guidance');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <PublicToiletContractTracker initialViewState="error" />
      </MemoryRouter>
    );
    expect(errorHtml).toContain('PTCT_LOCAL_VIEW');
  });
});
