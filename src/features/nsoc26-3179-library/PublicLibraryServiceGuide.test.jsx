import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PublicLibraryServiceGuide from './PublicLibraryServiceGuide';

describe('PublicLibraryServiceGuide page', () => {
  it('renders multiple authority-specific library profiles and sources', () => {
    const html = renderToStaticMarkup(<PublicLibraryServiceGuide />);
    expect(html).toContain('National Centre for Children');
    expect(html).toContain('National Accessible Library');
    expect(html).toContain('Sugamya Pustakalaya');
    expect(html).toContain('Membership / authority source');
  });

  it('shows only the membership fees published by the selected authority', () => {
    const html = renderToStaticMarkup(<PublicLibraryServiceGuide />);
    expect(html).toContain('₹100');
    expect(html).toContain('₹500');
    expect(html).toContain('membership fee, proof and renewal terms are not fully published');
  });

  it('includes accessible formats and catalogue freshness warning', () => {
    const html = renderToStaticMarkup(<PublicLibraryServiceGuide />);
    expect(html).toContain('Braille');
    expect(html).toContain('Large print');
    expect(html).toContain('DAISY audio');
    expect(html).toContain('EPUB');
    expect(html).toContain('does not query library catalogues live');
  });

  it('provides title request, reservation and correction draft workflows', () => {
    const html = renderToStaticMarkup(<PublicLibraryServiceGuide />);
    expect(html).toContain('Prepare a request for the library');
    expect(html).toContain('Ask about availability');
    expect(html).toContain('Prepare a correction for inaccurate availability');
    expect(html).toContain('not sent to the library');
  });

  it('does not request member identity or display reading history fields', () => {
    const html = renderToStaticMarkup(<PublicLibraryServiceGuide />);
    expect(html).not.toContain('Membership number</label>');
    expect(html).not.toContain('Member name</label>');
    expect(html).not.toContain('Reading history');
    expect(html).toContain('does not collect membership applications');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/public-library-service-guide.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'public-library-service-guide'");
    expect(registry).toContain("import('../../features/nsoc26-3179-library/PublicLibraryServiceGuide.jsx')");
  });
});
