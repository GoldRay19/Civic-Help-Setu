import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import InternationalLibraryAccessDirectory from './InternationalLibraryAccessDirectory';

describe('InternationalLibraryAccessDirectory page', () => {
  it('renders the destination and service access journey', () => {
    const html = renderToStaticMarkup(<InternationalLibraryAccessDirectory />);
    expect(html).toContain('International Public Library and Community Learning Access Directory');
    expect(html).toContain('Destination city');
    expect(html).toContain('Service type');
    expect(html).toContain('Toronto');
    expect(html).toContain('New York City');
  });

  it('separates official requirements from general guidance', () => {
    const html = renderToStaticMarkup(<InternationalLibraryAccessDirectory />);
    expect(html).toContain('Official requirements / provider statements');
    expect(html).toContain('General access guidance');
    expect(html).toContain('Last verified');
  });

  it('includes service-specific checklist and next-step links', () => {
    const html = renderToStaticMarkup(<InternationalLibraryAccessDirectory />);
    expect(html).toContain('Preparation checklist');
    expect(html).toContain('Next steps and official links');
    expect(html).toContain('Toronto Public Library');
  });

  it('communicates privacy and no-guarantee limitations', () => {
    const html = renderToStaticMarkup(<InternationalLibraryAccessDirectory />);
    expect(html).toContain('passport number');
    expect(html).toContain('does not provide immigration advice');
    expect(html).toContain('does not determine immigration status');
  });

  it('uses the auto-discovered Learn route registry', () => {
    const route = readFileSync(new URL('../../learn/routes/international-library-learning-access.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'international-library-learning-access'");
    expect(route).toContain("import('../../features/international-library-learning-access/InternationalLibraryAccessDirectory.jsx')");
  });
});
