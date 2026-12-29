import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import CrossBorderAnimalWelfareDirectory from './CrossBorderAnimalWelfareDirectory';

describe('CrossBorderAnimalWelfareDirectory page', () => {
  it('renders destination and case-type filters for lost and found animals', () => {
    const html = renderToStaticMarkup(<CrossBorderAnimalWelfareDirectory />);
    expect(html).toContain('Cross-Border Animal Welfare and Lost Pet Reunification');
    expect(html).toContain('Destination');
    expect(html).toContain('Situation');
    expect(html).toContain('Toronto');
    expect(html).toContain('New York City');
  });

  it('separates official instructions from practical guidance', () => {
    const html = renderToStaticMarkup(<CrossBorderAnimalWelfareDirectory />);
    expect(html).toContain('Official instructions');
    expect(html).toContain('Practical guidance');
    expect(html).toContain('Last verified');
  });

  it('includes a non-identifying report builder and cross-border checklist', () => {
    const html = renderToStaticMarkup(<CrossBorderAnimalWelfareDirectory />);
    expect(html).toContain('Prepare a non-identifying report draft');
    expect(html).toContain('Before arranging international pet transport');
    expect(html).toContain('General last-seen area');
  });

  it('shows animal handling and identity safety guidance', () => {
    const html = renderToStaticMarkup(<CrossBorderAnimalWelfareDirectory />);
    expect(html).toContain('Do not chase');
    expect(html).toContain('full microchip ID');
    expect(html).toContain('trained local responders');
  });

  it('registers the page through the auto-discovered Learn route', () => {
    const route = readFileSync(new URL('../../learn/routes/cross-border-animal-welfare-directory.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'cross-border-animal-welfare-directory'");
    expect(route).toContain("import('../../features/cross-border-animal-welfare-directory/CrossBorderAnimalWelfareDirectory.jsx')");
  });
});
