import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import GroundwaterExtractionBorewellGuide from './GroundwaterExtractionBorewellGuide.jsx';

describe('GroundwaterExtractionBorewellGuide SSR smoke', () => {
  it('renders safely on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GroundwaterExtractionBorewellGuide />
      </MemoryRouter>,
    );
    expect(html).toContain('Groundwater Extraction Permission');
    expect(html).toContain('Not a government service or legal approval');
    expect(html).toContain('112');
  });
});
