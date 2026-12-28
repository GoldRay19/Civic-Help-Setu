import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ForeignFuneralBurialGuide from './ForeignFuneralBurialGuide';

describe('ForeignFuneralBurialGuide page', () => {
  it('renders country selection and the Indian Mission directory link', () => {
    const html = renderToStaticMarkup(<ForeignFuneralBurialGuide />);
    expect(html).toContain('Foreign Funeral, Cremation and Local Burial Procedure Resource Guide');
    expect(html).toContain('Where did the death occur?');
    expect(html).toContain('United Kingdom');
    expect(html).toContain('Indian Mission / Post');
  });

  it('provides separate local burial, local cremation and repatriation options', () => {
    const html = renderToStaticMarkup(<ForeignFuneralBurialGuide />);
    expect(html).toContain('Local burial in the country of death');
    expect(html).toContain('Local cremation in the country of death');
    expect(html).toContain('Repatriate the body to India');
    expect(html).toContain('Repatriate ashes to India');
  });

  it('includes document preparation and consular inquiry controls', () => {
    const html = renderToStaticMarkup(<ForeignFuneralBurialGuide />);
    expect(html).toContain('Choose the option being considered');
    expect(html).toContain('Documents to ask about');
    expect(html).toContain('Prepare consular inquiry draft');
  });

  it('shows safety, privacy and cost caveats', () => {
    const html = renderToStaticMarkup(<ForeignFuneralBurialGuide />);
    expect(html).toContain('passport numbers');
    expect(html).toContain('do not move remains');
    expect(html).toContain('costs vary by country');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const route = readFileSync(new URL('../../learn/routes/foreign-funeral-burial-guide.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'foreign-funeral-burial-guide'");
    expect(route).toContain("import('../../features/foreign-funeral-burial-guide/ForeignFuneralBurialGuide.jsx')");
  });
});
