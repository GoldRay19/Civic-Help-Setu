import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/open-data-dataset-quality-tracker.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('OpenDataQualityTracker route registry & SSR render (#6215)', () => {
  it('registers a unique learn route and renders source records safely', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    expect(allPaths.filter((p) => p === 'open-data-dataset-quality-tracker')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('open-data-dataset-quality-tracker');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: OpenDataQualityTracker } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OpenDataQualityTracker />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('data-source-record="true"');
    expect(html).toContain('data-editorial-note="true"');
    expect(html).toContain('https://lgdirectory.gov.in/downloadDirectory.do');
    expect(html).toContain('https://data.gov.in/catalog/nfsa-fair-price-shop-allocation');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="data:');
  });

  it('renders all workflow tabs and all 4 supported languages cleanly via SSR', async () => {
    const { default: OpenDataQualityTracker } = await route[0].load();

    for (const tab of ['catalog', 'submit', 'request', 'queue']) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <OpenDataQualityTracker initialTab={tab} />
        </MemoryRouter>
      );
      expect((html.match(/<h1/g) || []).length).toBe(1);
      expect(html).toContain(`id="odq-panel-${tab}"`);
      expect(html).not.toContain('href="javascript:');
    }

    for (const [lang, expectedPhrase] of [
      ['en', 'Open Data Dataset Quality Issue'],
      ['hi', 'डेटासेट गुणवत्ता समस्या'],
      ['bn', 'ডেটাসেট মান সমস্যা'],
      ['ta', 'திறந்த தரவு தரக் குறைபாடு'],
    ]) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <OpenDataQualityTracker initialLanguage={lang} />
        </MemoryRouter>
      );
      expect(html).toContain(`lang="${lang}"`);
      expect(html).toContain(expectedPhrase);
    }
  });
});
