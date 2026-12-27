import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import WeightsAndMeasuresGuide from './WeightsAndMeasuresGuide';

describe('WeightsAndMeasuresGuide SSR smoke test', () => {
  it('renders cleanly on the server with one h1 and privacy/provenance notices', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WeightsAndMeasuresGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Weights and Measures Verification Camp Schedule');
    expect(html).toContain('Verified legal framework vs. educational examples');
    expect(html).toContain('Privacy &amp; non-collection rule');
    expect(html).not.toContain('type="file"');
  });
});
