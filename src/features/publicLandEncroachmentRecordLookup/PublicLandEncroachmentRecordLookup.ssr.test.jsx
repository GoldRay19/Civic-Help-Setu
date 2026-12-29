import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicLandEncroachmentRecordLookup from './PublicLandEncroachmentRecordLookup.jsx';

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <PublicLandEncroachmentRecordLookup {...props} />
    </MemoryRouter>,
  );
}

describe('PublicLandEncroachmentRecordLookup SSR safety (#6953)', () => {
  it('renders valid static markup with single h1, scope notice, and official HTTPS links', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Land Encroachment Record Lookup');
    expect(html).toContain('Not a Government Service or Legal Determination');
    expect(html).toContain('https://pgportal.gov.in/');
    expect(html).toContain('Rule version:');
  });

  it('renders sources tab with stale, incomplete, conflicting, and unavailable flags', () => {
    const html = renderStatic({ initialTab: 'sources' });
    expect(html).toContain('Stale (&gt;180 days)');
    expect(html).toContain('Incomplete');
    expect(html).toContain('Conflicting');
    expect(html).toContain('Unavailable');
  });

  it('renders offline, loading, error, tracker, and escalation cross-links safely in SSR', () => {
    const offlineHtml = renderStatic({ simulateOffline: true });
    expect(offlineHtml).toContain('You are currently offline');

    const loadingHtml = renderStatic({ initialLoadState: 'loading' });
    expect(loadingHtml).toContain('Loading land record pathway');

    const errorHtml = renderStatic({ simulateLoadError: true });
    expect(errorHtml).toContain('Could not load public land pathway catalog');

    const trackerHtml = renderStatic({ initialTab: 'tracker' });
    expect(trackerHtml).toContain('Privacy-Safe Local Tracking Notes');
    expect(trackerHtml).toContain('Source Correction Report Draft');

    const escalationHtml = renderStatic({ initialTab: 'escalation' });
    expect(escalationHtml).toContain('href="/land-record-certified-copy-preparation"');
    expect(escalationHtml).toContain('href="/learn/wetland-encroachment-routing-guide"');
    expect(escalationHtml).toContain('href="/community-pond-encroachment"');
  });
});
