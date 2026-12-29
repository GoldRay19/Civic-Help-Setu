import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictServiceCentreDirectory from './DistrictServiceCentreDirectory.jsx';

describe('DistrictServiceCentreDirectory SSR', () => {
  it('renders every tab cleanly without window/localStorage errors', () => {
    for (const tab of ['directory', 'workflow', 'sources', 'feedback', 'correction']) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <DistrictServiceCentreDirectory initialTab={tab} />
        </MemoryRouter>,
      );
      expect((html.match(/<h1/g) || []).length).toBe(1);
      expect(html).toContain('Independent Informational Platform');
      expect(html).not.toContain('dangerouslySetInnerHTML');
    }
  });

  it('renders loading and error states cleanly during SSR', () => {
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictServiceCentreDirectory initialLoadState="loading" />
      </MemoryRouter>,
    );
    expect(loadingHtml).toContain('Loading service centre directory');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictServiceCentreDirectory simulateLoadError />
      </MemoryRouter>,
    );
    expect(errorHtml).toContain('Unable to display service centre directory');
  });
});
