import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DisabilityCertificationCampDirectory from './DisabilityCertificationCampDirectory';

describe('DisabilityCertificationCampDirectory SSR smoke test', () => {
  it('renders cleanly on the server with one semantic h1 and key notices', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DisabilityCertificationCampDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Disability Certification Camp Accommodation');
    expect(html).toContain('Camp registration is NOT final disability certification');
    expect(html).toContain('Privacy &amp; non-collection rule');
    expect(html).not.toContain('type="file"');
  });
});
