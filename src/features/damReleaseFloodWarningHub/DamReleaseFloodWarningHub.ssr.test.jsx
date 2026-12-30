import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/dam-release-flood-warning-hub.js';
import DamReleaseFloodWarningHub from './DamReleaseFloodWarningHub.jsx';
import { ILLUSTRATIVE_SCENARIO_NOTICES } from './sources.js';

describe('DamReleaseFloodWarningHub SSR & route registry (#8096)', () => {
  it('registers a unique learn route definition without leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('dam-release-flood-warning-hub');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(typeof routes[0].load).toBe('function');

    const allRouteFiles = import.meta.glob('../../learn/routes/*.js', { eager: true });
    const allPaths = Object.values(allRouteFiles).flatMap((m) => (m.default || []).map((r) => r.path));
    expect(allPaths.filter((p) => p === 'dam-release-flood-warning-hub')).toHaveLength(1);
  });

  it('renders cleanly during SSR across default, loading, error, scenario, and multilingual states', () => {
    const defaultHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamReleaseFloodWarningHub />
      </MemoryRouter>,
    );
    expect(defaultHtml).toContain('Not a forecasting or warning authority');
    expect(defaultHtml).toContain('No live dam-release feed connected');

    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamReleaseFloodWarningHub initialLoading />
      </MemoryRouter>,
    );
    expect(loadingHtml).toContain('Loading official notice status');

    const errorHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamReleaseFloodWarningHub initialError="Upstream unavailable" />
      </MemoryRouter>,
    );
    expect(errorHtml).toContain('Unable to load notice feed');

    const scenarioHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamReleaseFloodWarningHub
          initialNotices={ILLUSTRATIVE_SCENARIO_NOTICES}
          initialDatasetMode="illustrative"
        />
      </MemoryRouter>,
    );
    expect(scenarioHtml).toContain('Contradictory notices detected');
    expect(scenarioHtml).toContain('Stale — needs verification');
    expect(scenarioHtml).toContain('Source unavailable');
    expect(scenarioHtml).not.toContain('Internal Draft — MUST NOT APPEAR');

    const hiHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamReleaseFloodWarningHub initialLanguage="hi" />
      </MemoryRouter>,
    );
    expect(hiHtml).toContain('बांध से पानी छोड़े जाने और बाढ़ चेतावनी सूचना केंद्र');

    const bnHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamReleaseFloodWarningHub initialLanguage="bn" />
      </MemoryRouter>,
    );
    expect(bnHtml).toContain('বাঁধের জল ছাড়া ও ভাটি এলাকার বন্যা সতর্কতা তথ্যকেন্দ্র');

    const taHtml = renderToStaticMarkup(
      <MemoryRouter>
        <DamReleaseFloodWarningHub initialLanguage="ta" />
      </MemoryRouter>,
    );
    expect(taHtml).toContain('அணை நீர் திறப்பு மற்றும் வெள்ள எச்சரிக்கை பொது தகவல் மையம்');
  });
});
