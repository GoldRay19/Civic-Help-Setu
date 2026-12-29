import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import GovernmentHostelSafetyGrievancePortalGuide from './GovernmentHostelSafetyGrievancePortalGuide.jsx';

describe('GovernmentHostelSafetyGrievancePortalGuide SSR smoke test', () => {
  it('renders valid static markup with a single h1 and key disclosures', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GovernmentHostelSafetyGrievancePortalGuide initialOnline />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Government Hostel Safety');
    expect(html).toContain('Independent Informational Aid');
    expect(html).toContain('Competent Authority');
  });
});
