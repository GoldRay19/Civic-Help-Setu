import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import UrbanFloodingHotspotAccountability from './UrbanFloodingHotspotAccountability.jsx';

describe('UrbanFloodingHotspotAccountability SSR safety', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <UrbanFloodingHotspotAccountability />
      </MemoryRouter>,
    );
    expect(html).toContain('Urban Flooding Hotspot Reporting');
    expect(html).toContain('Not a government portal');
    expect(html).toContain('https://ndma.gov.in/');
  });
});
