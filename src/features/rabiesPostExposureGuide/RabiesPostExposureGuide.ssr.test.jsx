import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RabiesPostExposureGuide from './RabiesPostExposureGuide.jsx';

describe('RabiesPostExposureGuide SSR safety', () => {
  it('renders cleanly without browser APIs, with single h1, emergency notice, and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RabiesPostExposureGuide />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Rabies Post-Exposure Public Health Referral');
    expect(html).toContain('Urgent Medical Assessment Comes First');
    expect(html).toContain('independent informational platform only');
    expect(html).toContain('https://ncdc.mohfw.gov.in/');
    expect(html).toContain('[VERIFIED]');
    expect(html).toContain('[UNAVAILABLE]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <RabiesPostExposureGuide initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading rabies referral guide');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <RabiesPostExposureGuide initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching source records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <RabiesPostExposureGuide initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display local guide view');
  });
});
