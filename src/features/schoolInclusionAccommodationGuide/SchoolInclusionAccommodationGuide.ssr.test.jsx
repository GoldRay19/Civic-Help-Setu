import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import SchoolInclusionAccommodationGuide from './SchoolInclusionAccommodationGuide.jsx';

describe('SchoolInclusionAccommodationGuide SSR', () => {
  it('renders cleanly on the server with one h1, disclaimer, and privacy safeguard', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolInclusionAccommodationGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('School Inclusion &amp; Reasonable Accommodation Request Guide');
    expect(html).toContain('Independent Informational Guide');
    expect(html).toContain('Student Privacy Safeguard');
  });
});
