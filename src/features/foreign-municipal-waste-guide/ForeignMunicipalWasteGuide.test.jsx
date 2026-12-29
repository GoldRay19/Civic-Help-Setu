import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ForeignMunicipalWasteGuide from './ForeignMunicipalWasteGuide';
import { getWasteService } from './foreignMunicipalWasteService';

describe('ForeignMunicipalWasteGuide page', () => {
  it('renders municipal destination and waste category filters', () => {
    const html = renderToStaticMarkup(<ForeignMunicipalWasteGuide />);
    expect(html).toContain('Foreign Municipal Waste and Recycling Service Access Guide');
    expect(html).toContain('Destination city');
    expect(html).toContain('Waste or service category');
    expect(html).toContain('Toronto');
    expect(html).toContain('New York City');
  });

  it('separates official municipal instructions from general guidance', () => {
    const html = renderToStaticMarkup(<ForeignMunicipalWasteGuide />);
    expect(html).toContain('Official municipal instructions');
    expect(html).toContain('General practical guidance');
    expect(html).toContain('Last reviewed');
  });

  it('displays the Toronto recycling transition and NYC bulky item caution', () => {
    const html = renderToStaticMarkup(<ForeignMunicipalWasteGuide />);
    expect(html).toContain('Circular Materials');
    expect(getWasteService('nyc-bulk').importantChange).toContain('appointments are no longer offered');
  });

  it('includes reporting evidence checklist and privacy warning', () => {
    const html = renderToStaticMarkup(<ForeignMunicipalWasteGuide />);
    expect(html).toContain('Prepare a factual municipal service report');
    expect(html).toContain('passport numbers');
    expect(html).toContain('Do not approach suspected dumpers');
  });

  it('registers the page through the Learn route registry', () => {
    const route = readFileSync(new URL('../../learn/routes/foreign-municipal-waste-guide.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'foreign-municipal-waste-guide'");
    expect(route).toContain("import('../../features/foreign-municipal-waste-guide/ForeignMunicipalWasteGuide.jsx')");
  });
});
