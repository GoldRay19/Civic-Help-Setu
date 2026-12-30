import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import GroundwaterBorewellComplianceGuide from './GroundwaterBorewellComplianceGuide.jsx';

describe('GroundwaterBorewellComplianceGuide SSR', () => {
  it('renders cleanly on the server with one h1, disclaimer, and no unsafe HTML patterns', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GroundwaterBorewellComplianceGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Groundwater Extraction Permission');
    expect(html).toContain('not a government service');
    expect(html).toContain('112');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
